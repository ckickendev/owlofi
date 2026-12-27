import { create } from 'zustand';
import { audioEngine } from '../audio/AudioEngine';

interface PlayerState {
  isPlayingTestTone: boolean;
  errorMessage: string | null;
  playTestTone: () => Promise<void>;
}

export const usePlayerStore = create<PlayerState>((set, get) => ({
  isPlayingTestTone: false,
  errorMessage: null,
  playTestTone: async () => {
    if (get().isPlayingTestTone) {
      return;
    }

    set({ isPlayingTestTone: true, errorMessage: null });
    try {
      await audioEngine.playTestTone();
      set({ isPlayingTestTone: false });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Unknown audio error';
      set({ isPlayingTestTone: false, errorMessage: message });
    }
  },
}));
