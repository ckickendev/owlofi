import { fireEvent, render, waitFor } from '@testing-library/react-native';
import DebugPlayerScreen from '../index';
import { audioEngine } from '../../src/audio/AudioEngine';
import { DEFAULT_LAYER_LEVELS } from '../../src/audio/levels';
import { usePlayerStore } from '../../src/state/playerStore';
import { strings } from '../../src/strings';

jest.mock('expo-sqlite/kv-store', () => ({
  __esModule: true,
  default: {
    getItem: jest.fn(async () => null),
    setItem: jest.fn(async () => undefined),
  },
}));

jest.mock('../../src/audio/AudioEngine', () => ({
  audioEngine: {
    start: jest.fn(async () => undefined),
    pause: jest.fn(async () => undefined),
    resume: jest.fn(async () => undefined),
    stop: jest.fn(async () => undefined),
    nextTrack: jest.fn(async () => undefined),
    setLevel: jest.fn(),
    setSleepTimer: jest.fn(),
    recoverSessionLogs: jest.fn(async () => []),
    getSessionLogs: jest.fn(async () => []),
    checkNotificationPermission: jest.fn(async () => 'Undetermined'),
    requestNotificationPermission: jest.fn(async () => 'Denied'),
    subscribe: jest.fn(() => () => undefined),
  },
}));

describe('DebugPlayerScreen (Sprint 2)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    usePlayerStore.setState({
      state: 'idle',
      sceneId: 'rain-window',
      mode: 'chill',
      currentTrackId: null,
      currentTrackName: null,
      trackSwitchCount: 0,
      levelsByScene: {
        'rain-window': { ...DEFAULT_LAYER_LEVELS },
        'last-train': { ...DEFAULT_LAYER_LEVELS },
        campfire: { ...DEFAULT_LAYER_LEVELS },
        'city-2am': { ...DEFAULT_LAYER_LEVELS },
      },
      sleepTimerHours: 0,
      sleepTimerEndAtMs: null,
      sessionLogs: [],
      notificationPromptVisible: false,
      hasAskedNotificationPermission: false,
      errorMessage: null,
    });
  });

  it('asks for notification permission with explanation on first play and still plays if denied', async () => {
    const { getByText, getByRole } = await render(<DebugPlayerScreen />);

    const playButton = getByRole('button', { name: strings.debugPlayer.play });
    await fireEvent.press(playButton);

    await waitFor(() => {
      expect(getByText(strings.notifications.explanation)).toBeTruthy();
    });
    expect(audioEngine.start).not.toHaveBeenCalled();

    const continueButton = getByRole('button', {
      name: strings.notifications.continueButton,
    });
    await fireEvent.press(continueButton);

    await waitFor(() => {
      expect(audioEngine.requestNotificationPermission).toHaveBeenCalledTimes(1);
      expect(audioEngine.start).toHaveBeenCalledWith(
        'rain-window',
        'chill',
        DEFAULT_LAYER_LEVELS
      );
    });
  });

  it('updates sleep timer when timer chip is pressed', async () => {
    const { getByRole } = await render(<DebugPlayerScreen />);

    const oneHourChip = getByRole('button', {
      name: `${strings.debugPlayer.sleepTimerLabel} 1h`,
    });
    await fireEvent.press(oneHourChip);

    expect(audioEngine.setSleepTimer).toHaveBeenCalledWith(1);
  });

  it('enables Next track button when playing and calls engine.nextTrack', async () => {
    usePlayerStore.setState({
      state: 'playing',
      currentTrackName: 'Window Piano (Placeholder 1)',
      hasAskedNotificationPermission: true,
    });

    const { getByText, getByRole } = await render(<DebugPlayerScreen />);
    expect(getByText('Window Piano (Placeholder 1)')).toBeTruthy();

    const nextBtn = getByRole('button', { name: strings.debugPlayer.nextTrack });
    await fireEvent.press(nextBtn);

    await waitFor(() => {
      expect(audioEngine.nextTrack).toHaveBeenCalledTimes(1);
    });
  });
});
