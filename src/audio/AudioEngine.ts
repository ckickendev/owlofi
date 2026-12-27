import { AudioContext, type GainNode } from 'react-native-audio-api';
import { getSceneById } from '../scenes/scenes';
import { LoopingLayer, rampParamSmoothly } from './layers';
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
import { TrackRotator } from './trackRotation';
import type {
  EngineSnapshot,
  EngineState,
  LayerLevels,
  LayerName,
  PlaybackMode,
  SceneId,
  SceneSpec,
} from './types';

export type EngineListener = (snapshot: EngineSnapshot) => void;

export interface AudioEngineOptions {
  resolveScene?: (sceneId: SceneId) => SceneSpec;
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
  private readonly startFadeSec: number;
  private readonly stopFadeSec: number;
  private readonly switchOutSec: number;
  private readonly switchInSec: number;
  private readonly rng?: () => number;

  private context: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicRotator: TrackRotator | null = null;
  private padLayer: LoopingLayer | null = null;
  private ambienceLayer: LoopingLayer | null = null;

  private state: EngineState = 'idle';
  private sceneId: SceneId | null = null;
  private mode: PlaybackMode = 'chill';
  private currentTrackId: string | null = null;
  private currentTrackName: string | null = null;
  private trackSwitchCount = 0;
  private levels: LayerLevels = { ...DEFAULT_LAYER_LEVELS };
  private errorMessage: string | null = null;

  private operationId = 0;
  private listeners = new Set<EngineListener>();

  constructor(options: AudioEngineOptions = {}) {
    this.resolveScene = options.resolveScene ?? getSceneById;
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
      errorMessage: this.errorMessage,
    };
  }

  public subscribe(listener: EngineListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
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

    this.sceneId = sceneId;
    this.mode = mode;
    this.currentTrackId = null;
    this.currentTrackName = null;
    this.trackSwitchCount = 0;
    this.errorMessage = null;
    this.state = 'starting';
    this.emit();

    if (switching) {
      await this.fadeMasterAndWait(0, this.switchOutSec);
      if (this.isStale(opId)) {
        return;
      }
    }

    await this.teardownGraph();
    if (this.isStale(opId)) {
      return;
    }

    const context = new AudioContext();
    this.context = context;

    try {
      const scene = this.resolveScene(sceneId);
      if (context.state === 'suspended') {
        await context.resume();
      }
      if (this.isStale(opId)) {
        await this.teardownGraph();
        return;
      }

      const now = context.currentTime;
      const masterGain = context.createGain();
      masterGain.gain.setValueAtTime(0, now);
      masterGain.connect(context.destination);
      this.masterGain = masterGain;

      // Sprint 1: Drift automation is deferred to Sprint 3, so all 3 drift gains
      // remain at unity (1.0) so all 3 layers and loop seams can be verified.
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
      this.emit();
    } catch (error) {
      if (this.isStale(opId)) {
        await this.teardownGraph();
        return;
      }
      await this.teardownGraph();
      this.state = 'error';
      this.errorMessage =
        error instanceof Error ? error.message : 'Failed to start playback';
      this.emit();
    }
  }

  public async pause(): Promise<void> {
    if (this.state !== 'playing' || !this.context) {
      return;
    }
    const opId = this.operationId;
    this.musicRotator?.pause();
    await this.fadeMasterAndWait(0, this.stopFadeSec);
    if (this.isStale(opId) || !this.context) {
      return;
    }
    if (this.context.state === 'running') {
      await this.context.suspend();
    }
    this.state = 'paused';
    this.emit();
  }

  public async resume(): Promise<void> {
    if (
      (this.state !== 'paused' && this.state !== 'interrupted') ||
      !this.context ||
      !this.masterGain
    ) {
      return;
    }
    const opId = this.operationId;
    if (this.context.state === 'suspended') {
      await this.context.resume();
    }
    if (this.isStale(opId) || !this.context || !this.masterGain) {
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
    this.emit();
  }

  public async stop(): Promise<void> {
    const opId = ++this.operationId;
    const wasPlaying = this.state === 'playing';

    if (wasPlaying && this.context && this.masterGain) {
      await this.fadeMasterAndWait(0, this.stopFadeSec);
      if (this.isStale(opId)) {
        return;
      }
    }

    await this.teardownGraph();
    if (this.isStale(opId)) {
      return;
    }

    this.state = 'idle';
    this.currentTrackId = null;
    this.currentTrackName = null;
    this.errorMessage = null;
    this.emit();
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

  private isStale(opId: number): boolean {
    return this.operationId !== opId;
  }

  private async fadeMasterAndWait(
    target: number,
    durationSec: number
  ): Promise<void> {
    if (!this.context || !this.masterGain) {
      return;
    }
    rampParamSmoothly(
      this.masterGain.gain,
      target,
      this.context.currentTime,
      durationSec
    );
    if (durationSec > 0) {
      await new Promise<void>((resolve) => {
        setTimeout(resolve, Math.ceil(durationSec * 1000));
      });
    }
  }

  private async teardownGraph(): Promise<void> {
    this.musicRotator?.dispose();
    this.musicRotator = null;
    this.padLayer?.dispose();
    this.padLayer = null;
    this.ambienceLayer?.dispose();
    this.ambienceLayer = null;

    if (this.masterGain) {
      try {
        this.masterGain.disconnect();
      } catch {
        // Ignore disconnect errors
      }
      this.masterGain = null;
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
