import {
  AudioContext,
  type GainNode,
  type PermissionStatus,
} from 'react-native-audio-api';
import { getSceneById } from '../scenes/scenes';
import {
  type AudioClock,
  AudioContextClock,
  type AudioTimerHandle,
} from './audioClock';
import {
  type BackgroundSessionController,
  type InterruptionEvent,
  NativeBackgroundSession,
  type RouteChangeEvent,
} from './backgroundSession';
import { LoopingLayer, holdParam, rampParamSmoothly } from './layers';
import {
  DEFAULT_LAYER_LEVELS,
  SCENE_SWITCH_FADE_IN_SEC,
  SCENE_SWITCH_FADE_OUT_SEC,
  SLIDER_RAMP_SEC,
  START_FADE_SEC,
  STOP_FADE_SEC,
  clampSlider,
  sliderToGain,
} from './levels';
import { SessionLogger } from './sessionLog';
import {
  SLEEP_TIMER_FADE_SEC,
  computeSleepTimerSchedule,
  createSleepTimerEndAt,
  isSleepTimerExpired,
} from './sleepTimer';
import { TrackRotator } from './trackRotation';
import type {
  EngineSnapshot,
  EngineState,
  LayerLevels,
  LayerName,
  NightSessionLog,
  PlaybackMode,
  SceneId,
  SceneSpec,
  SessionEndReason,
  SleepTimerHours,
} from './types';

export type EngineListener = (snapshot: EngineSnapshot) => void;

export interface AudioEngineOptions {
  resolveScene?: (sceneId: SceneId) => SceneSpec;
  backgroundSession?: BackgroundSessionController;
  sessionLogger?: SessionLogger;
  createClock?: (context: AudioContext) => AudioClock;
  now?: () => number;
  sleepTimerFadeSec?: number;
  fadeDurations?: {
    startSec?: number;
    stopSec?: number;
    sceneSwitchOutSec?: number;
    sceneSwitchInSec?: number;
  };
  rng?: () => number;
}

export class AudioEngine {
  private readonly resolveScene: (sceneId: SceneId) => SceneSpec;
  private readonly background: BackgroundSessionController;
  private readonly logger: SessionLogger;
  private readonly createClock: (context: AudioContext) => AudioClock;
  private readonly now: () => number;
  private readonly sleepTimerFadeSec: number;
  private readonly startFadeSec: number;
  private readonly stopFadeSec: number;
  private readonly switchOutSec: number;
  private readonly switchInSec: number;
  private readonly rng?: () => number;

  private context: AudioContext | null = null;
  private clock: AudioClock | null = null;
  private masterGain: GainNode | null = null;
  private timerGain: GainNode | null = null;
  private musicRotator: TrackRotator | null = null;
  private padLayer: LoopingLayer | null = null;
  private ambienceLayer: LoopingLayer | null = null;

  private state: EngineState = 'idle';
  private sceneId: SceneId | null = null;
  private activeSceneName = '';
  private mode: PlaybackMode = 'chill';
  private currentTrackId: string | null = null;
  private currentTrackName: string | null = null;
  private trackSwitchCount = 0;
  private levels: LayerLevels = { ...DEFAULT_LAYER_LEVELS };
  private sleepTimerHours: SleepTimerHours = 0;
  private sleepTimerEndAtMs: number | null = null;
  private errorMessage: string | null = null;

  private operationId = 0;
  private sleepTimerHandle: AudioTimerHandle | null = null;
  private wasPlayingBeforeInterruption = false;
  private userStoppedDuringInterruption = false;
  private listeners = new Set<EngineListener>();

  constructor(options: AudioEngineOptions = {}) {
    this.resolveScene = options.resolveScene ?? getSceneById;
    this.background = options.backgroundSession ?? new NativeBackgroundSession();
    this.logger = options.sessionLogger ?? new SessionLogger({ now: options.now });
    this.createClock =
      options.createClock ?? ((ctx) => new AudioContextClock(ctx));
    this.now = options.now ?? (() => Date.now());
    this.sleepTimerFadeSec = options.sleepTimerFadeSec ?? SLEEP_TIMER_FADE_SEC;
    this.startFadeSec = options.fadeDurations?.startSec ?? START_FADE_SEC;
    this.stopFadeSec = options.fadeDurations?.stopSec ?? STOP_FADE_SEC;
    this.switchOutSec =
      options.fadeDurations?.sceneSwitchOutSec ?? SCENE_SWITCH_FADE_OUT_SEC;
    this.switchInSec =
      options.fadeDurations?.sceneSwitchInSec ?? SCENE_SWITCH_FADE_IN_SEC;
    this.rng = options.rng;
  }

