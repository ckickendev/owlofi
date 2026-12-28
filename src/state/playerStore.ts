import Storage from 'expo-sqlite/kv-store';
import { create } from 'zustand';
import { audioEngine } from '../audio/AudioEngine';
import { DEFAULT_DRIFT_MINUTES } from '../audio/drift';
import { DEFAULT_LAYER_LEVELS, clampSlider } from '../audio/levels';
import type {
  DriftDurationMinutes,
  EngineSnapshot,
  EngineState,
  LayerLevels,
  LayerName,
  NightSessionLog,
  PlaybackMode,
  SceneId,
  SleepTimerHours,
} from '../audio/types';

const NOTIF_ASKED_KEY = 'owlofi.notif_permission_asked.v1';

interface PlayerStoreState {
  state: EngineState;
  sceneId: SceneId;
  mode: PlaybackMode;
  currentTrackId: string | null;
  currentTrackName: string | null;
  trackSwitchCount: number;
  levelsByScene: Record<SceneId, LayerLevels>;
  driftMinutes: DriftDurationMinutes;
  driftProgress: number;
  driftPreview: boolean;
  sleepTimerHours: SleepTimerHours;
  sleepTimerEndAtMs: number | null;
  sessionLogs: NightSessionLog[];
  notificationPromptVisible: boolean;
  hasAskedNotificationPermission: boolean;
  errorMessage: string | null;
  initialize: () => Promise<void>;
  start: (sceneId?: SceneId, mode?: PlaybackMode) => Promise<void>;
  confirmNotificationPermissionAndStart: () => Promise<void>;
  pause: () => Promise<void>;
  resume: () => Promise<void>;
  stop: () => Promise<void>;
  nextTrack: () => Promise<void>;
  setLevel: (layer: LayerName, value: number) => void;
  goToSleep: (minutes?: DriftDurationMinutes) => void;
  backToMusic: () => void;
  setDriftMinutes: (minutes: DriftDurationMinutes) => void;
  setDriftPreview: (enabled: boolean) => void;
  setSleepTimer: (hours: SleepTimerHours) => void;
  refreshSessionLogs: () => Promise<void>;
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
  driftMinutes: DEFAULT_DRIFT_MINUTES,
  driftProgress: 0,
  driftPreview: false,
  sleepTimerHours: 0,
  sleepTimerEndAtMs: null,
  sessionLogs: [],
  notificationPromptVisible: false,
  hasAskedNotificationPermission: false,
  errorMessage: null,

  initialize: async () => {
    const recovered = await audioEngine.recoverSessionLogs();
    let asked = false;
    try {
      asked = (await Storage.getItem(NOTIF_ASKED_KEY)) === '1';
    } catch {
      asked = false;
    }
    set({ sessionLogs: recovered, hasAskedNotificationPermission: asked });
  },

  applyEngineSnapshot: (snapshot) => {
    const before = get();
    const logChanged =
      snapshot.state !== before.state ||
      snapshot.trackSwitchCount !== before.trackSwitchCount;
    set((prev) => ({
      state: snapshot.state,
      sceneId: snapshot.sceneId ?? prev.sceneId,
      mode: snapshot.mode,
      currentTrackId: snapshot.currentTrackId,
      currentTrackName: snapshot.currentTrackName,
      trackSwitchCount: snapshot.trackSwitchCount,
      driftMinutes: snapshot.driftMinutes,
      driftProgress: snapshot.driftProgress,
      driftPreview: snapshot.driftPreview,
      sleepTimerHours: snapshot.sleepTimerHours,
      sleepTimerEndAtMs: snapshot.sleepTimerEndAtMs,
      errorMessage: snapshot.errorMessage,
    }));
    if (
      logChanged &&
      (snapshot.state === 'idle' || snapshot.state === 'playing')
    ) {
      void get().refreshSessionLogs();
    }
  },

  start: async (sceneId, mode) => {
    const targetScene = sceneId ?? get().sceneId;
    const targetMode = mode ?? get().mode;
    set({ sceneId: targetScene, mode: targetMode });

    if (!get().hasAskedNotificationPermission) {
      const status = await audioEngine.checkNotificationPermission();
      if (status === 'Undetermined') {
        set({ notificationPromptVisible: true });
        return;
      }
      set({ hasAskedNotificationPermission: true });
      try {
        await Storage.setItem(NOTIF_ASKED_KEY, '1');
      } catch {
        // Ignore storage failure
      }
    }

    const sceneLevels = get().levelsByScene[targetScene] ?? DEFAULT_LAYER_LEVELS;
    await audioEngine.start(targetScene, targetMode, sceneLevels);
  },

  confirmNotificationPermissionAndStart: async () => {
    set({
      notificationPromptVisible: false,
      hasAskedNotificationPermission: true,
    });
    try {
      await Storage.setItem(NOTIF_ASKED_KEY, '1');
    } catch {
      // Ignore storage failure
    }
    // Permission may be granted or denied; playback proceeds either way
    await audioEngine.requestNotificationPermission();

    const { sceneId, mode, levelsByScene } = get();
    const sceneLevels = levelsByScene[sceneId] ?? DEFAULT_LAYER_LEVELS;
    await audioEngine.start(sceneId, mode, sceneLevels);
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

  goToSleep: (minutes) => {
    audioEngine.goToSleep(minutes);
  },

  backToMusic: () => {
    audioEngine.backToMusic();
  },

  setDriftMinutes: (minutes) => {
    audioEngine.setDriftMinutes(minutes);
  },

  setDriftPreview: (enabled) => {
    audioEngine.setDriftPreview(enabled);
  },

  setSleepTimer: (hours) => {
    audioEngine.setSleepTimer(hours);
  },

  refreshSessionLogs: async () => {
    const logs = await audioEngine.getSessionLogs();
    set({ sessionLogs: logs });
  },
}));

audioEngine.subscribe((snapshot) => {
  usePlayerStore.getState().applyEngineSnapshot(snapshot);
});
