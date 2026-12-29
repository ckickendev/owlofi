import Storage from 'expo-sqlite/kv-store';
import { create } from 'zustand';
import { audioEngine } from '../audio/AudioEngine';
import { DEFAULT_DRIFT_MINUTES } from '../audio/drift';
import { clampSlider } from '../audio/levels';
import type {
  DriftDurationMinutes,
  EngineSnapshot,
  EngineState,
  LayerName,
  NightSessionLog,
  PlaybackMode,
  SceneId,
  SleepTimerHours,
} from '../audio/types';
import { PREVIEW_SEC } from '../purchases/access';
import { canPlayFully, usePurchaseStore } from '../purchases/purchaseStore';
import { loadSettings, useSettingsStore } from './settingsStore';

const NOTIF_ASKED_KEY = 'owlofi.notif_permission_asked.v1';

interface PlayerStoreState {
  /** Saved settings are loaded and the first screen can be drawn. */
  ready: boolean;
  state: EngineState;
  sceneId: SceneId;
  mode: PlaybackMode;
  currentTrackId: string | null;
  currentTrackName: string | null;
  trackSwitchCount: number;
  driftMinutes: DriftDurationMinutes;
  driftProgress: number;
  driftPreview: boolean;
  sleepTimerHours: SleepTimerHours;
  sleepTimerEndAtMs: number | null;
  sessionLogs: NightSessionLog[];
  notificationPromptVisible: boolean;
  hasAskedNotificationPermission: boolean;
  previewing: boolean;
  previewEnded: boolean;
  errorMessage: string | null;
  initialize: () => Promise<void>;
  start: (sceneId?: SceneId, mode?: PlaybackMode) => Promise<void>;
  answerNotificationPrompt: (allow: boolean) => Promise<void>;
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

async function rememberNotificationAsked(): Promise<void> {
  try {
    await Storage.setItem(NOTIF_ASKED_KEY, '1');
  } catch {
    // Ignore storage failure
  }
}

export const usePlayerStore = create<PlayerStoreState>((set, get) => ({
  ready: false,
  state: 'idle',
  sceneId: 'rain-window',
  mode: 'chill',
  currentTrackId: null,
  currentTrackName: null,
  trackSwitchCount: 0,
  driftMinutes: DEFAULT_DRIFT_MINUTES,
  driftProgress: 0,
  driftPreview: false,
  sleepTimerHours: 0,
  sleepTimerEndAtMs: null,
  sessionLogs: [],
  notificationPromptVisible: false,
  hasAskedNotificationPermission: false,
  previewing: false,
  previewEnded: false,
  errorMessage: null,

  initialize: async () => {
    // Android can rebuild the screen while music plays; recovering logs then
    // would close the session that is still running.
    if (get().ready) {
      return;
    }
    await Promise.all([
      loadSettings(),
      usePurchaseStore.getState().initialize(),
    ]);
    const saved = useSettingsStore.getState();
    audioEngine.setDriftMinutes(saved.driftMinutes);

    const recovered = await audioEngine.recoverSessionLogs();
    let asked = false;
    try {
      asked = (await Storage.getItem(NOTIF_ASKED_KEY)) === '1';
    } catch {
      asked = false;
    }
    set({
      ready: true,
      sceneId: saved.lastSceneId ?? get().sceneId,
      sessionLogs: recovered,
      hasAskedNotificationPermission: asked,
    });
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
      previewing: snapshot.previewing,
      previewEnded: snapshot.previewEnded,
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
    // The only place that looks at Pro: sound that is on is never locked.
    const full = canPlayFully(targetScene, usePurchaseStore.getState());
    const targetMode = full ? (mode ?? get().mode) : 'chill';
    set({ sceneId: targetScene, mode: targetMode });
    const settings = useSettingsStore.getState();
    if (full) {
      settings.setLastScene(targetScene);
    }

    // Sound first: the notification question never stands between tap and music.
    const playing = audioEngine.start(
      targetScene,
      targetMode,
      settings.levelsByScene[targetScene],
      full ? null : PREVIEW_SEC
    );
    if (full && !get().hasAskedNotificationPermission) {
      const status = await audioEngine.checkNotificationPermission();
      if (status === 'Undetermined') {
        set({ notificationPromptVisible: true });
      } else {
        await rememberNotificationAsked();
        set({ hasAskedNotificationPermission: true });
      }
    }
    await playing;
  },

  answerNotificationPrompt: async (allow) => {
    set({
      notificationPromptVisible: false,
      hasAskedNotificationPermission: true,
    });
    await rememberNotificationAsked();
    if (allow) {
      await audioEngine.requestNotificationPermission();
    }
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
    useSettingsStore.getState().setLevel(get().sceneId, layer, clamped);
    audioEngine.setLevel(layer, clamped);
  },

  goToSleep: (minutes) => {
    audioEngine.goToSleep(minutes);
  },

  backToMusic: () => {
    audioEngine.backToMusic();
  },

  setDriftMinutes: (minutes) => {
    useSettingsStore.getState().setDriftMinutes(minutes);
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

// Buying during a preview simply lets it play on.
usePurchaseStore.subscribe((purchases) => {
  const { previewing, sceneId } = usePlayerStore.getState();
  if (previewing && canPlayFully(sceneId, purchases)) {
    audioEngine.endPreviewLimit();
    useSettingsStore.getState().setLastScene(sceneId);
  }
});