  public getSnapshot(): EngineSnapshot {
    return {
      state: this.state,
      sceneId: this.sceneId,
      mode: this.mode,
      currentTrackId: this.currentTrackId,
      currentTrackName: this.currentTrackName,
      trackSwitchCount: this.trackSwitchCount,
      levels: { ...this.levels },
      sleepTimerHours: this.sleepTimerHours,
      sleepTimerEndAtMs: this.sleepTimerEndAtMs,
      errorMessage: this.errorMessage,
    };
  }

  public subscribe(listener: EngineListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  public async recoverSessionLogs(): Promise<NightSessionLog[]> {
    return this.logger.recoverIncompleteSessions();
  }

  public async getSessionLogs(): Promise<NightSessionLog[]> {
    return this.logger.getSessions();
  }

  public async checkNotificationPermission(): Promise<PermissionStatus> {
    return this.background.checkNotificationPermission();
  }

  public async requestNotificationPermission(): Promise<PermissionStatus> {
    return this.background.requestNotificationPermission();
  }

  public async start(
    sceneId: SceneId,
    mode: PlaybackMode = 'chill',
    initialLevels?: LayerLevels
  ): Promise<void> {
    if (
      this.sceneId === sceneId &&
      (this.state === 'starting' || this.state === 'playing')
    ) {
      this.mode = mode;
      this.emit();
      void this.syncNotification('playing');
      return;
    }

    const switching = this.context !== null && this.state === 'playing';
    const opId = ++this.operationId;

    if (initialLevels) {
      this.levels = {
        music: clampSlider(initialLevels.music),
        pad: clampSlider(initialLevels.pad),
        ambience: clampSlider(initialLevels.ambience),
      };
    }

    this.wasPlayingBeforeInterruption = false;
    this.userStoppedDuringInterruption = false;
    this.sceneId = sceneId;
    this.mode = mode;
    this.currentTrackId = null;
    this.currentTrackName = null;
    this.trackSwitchCount = 0;
    this.errorMessage = null;
    this.state = 'starting';
    this.emit();

    if (switching) {
      this.logger.stopHeartbeat();
      this.cancelSleepTimerSchedule();
      await this.fadeMasterAndWait(0, this.switchOutSec);
      if (this.isStale(opId)) {
        return;
      }
    }

    await this.logger.endSession('user', this.trackSwitchCount);
    await this.teardownGraph();
    if (this.isStale(opId)) {
      return;
    }

    this.attachBackgroundHandlers();

    const context = new AudioContext();
    this.context = context;

    try {
      const scene = this.resolveScene(sceneId);
      this.activeSceneName = scene.name;

      await this.background.activateSession();
      if (context.state === 'suspended') {
        await context.resume();
      }
      if (this.isStale(opId)) {
        await this.teardownGraph();
        return;
      }

      const clock = this.createClock(context);
      this.clock = clock;

      const nowCtx = context.currentTime;
      const timerGain = context.createGain();
      timerGain.gain.setValueAtTime(1.0, nowCtx);
      timerGain.connect(context.destination);
      this.timerGain = timerGain;

      const masterGain = context.createGain();
      masterGain.gain.setValueAtTime(0, nowCtx);
      masterGain.connect(timerGain);
      this.masterGain = masterGain;

      const padLayer = new LoopingLayer(
        context,
        masterGain,
        sliderToGain('pad', this.levels.pad),
        1.0
      );
      const ambienceLayer = new LoopingLayer(
        context,
        masterGain,
        sliderToGain('ambience', this.levels.ambience),
        1.0
      );
      const musicRotator = new TrackRotator({
        context,
        clock,
        destination: masterGain,
        tracks: scene.music,
        initialUserGain: sliderToGain('music', this.levels.music),
        initialDriftGain: 1.0,
        rng: this.rng,
        onTrackChange: (spec) => {
          if (this.isStale(opId)) {
            return;
          }
          if (this.currentTrackId !== null && this.currentTrackId !== spec.id) {
            this.trackSwitchCount += 1;
            console.info(
              `[Owlofi] trackSwitch #${this.trackSwitchCount}: ${spec.id} (${spec.name})`
            );
          } else {
            console.info(`[Owlofi] trackStart: ${spec.id} (${spec.name})`);
          }
          this.currentTrackId = spec.id;
          this.currentTrackName = spec.name;
          this.emit();
        },
      });

      this.padLayer = padLayer;
      this.ambienceLayer = ambienceLayer;
      this.musicRotator = musicRotator;

      await Promise.all([
        musicRotator.start(),
        padLayer.loadAndStart(scene.pad),
        ambienceLayer.loadAndStart(scene.ambience),
      ]);

      if (this.isStale(opId)) {
        await this.teardownGraph();
        return;
      }

      const fadeInSec = switching ? this.switchInSec : this.startFadeSec;
      rampParamSmoothly(masterGain.gain, 1.0, context.currentTime, fadeInSec);
      this.state = 'playing';

      if (this.sleepTimerHours > 0) {
        this.sleepTimerEndAtMs = createSleepTimerEndAt(
          this.now(),
          this.sleepTimerHours
        );
        this.scheduleSleepTimer();
      } else {
        this.sleepTimerEndAtMs = null;
      }

      await this.logger.startSession(
        sceneId,
        mode,
        () => this.trackSwitchCount,
        clock
      );
      await this.syncNotification('playing');
      this.emit();
    } catch (error) {
      if (this.isStale(opId)) {
        await this.teardownGraph();
        return;
      }
      await this.teardownGraph();
      await this.background.hideNotification();
      await this.background.deactivateSession();
      this.state = 'error';
      this.errorMessage =
        error instanceof Error ? error.message : 'Failed to start playback';
      await this.logger.endSession('error', this.trackSwitchCount);
      this.emit();
    }
  }

  public async pause(): Promise<void> {
    if (this.state === 'interrupted') {
      this.userStoppedDuringInterruption = true;
      this.wasPlayingBeforeInterruption = false;
      this.state = 'paused';
      await this.syncNotification('paused');
      this.emit();
      return;
    }

    if (this.state !== 'playing' || !this.context) {
      return;
    }
    const opId = this.operationId;
    this.userStoppedDuringInterruption = true;
    this.wasPlayingBeforeInterruption = false;
    this.logger.stopHeartbeat();
    this.cancelSleepTimerSchedule();
    this.musicRotator?.pause();
    await this.fadeMasterAndWait(0, this.stopFadeSec);
    if (this.isStale(opId) || !this.context) {
      return;
    }
    this.clock?.cancelAll();
    if (this.context.state === 'running') {
      await this.context.suspend();
    }
    this.state = 'paused';
    void this.logger.recordHeartbeat();
    await this.syncNotification('paused');
    this.emit();
  }

  public async resume(): Promise<void> {
    if (
      (this.state !== 'paused' && this.state !== 'interrupted') ||
      !this.context ||
      !this.masterGain ||
      !this.clock
    ) {
      return;
    }

    if (isSleepTimerExpired(this.sleepTimerEndAtMs, this.now())) {
      await this.stopInternal('timer', true);
      return;
    }

    const opId = this.operationId;
    this.wasPlayingBeforeInterruption = false;
    this.userStoppedDuringInterruption = false;

    await this.background.activateSession();
    if (this.context.state === 'suspended') {
      await this.context.resume();
    }
    if (this.isStale(opId) || !this.context || !this.masterGain || !this.clock) {
      return;
    }

    rampParamSmoothly(
      this.masterGain.gain,
      1.0,
      this.context.currentTime,
      this.stopFadeSec
    );
    this.musicRotator?.resume();
    this.state = 'playing';
    this.scheduleSleepTimer();
    this.logger.startHeartbeat(this.clock);
    await this.syncNotification('playing');
    this.emit();
  }

  public async stop(): Promise<void> {
    if (this.state === 'interrupted') {
      this.userStoppedDuringInterruption = true;
      this.wasPlayingBeforeInterruption = false;
    }
    await this.stopInternal('user', false);
  }

  public async nextTrack(): Promise<void> {
    if (this.state !== 'playing' || !this.musicRotator) {
      return;
    }
    await this.musicRotator.triggerNextTrack();
  }

  public setLevel(layer: LayerName, value: number): void {
    const clamped = clampSlider(value);
    this.levels = { ...this.levels, [layer]: clamped };
    const gain = sliderToGain(layer, clamped);

    if (layer === 'music') {
      this.musicRotator?.setUserGain(gain, SLIDER_RAMP_SEC);
    } else if (layer === 'pad') {
      this.padLayer?.setUserGain(gain, SLIDER_RAMP_SEC);
    } else {
      this.ambienceLayer?.setUserGain(gain, SLIDER_RAMP_SEC);
    }
    this.emit();
  }

  public setSleepTimer(hours: SleepTimerHours): void {
    this.sleepTimerHours = hours;
    this.cancelSleepTimerSchedule();

    if (hours === 0) {
      this.sleepTimerEndAtMs = null;
      if (this.context && this.timerGain) {
        rampParamSmoothly(
          this.timerGain.gain,
          1.0,
          this.context.currentTime,
          SLIDER_RAMP_SEC
        );
      }
      this.emit();
      return;
    }

    if (this.state !== 'idle' && this.state !== 'error') {
      this.sleepTimerEndAtMs = createSleepTimerEndAt(this.now(), hours);
      if (this.state === 'playing') {
        this.scheduleSleepTimer();
      }
    } else {
      this.sleepTimerEndAtMs = null;
    }
    this.emit();
  }

  private attachBackgroundHandlers(): void {
    this.background.attach({
      onPlay: () => {
        void this.resume();
      },
      onPause: () => {
        void this.pause();
      },
      onStop: () => {
        void this.stop();
      },
      onInterruption: (event) => {
        void this.handleInterruption(event);
      },
      onRouteChange: (event) => {
        void this.handleRouteChange(event);
      },
    });
  }

  private async handleInterruption(event: InterruptionEvent): Promise<void> {
    if (event.type === 'began') {
      if (this.state !== 'playing' && this.state !== 'starting') {
        return;
      }
      this.wasPlayingBeforeInterruption = true;
      this.userStoppedDuringInterruption = false;
      this.logger.stopHeartbeat();
      this.cancelSleepTimerSchedule();
      this.musicRotator?.pause();
      this.clock?.cancelAll();
      if (this.context && this.context.state === 'running') {
        await this.context.suspend().catch(() => {});
      }
      this.state = 'interrupted';
      void this.logger.recordHeartbeat();
      await this.syncNotification('paused');
      this.emit();
      return;
    }

    if (this.state !== 'interrupted') {
      return;
    }
    if (this.userStoppedDuringInterruption) {
      return;
    }
    if (isSleepTimerExpired(this.sleepTimerEndAtMs, this.now())) {
      await this.stopInternal('timer', true);
      return;
    }
    if (event.shouldResume && this.wasPlayingBeforeInterruption) {
      await this.resume();
    }
  }

  private async handleRouteChange(event: RouteChangeEvent): Promise<void> {
    if (event.reason !== 'OldDeviceUnavailable') {
      return;
    }
    if (this.state !== 'playing' && this.state !== 'starting') {
      return;
    }

    this.logger.stopHeartbeat();
    this.cancelSleepTimerSchedule();
    this.musicRotator?.pause();
    this.clock?.cancelAll();
    if (this.context && this.masterGain) {
      const nowCtx = this.context.currentTime;
      this.masterGain.gain.cancelScheduledValues(nowCtx);
      this.masterGain.gain.setValueAtTime(0, nowCtx);
    }
    if (this.context && this.context.state === 'running') {
      await this.context.suspend().catch(() => {});
    }
    this.state = 'paused';
    void this.logger.recordHeartbeat();
    await this.syncNotification('paused');
    this.emit();
  }

  private scheduleSleepTimer(): void {
    this.cancelSleepTimerSchedule();
    if (
      this.sleepTimerEndAtMs === null ||
      !this.context ||
      !this.timerGain ||
      !this.clock ||
      !this.clock.isRunning
    ) {
      return;
    }

    const sched = computeSleepTimerSchedule(
      this.sleepTimerEndAtMs,
      this.now(),
      this.context.currentTime,
      this.sleepTimerFadeSec
    );

    if (sched.expired) {
      void this.stopInternal('timer', true);
      return;
    }

    const gainParam = this.timerGain.gain;
    const nowCtx = this.context.currentTime;
    rampParamSmoothly(gainParam, 1.0, nowCtx, SLIDER_RAMP_SEC);
    const fadeStart = Math.max(sched.fadeStartTime, nowCtx + SLIDER_RAMP_SEC);
    const stopTime = Math.max(sched.stopTime, fadeStart);
    gainParam.setValueAtTime(1.0, fadeStart);
    gainParam.linearRampToValueAtTime(0.0, stopTime);

    const opId = this.operationId;
    this.sleepTimerHandle = this.clock.scheduleAt(stopTime, () => {
      if (this.isStale(opId) || this.sleepTimerEndAtMs === null) {
        return;
      }
      // The fade has reached silence, so stop even if the wall clock lags the
      // audio clock slightly. Re-arming here would bring the sound back.
      void this.stopInternal('timer', true);
    });
  }

  /**
   * Cancels the pending timer and freezes the timer gain where it is. It must
   * never raise the gain: callers may run while the final fade is near silence.
   */
  private cancelSleepTimerSchedule(): void {
    this.sleepTimerHandle?.cancel();
    this.sleepTimerHandle = null;
    if (this.context && this.timerGain) {
      holdParam(this.timerGain.gain, this.context.currentTime);
    }
  }

  private async stopInternal(
    reason: SessionEndReason,
    skipFade: boolean
  ): Promise<void> {
    const opId = ++this.operationId;
    const wasPlaying = this.state === 'playing';
    this.logger.stopHeartbeat();
    this.cancelSleepTimerSchedule();

    if (
      !skipFade &&
      wasPlaying &&
      this.context &&
      this.context.state === 'running' &&
      this.masterGain
    ) {
      await this.fadeMasterAndWait(0, this.stopFadeSec);
      if (this.isStale(opId)) {
        return;
      }
    }

    await this.teardownGraph();
    if (this.isStale(opId)) {
      return;
    }

    await this.background.hideNotification();
    await this.background.deactivateSession();
    await this.logger.endSession(reason, this.trackSwitchCount);

    this.state = 'idle';
    this.currentTrackId = null;
    this.currentTrackName = null;
    this.sleepTimerEndAtMs = null;
    this.errorMessage = null;
    this.emit();
  }

  private async syncNotification(state: 'playing' | 'paused'): Promise<void> {
    if (!this.activeSceneName) {
      return;
    }
    await this.background.showNotification({
      sceneName: this.activeSceneName,
      mode: this.mode,
      state,
    });
  }

  private isStale(opId: number): boolean {
    return this.operationId !== opId;
  }

  private async fadeMasterAndWait(
    target: number,
    durationSec: number
  ): Promise<void> {
    if (
      !this.context ||
      !this.masterGain ||
      !this.clock ||
      this.context.state !== 'running'
    ) {
      return;
    }
    rampParamSmoothly(
      this.masterGain.gain,
      target,
      this.context.currentTime,
      durationSec
    );
    if (durationSec > 0) {
      await this.clock.waitFor(durationSec);
    }
  }

  private async teardownGraph(): Promise<void> {
    this.logger.stopHeartbeat();
    this.cancelSleepTimerSchedule();
    this.musicRotator?.dispose();
    this.musicRotator = null;
    this.padLayer?.dispose();
    this.padLayer = null;
    this.ambienceLayer?.dispose();
    this.ambienceLayer = null;
    this.clock?.dispose();
    this.clock = null;

    if (this.masterGain) {
      try {
        this.masterGain.disconnect();
      } catch {
        // Ignore disconnect errors
      }
      this.masterGain = null;
    }

    if (this.timerGain) {
      try {
        this.timerGain.disconnect();
      } catch {
        // Ignore disconnect errors
      }
      this.timerGain = null;
    }

    const ctx = this.context;
    this.context = null;
    if (ctx && ctx.state !== 'closed') {
      await ctx.close().catch(() => {});
    }
  }

  private emit(): void {
    const snapshot = this.getSnapshot();
    for (const listener of this.listeners) {
      listener(snapshot);
    }
  }
}

export const audioEngine = new AudioEngine();
