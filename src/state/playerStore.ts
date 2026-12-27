import { create } from 'zustand';
import { audioEngine } from '../audio/AudioEngine';
import { DEFAULT_LAYER_LEVELS, clampSlider } from '../audio/levels';
import type {
  EngineSnapshot,
  EngineState,
  LayerLevels,
  LayerName,
  PlaybackMode,
  SceneId,
} from '../audio/types';

interface PlayerStoreState {
  state: EngineState;
  sceneId: SceneId;
  mode: PlaybackMode;
  currentTrackId: string | null;
  currentTrackName: string | null;
  trackSwitchCount: number;
  levelsByScene: Record<SceneId, LayerLevels>;
  errorMessage: string | null;
  start: (sceneId?: SceneId, mode?: PlaybackMode) => Promise<void>;
  pause: () => Promise<void>;
  resume: () => Promise<void>;
  stop: () => Promise<void>;
  nextTrack: () => Promise<void>;
  setLevel: (layer: LayerName, value: number) => void;
  applyEngineSnapshot: (snapshot: EngineSnapshot) => void;
}

function createInitialLevelsByScene(): Record<SceneId, LayerLevels> {
  return {
    'rain-window': { ...DEFAULT_LAYER_LEVELS },
    'last-train': { ...DEFAULT_LAYER_LEVELS },
    campfire: { ...DEFAULT_LAYER_LEVELS },
    'city-2am': { ...DEFAULT_LAYER_LEVELS },
  };
}

export const usePlayerStore = create<PlayerStoreState>((set, get) => ({
  state: 'idle',
  sceneId: 'rain-window',
  mode: 'chill',
  currentTrackId: null,
  currentTrackName: null,
  trackSwitchCount: 0,
  levelsByScene: createInitialLevelsByScene(),
  errorMessage: null,

  applyEngineSnapshot: (snapshot) => {
    set((prev) => ({
      state: snapshot.state,
      sceneId: snapshot.sceneId ?? prev.sceneId,
      mode: snapshot.mode,
      currentTrackId: snapshot.currentTrackId,
      currentTrackName: snapshot.currentTrackName,
      trackSwitchCount: snapshot.trackSwitchCount,
      errorMessage: snapshot.errorMessage,
    }));
  },

  start: async (sceneId, mode) => {
    const targetScene = sceneId ?? get().sceneId;
    const targetMode = mode ?? get().mode;
    const sceneLevels = get().levelsByScene[targetScene] ?? DEFAULT_LAYER_LEVELS;
    set({ sceneId: targetScene, mode: targetMode });
    await audioEngine.start(targetScene, targetMode, sceneLevels);
  },

  pause: async () => {
    await audioEngine.pause();
  },

  resume: async () => {
    await audioEngine.resume();
  },

  stop: async () => {
    await audioEngine.stop();
  },

  nextTrack: async () => {
    await audioEngine.nextTrack();
  },

  setLevel: (layer, value) => {
    const clamped = clampSlider(value);
    const activeScene = get().sceneId;
    set((prev) => ({
      levelsByScene: {
        ...prev.levelsByScene,
        [activeScene]: {
          ...prev.levelsByScene[activeScene],
          [layer]: clamped,
        },
      },
    }));
    audioEngine.setLevel(layer, clamped);
  },
}));

audioEngine.subscribe((snapshot) => {
  usePlayerStore.getState().applyEngineSnapshot(snapshot);
});
