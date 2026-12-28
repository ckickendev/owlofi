import { DEFAULT_DRIFT_MINUTES, DRIFT_DURATION_OPTIONS } from '../audio/drift';
import { DEFAULT_LAYER_LEVELS, clampSlider } from '../audio/levels';
import type {
  DriftDurationMinutes,
  LayerLevels,
  LayerName,
  SceneId,
} from '../audio/types';
import { SCENE_IDS } from '../scenes/sceneInfo';

export const SETTINGS_VERSION = 1;

export interface SavedSettings {
  /** Null until the first window has been picked. */
  lastSceneId: SceneId | null;
  levelsByScene: Record<SceneId, LayerLevels>;
  driftMinutes: DriftDurationMinutes;
}

export function createDefaultSettings(): SavedSettings {
  return {
    lastSceneId: null,
    levelsByScene: {
      'rain-window': { ...DEFAULT_LAYER_LEVELS },
      'last-train': { ...DEFAULT_LAYER_LEVELS },
      campfire: { ...DEFAULT_LAYER_LEVELS },
      'city-2am': { ...DEFAULT_LAYER_LEVELS },
    },
    driftMinutes: DEFAULT_DRIFT_MINUTES,
  };
}

function asRecord(value: unknown): Record<string, unknown> {
  return typeof value === 'object' && value !== null
    ? (value as Record<string, unknown>)
    : {};
}

function readLevel(value: unknown, layer: LayerName): number {
  return typeof value === 'number' && Number.isFinite(value)
    ? clampSlider(value)
    : DEFAULT_LAYER_LEVELS[layer];
}

/** Keeps every valid field and replaces anything damaged with its default. */
export function sanitizeSettings(raw: unknown): SavedSettings {
  const data = asRecord(raw);
  const savedLevels = asRecord(data.levelsByScene);
  const settings = createDefaultSettings();

  settings.lastSceneId =
    SCENE_IDS.find((id) => id === data.lastSceneId) ?? null;
  settings.driftMinutes =
    DRIFT_DURATION_OPTIONS.find((m) => m === data.driftMinutes) ??
    DEFAULT_DRIFT_MINUTES;
  for (const id of SCENE_IDS) {
    const levels = asRecord(savedLevels[id]);
    settings.levelsByScene[id] = {
      music: readLevel(levels.music, 'music'),
      pad: readLevel(levels.pad, 'pad'),
      ambience: readLevel(levels.ambience, 'ambience'),
    };
  }
  return settings;
}
