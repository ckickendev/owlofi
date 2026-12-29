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
import { DEFAULT_DRIFT_MINUTES } from './drift';
import { DriftController } from './driftController';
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
  DriftDurationMinutes,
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

/** Development only: a 30-minute Drift plays in 60 seconds. */
export const DRIFT_PREVIEW_SPEED = 30;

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
  private drift: DriftController | null = null;

  private state: EngineState = 'idle';
  private sceneId: SceneId | null = null;
  private activeScene: SceneSpec | null = null;
  private mode: PlaybackMode = 'chill';
  private driftMinutes: DriftDurationMinutes = DEFAULT_DRIFT_MINUTES;
  private driftPreview = false;
  private modeChangePending = false;
  private currentTrackId: string | null = null;
  private currentTrackName: string | null = null;
  private trackSwitchCount = 0;
  private levels: LayerLevels = { ...DEFAULT_LAYER_LEVELS };
  private sleepTimerHours: SleepTimerHours = 0;
  private sleepTimerEndAtMs: number | null = null;
  private errorMessage: string | null = null;

  private operationId = 0;
  private sleepTimerHandle: AudioTimerHandle | null = null;
  /** Seconds of sound a preview may still play. Null means no limit. */
  private previewLeftSec: number | null = null;
  private previewCountingFrom: number | null = null;
  private previewHandle: AudioTimerHandle | null = null;
  private previewEnded = false;
  private wasPlayingBeforeInterruption = false;
  private userStoppedDuringInterruption = false;
  /** The user pressed Pause or Stop and the sound is still fading out. */
  private halting = false;
  /** Something asked for silence while files were loading. */
  private holdAfterStart: 'paused' | 'interrupted' | null = null;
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
      driftMinutes: this.driftMinutes,
      driftProgress:
        this.mode === 'sleep' && !this.modeChangePending
          ? (this.drift?.getProgress() ?? 0)
          : 0,
      driftPreview: this.driftPreview,
      sleepTimerHours: this.sleepTimerHours,
      sleepTimerEndAtMs: this.sleepTimerEndAtMs,
      previewing: this.previewLeftSec !== null,
      previewEnded: this.previewEnded,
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
    const status = await this.background.requestNotificationPermission();
    // Playback may already be running, so show the controls it could not show.
    if (this.state === 'playing') {
      await this.syncNotification('playing');
    } else if (this.state === 'paused' || this.state === 'interrupted') {
      await this.syncNotification('paused');
    }
    return status;
  }

  public async start(
    sceneId: SceneId,
    mode: PlaybackMode = 'chill',
    initialLevels?: LayerLevels,
    previewSec: number | null = null
  ): Promise<void> {
    if (
      this.sceneId === sceneId &&
      !this.halting &&
      (this.state === 'starting' || this.state === 'playing')
    ) {
      // A window that already plays in full is never cut short from here.
      if (previewSec === null) {
        this.endPreviewLimit();
      }
      this.changeMode(mode);
      return;
    }

    const switching = this.context !== null && this.state === 'playing';
    const opId = ++this.operationId;
    const previousTrackSwitches = this.trackSwitchCount;
    this.halting = false;
    this.holdAfterStart = null;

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
    this.modeChangePending = false;
    this.currentTrackId = null;
    this.currentTrackName = null;
    this.trackSwitchCount = 0;
    this.errorMessage = null;
    this.holdPreviewLimit();
    this.previewLeftSec = previewSec;
    this.previewEnded = false;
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

    await this.logger.endSession('user', previousTrackSwitches);
    if (this.isStale(opId)) {
      return;
    }
    await this.teardownGraph();
    if (this.isStale(opId)) {
      return;
    }

    this.attachBackgroundHandlers();

    const context = new AudioContext();
    this.context = context;

    try {
      const scene = this.resolveScene(sceneId);
      this.activeScene = scene;

      await this.background.activateSession();
      if (context.state === 'suspended') {
        await context.resume();
      }
      if (this.isStale(opId)) {
        await this.teardownIfOwned(context);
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
        0
      );
      const ambienceLayer = new LoopingLayer(
        context,
        masterGain,
        sliderToGain('ambience', this.levels.ambience),
        1.0
      );
      const musicRotator = this.createMusicRotator(
        context,
        clock,
        masterGain,
        scene,
        1.0
      );

      this.padLayer = padLayer;
      this.ambienceLayer = ambienceLayer;
      this.musicRotator = musicRotator;

      await Promise.all([
        musicRotator.start(),
        padLayer.loadAndStart(scene.pad),
        ambienceLayer.loadAndStart(scene.ambience),
      ]);

      if (this.isStale(opId)) {
        await this.teardownIfOwned(context);
        return;
      }

      const hold = this.takeHoldAfterStart();
      if (!hold) {
        const fadeInSec = switching ? this.switchInSec : this.startFadeSec;
        rampParamSmoothly(masterGain.gain, 1.0, context.currentTime, fadeInSec);
      }
      this.state = 'playing';

      const drift = new DriftController({
        clock,
        onLayerSilent: (layer) => this.releaseLayer(layer),
        onProgress: () => this.emit(),
      });
      this.drift = drift;
      drift.attach('music', musicRotator.driftGain.gain);
      drift.attach('pad', padLayer.driftGain.gain);
      drift.attach('ambience', ambienceLayer.driftGain.gain);
      if (this.mode === 'sleep') {
        drift.startDrift(this.getDriftDurationSec());
      }

      if (this.sleepTimerHours > 0) {
        this.sleepTimerEndAtMs = createSleepTimerEndAt(
          this.now(),
          this.sleepTimerHours
        );
        this.scheduleSleepTimer();
      } else {
        this.sleepTimerEndAtMs = null;
      }
      this.runPreviewLimit();

      await this.logger.startSession(
        sceneId,
        this.mode,
        () => this.trackSwitchCount,
        clock
      );
      if (this.isStale(opId)) {
        return;
      }
      if (hold) {
        await this.silenceNow(hold);
        return;
      }
      await this.syncNotification(this.isAudible() ? 'playing' : 'paused');
      this.emit();
    } catch (error) {
      if (this.isStale(opId)) {
        await this.teardownIfOwned(context);
        return;
      }
      await this.failStart(opId, sceneId, error);
    }
  }

  private async failStart(
    opId: number,
    sceneId: SceneId,
    error: unknown
  ): Promise<void> {
    const message =
      error instanceof Error ? error.message : 'Failed to start playback';
    console.warn(`[Owlofi] could not start ${sceneId}: ${message}`);
    await this.teardownGraph();
    await this.logger.startSession(sceneId, this.mode, () => 0);
    await this.logger.endSession('error', this.trackSwitchCount);
    if (this.isStale(opId)) {
      return;
    }
    await this.background.hideNotification();
    if (this.isStale(opId)) {
      return;
    }
    await this.background.deactivateSession();
    if (this.isStale(opId)) {
      return;
    }
    this.state = 'error';
    this.errorMessage = message;
    this.emit();
  }

  public async pause(): Promise<void> {
    if (this.state === 'starting') {
      this.holdAfterStart = 'paused';
      return;
    }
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
    if (this.halting) {
      return;
    }
    const opId = this.operationId;
    this.halting = true;
    this.userStoppedDuringInterruption = true;
    this.wasPlayingBeforeInterruption = false;
    this.logger.stopHeartbeat();
    this.cancelSleepTimerSchedule();
    this.holdPreviewLimit();
    this.drift?.pause();
    this.musicRotator?.pause();
    await this.fadeMasterAndWait(0, this.stopFadeSec);
    if (this.isStale(opId) || !this.context) {
      return;
    }
    this.clock?.cancelAll();
    if (this.context.state === 'running') {
      await this.context.suspend().catch(() => {});
    }
    if (this.isStale(opId)) {
      return;
    }
    this.halting = false;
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
    if (this.modeChangePending) {
      this.applyMode();
    } else {
      this.drift?.resume();
    }
    this.scheduleSleepTimer();
    this.runPreviewLimit();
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

  /** Drifts from music to ambience without interrupting the sound. */
  public goToSleep(minutes: DriftDurationMinutes = this.driftMinutes): void {
    this.setDriftMinutes(minutes);
    this.changeMode('sleep');
  }

  /** Returns to Chill, reloading the music if Drift already released it. */
  public backToMusic(): void {
    this.changeMode('chill');
  }

  public setDriftMinutes(minutes: DriftDurationMinutes): void {
    this.driftMinutes = minutes;
    this.drift?.setDuration(this.getDriftDurationSec());
    this.emit();
  }

  public setDriftPreview(enabled: boolean): void {
    this.driftPreview = enabled;
    this.drift?.setDuration(this.getDriftDurationSec());
    this.emit();
  }

  private getDriftDurationSec(): number {
    const speed = this.driftPreview ? DRIFT_PREVIEW_SPEED : 1;
    return (this.driftMinutes * 60) / speed;
  }

  private changeMode(mode: PlaybackMode): void {
    if (this.state === 'idle' || this.state === 'error') {
      return;
    }
    const layerMissing =
      mode === 'chill' &&
      this.state !== 'starting' &&
      (!this.musicRotator || !this.padLayer);
    if (this.mode === mode && !layerMissing) {
      return;
    }
    this.mode = mode;
    // While starting there is no drift yet; start() applies the latest mode.
    if (this.state !== 'starting' && this.drift) {
      if (this.state === 'playing' && !this.drift.isPaused) {
        this.applyMode();
      } else {
        this.modeChangePending = true;
      }
    }
    void this.syncNotification(
      this.state === 'paused' || this.state === 'interrupted'
        ? 'paused'
        : 'playing'
    );
    this.emit();
  }

  private applyMode(): void {
    this.modeChangePending = false;
    if (this.mode === 'sleep') {
      this.drift?.startDrift(this.getDriftDurationSec());
      return;
    }
    this.errorMessage = null;
    this.drift?.returnToChill();
    if (!this.musicRotator) {
      void this.reloadMusic();
    }
    if (!this.padLayer) {
      void this.reloadPad();
    }
  }

  private releaseLayer(layer: 'music' | 'pad'): void {
    // Resuming after Drift has finished reports the same layers again.
    if (layer === 'music' ? !this.musicRotator : !this.padLayer) {
      return;
    }
    this.drift?.detach(layer);
    if (layer === 'music') {
      this.musicRotator?.dispose();
      this.musicRotator = null;
      this.currentTrackId = null;
      this.currentTrackName = null;
    } else {
      this.padLayer?.dispose();
      this.padLayer = null;
    }
    console.info(`[Owlofi] drift: released ${layer}`);
    this.emit();
  }

  private async reloadMusic(): Promise<void> {
    if (!this.context || !this.clock || !this.masterGain || !this.activeScene) {
      return;
    }
    const rotator = this.createMusicRotator(
      this.context,
      this.clock,
      this.masterGain,
      this.activeScene,
      0
    );
    this.musicRotator = rotator;
    try {
      await rotator.start();
      if (this.musicRotator === rotator) {
        this.drift?.attach('music', rotator.driftGain.gain);
      }
    } catch (error) {
      rotator.dispose();
      if (this.musicRotator === rotator) {
        // Ambience keeps playing; "Back to music" can be pressed again.
        this.musicRotator = null;
        this.reportReloadError('music', error);
      }
    }
  }

  private async reloadPad(): Promise<void> {
    if (!this.context || !this.masterGain || !this.activeScene) {
      return;
    }
    const layer = new LoopingLayer(
      this.context,
      this.masterGain,
      sliderToGain('pad', this.levels.pad),
      0
    );
    this.padLayer = layer;
    try {
      await layer.loadAndStart(this.activeScene.pad);
      if (this.padLayer === layer) {
        this.drift?.attach('pad', layer.driftGain.gain);
      }
    } catch (error) {
      layer.dispose();
      if (this.padLayer === layer) {
        this.padLayer = null;
        this.reportReloadError('pad', error);
      }
    }
  }

  private reportReloadError(layer: LayerName, error: unknown): void {
    const detail = error instanceof Error ? error.message : 'unknown error';
    this.errorMessage = `Could not reload ${layer}: ${detail}`;
    console.warn(`[Owlofi] ${this.errorMessage}`);
    this.emit();
  }

  private createMusicRotator(
    context: AudioContext,
    clock: AudioClock,
    destination: GainNode,
    scene: SceneSpec,
    initialDriftGain: number
  ): TrackRotator {
    const opId = this.operationId;
    return new TrackRotator({
      context,
      clock,
      destination,
      tracks: scene.music,
      initialUserGain: sliderToGain('music', this.levels.music),
      initialDriftGain,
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
      if (this.state === 'starting') {
        this.holdAfterStart ??= 'interrupted';
        return;
      }
      // Pause or Stop is already on its way; the user's choice wins.
      if (this.state !== 'playing' || this.halting) {
        return;
      }
      await this.silenceNow('interrupted');
      return;
    }

    if (this.state === 'starting') {
      if (this.holdAfterStart === 'interrupted' && event.shouldResume) {
        this.holdAfterStart = null;
      }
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
    if (this.state === 'starting') {
      this.holdAfterStart = 'paused';
      this.muteNow(); // The previous window may still be fading out
      return;
    }
    if (this.state !== 'playing') {
      return;
    }
    if (this.halting) {
      this.muteNow();
      return;
    }
    await this.silenceNow('paused');
  }

  /** Cuts the sound without a fade, for a call or unplugged headphones. */
  private async silenceNow(next: 'paused' | 'interrupted'): Promise<void> {
    const opId = this.operationId;
    this.wasPlayingBeforeInterruption = next === 'interrupted';
    this.userStoppedDuringInterruption = false;
    this.state = next;
    this.logger.stopHeartbeat();
    this.cancelSleepTimerSchedule();
    this.holdPreviewLimit();
    this.drift?.pause();
    this.musicRotator?.pause();
    this.clock?.cancelAll();
    this.muteNow();
    if (this.context && this.context.state === 'running') {
      await this.context.suspend().catch(() => {});
    }
    if (this.isStale(opId)) {
      return;
    }
    if (this.isAudible()) {
      // The call ended before the context had finished suspending.
      await this.context?.resume().catch(() => {});
      return;
    }
    if (this.state !== next) {
      return;
    }
    void this.logger.recordHeartbeat();
    await this.syncNotification('paused');
    this.emit();
  }

  private muteNow(): void {
    if (this.context && this.masterGain) {
      const nowCtx = this.context.currentTime;
      this.masterGain.gain.cancelScheduledValues(nowCtx);
      this.masterGain.gain.setValueAtTime(0, nowCtx);
    }
  }

  private takeHoldAfterStart(): 'paused' | 'interrupted' | null {
    const hold = this.holdAfterStart;
    this.holdAfterStart = null;
    return hold;
  }

  private isAudible(): boolean {
    return this.state === 'playing';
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

  /** Lets a running preview play on, without touching the sound. */
  public endPreviewLimit(): void {
    if (this.previewLeftSec === null) {
      return;
    }
    this.holdPreviewLimit();
    this.previewLeftSec = null;
    this.emit();
  }

  /** Counts on the audio clock, so paused time is not taken off a preview. */
  private runPreviewLimit(): void {
    this.holdPreviewLimit();
    if (this.previewLeftSec === null || !this.clock) {
      return;
    }
    const opId = this.operationId;
    this.previewCountingFrom = this.clock.currentTime;
    this.previewHandle = this.clock.scheduleAfter(this.previewLeftSec, () => {
      if (this.isStale(opId) || this.state !== 'playing' || this.halting) {
        return;
      }
      this.previewEnded = true;
      void this.stopInternal('preview', false);
    });
  }

  private holdPreviewLimit(): void {
    this.previewHandle?.cancel();
    this.previewHandle = null;
    if (
      this.previewLeftSec !== null &&
      this.previewCountingFrom !== null &&
      this.clock
    ) {
      const played = this.clock.currentTime - this.previewCountingFrom;
      this.previewLeftSec = Math.max(0, this.previewLeftSec - played);
    }
    this.previewCountingFrom = null;
  }

  private async stopInternal(
    reason: SessionEndReason,
    skipFade: boolean
  ): Promise<void> {
    const opId = ++this.operationId;
    const wasPlaying = this.state === 'playing';
    this.halting = true;
    this.holdAfterStart = null;
    this.logger.stopHeartbeat();
    this.cancelSleepTimerSchedule();
    this.holdPreviewLimit();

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

    // A new window may be picked during any of these steps and then owns it all.
    await this.logger.endSession(reason, this.trackSwitchCount);
    if (this.isStale(opId)) {
      return;
    }
    await this.background.hideNotification();
    if (this.isStale(opId)) {
      return;
    }
    await this.background.deactivateSession();
    if (this.isStale(opId)) {
      return;
    }

    this.halting = false;
    this.previewLeftSec = null;
    this.state = 'idle';
    this.currentTrackId = null;
    this.currentTrackName = null;
    this.sleepTimerEndAtMs = null;
    this.errorMessage = null;
    this.emit();
  }

  private async syncNotification(state: 'playing' | 'paused'): Promise<void> {
    if (!this.activeScene) {
      return;
    }
    await this.background.showNotification({
      sceneName: this.activeScene.name,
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

  /** A start that was overtaken must not tear down the window that replaced it. */
  private async teardownIfOwned(context: AudioContext): Promise<void> {
    if (this.context === context) {
      await this.teardownGraph();
    } else if (context.state !== 'closed') {
      await context.close().catch(() => {});
    }
  }

  private async teardownGraph(): Promise<void> {
    this.logger.stopHeartbeat();
    this.cancelSleepTimerSchedule();
    this.modeChangePending = false;
    this.drift?.dispose();
    this.drift = null;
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
