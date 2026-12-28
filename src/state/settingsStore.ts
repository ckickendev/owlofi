import Storage from 'expo-sqlite/kv-store';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type {
  DriftDurationMinutes,
  LayerName,
  SceneId,
} from '../audio/types';
import {
  SETTINGS_VERSION,
  type SavedSettings,
  createDefaultSettings,
  sanitizeSettings,
} from './savedSettings';

export const SETTINGS_KEY = 'owlofi.settings';

interface SettingsState extends SavedSettings {
  setLastScene: (sceneId: SceneId) => void;
  setLevel: (sceneId: SceneId, layer: LayerName, value: number) => void;
  setDriftMinutes: (minutes: DriftDurationMinutes) => void;
}

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set) => ({
      ...createDefaultSettings(),
      setLastScene: (lastSceneId) => set({ lastSceneId }),
      setLevel: (sceneId, layer, value) =>
        set((prev) => ({
          levelsByScene: {
            ...prev.levelsByScene,
            [sceneId]: { ...prev.levelsByScene[sceneId], [layer]: value },
          },
        })),
      setDriftMinutes: (driftMinutes) => set({ driftMinutes }),
    }),
    {
      name: SETTINGS_KEY,
      version: SETTINGS_VERSION,
      storage: createJSONStorage(() => Storage),
      // playerStore.initialize() loads the data before the first screen shows.
      skipHydration: true,
      partialize: ({ lastSceneId, levelsByScene, driftMinutes }) => ({
        lastSceneId,
        levelsByScene,
        driftMinutes,
      }),
      migrate: (saved) => sanitizeSettings(saved),
      merge: (saved, current) => ({ ...current, ...sanitizeSettings(saved) }),
    }
  )
);

/** Never rejects: unreadable data simply leaves the defaults in place. */
export async function loadSettings(): Promise<void> {
  try {
    await useSettingsStore.persist.rehydrate();
  } catch {
    // Defaults are already in the store
  }
}
