export type EngineState =
  | 'idle'
  | 'starting'
  | 'playing'
  | 'paused'
  | 'interrupted'
  | 'error';

export type PlaybackMode = 'chill' | 'sleep';

export type LayerName = 'music' | 'pad' | 'ambience';

export type SceneId = 'rain-window' | 'last-train' | 'campfire' | 'city-2am';

export type DriftDurationMinutes = 30 | 45 | 60;

export type SleepTimerHours = 0 | 1 | 2 | 4 | 8;

export type LayerLevels = Record<LayerName, number>;

export type SessionEndReason =
  | 'user'
  | 'timer'
  | 'preview'
  | 'interruption'
  | 'route'
  | 'error'
  | 'unknown';

export interface NightSessionLog {
  id: string;
  sceneId: SceneId;
  mode: PlaybackMode;
  startedAt: number;
  endedAt: number | null;
  lastHeartbeatAt: number;
  reason: SessionEndReason | null;
  trackSwitches: number;
}

export interface AudioAssetSpec {
  id: string;
  sceneId: SceneId;
  role: LayerName;
  name: string;
  file: string;
  loopLengthSec: number;
  loopStartSec: number;
  loopEndSec: number;
  source: string;
  license: string;
  assetModule: number;
}

export interface SceneSpec {
  id: SceneId;
  name: string;
  music: AudioAssetSpec[];
  pad: AudioAssetSpec;
  ambience: AudioAssetSpec;
}

export interface EngineSnapshot {
  state: EngineState;
  sceneId: SceneId | null;
  mode: PlaybackMode;
  currentTrackId: string | null;
  currentTrackName: string | null;
  trackSwitchCount: number;
  levels: LayerLevels;
  driftMinutes: DriftDurationMinutes;
  /** 0 in Chill, then 0..1 while sleeping; stays at 1 once only ambience is left. */
  driftProgress: number;
  driftPreview: boolean;
  sleepTimerHours: SleepTimerHours;
  sleepTimerEndAtMs: number | null;
  /** Only a short preview is playing. */
  previewing: boolean;
  /** The last session stopped because its preview was over. */
  previewEnded: boolean;
  errorMessage: string | null;
}
