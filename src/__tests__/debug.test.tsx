import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import DebugPlayerScreen from '../../app/debug';
import { audioEngine } from '../audio/AudioEngine';
import { DEFAULT_LAYER_LEVELS } from '../audio/levels';
import { usePlayerStore } from '../state/playerStore';
import { strings } from '../strings';

jest.mock('expo-sqlite/kv-store', () => ({
  __esModule: true,
  default: {
    getItem: jest.fn(async () => null),
    setItem: jest.fn(async () => undefined),
  },
}));

jest.mock('../audio/AudioEngine', () => ({
  audioEngine: {
    start: jest.fn(async () => undefined),
    pause: jest.fn(async () => undefined),
    resume: jest.fn(async () => undefined),
    stop: jest.fn(async () => undefined),
    nextTrack: jest.fn(async () => undefined),
    setLevel: jest.fn(),
    setSleepTimer: jest.fn(),
    goToSleep: jest.fn(),
    backToMusic: jest.fn(),
    setDriftMinutes: jest.fn(),
    setDriftPreview: jest.fn(),
    recoverSessionLogs: jest.fn(async () => []),
    getSessionLogs: jest.fn(async () => []),
    checkNotificationPermission: jest.fn(async () => 'Undetermined'),
    requestNotificationPermission: jest.fn(async () => 'Denied'),
    subscribe: jest.fn(() => () => undefined),
  },
}));

describe('Debug player', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    usePlayerStore.setState({
      state: 'idle',
      sceneId: 'rain-window',
      mode: 'chill',
      currentTrackId: null,
      currentTrackName: null,
      trackSwitchCount: 0,
      driftMinutes: 30,
      driftProgress: 0,
      driftPreview: false,
      sleepTimerHours: 0,
      sleepTimerEndAtMs: null,
      sessionLogs: [],
      notificationPromptVisible: false,
      hasAskedNotificationPermission: false,
      errorMessage: null,
    });
  });

  it('plays at once and explains notifications without blocking the sound', async () => {
    const { getByText, getByRole } = await render(<DebugPlayerScreen />);

    await fireEvent.press(
      getByRole('button', { name: strings.debugPlayer.play })
    );
    expect(audioEngine.start).toHaveBeenCalledWith(
      'rain-window',
      'chill',
      DEFAULT_LAYER_LEVELS,
      null
    );
    await waitFor(() => {
      expect(getByText(strings.notifications.explanation)).toBeTruthy();
    });
    expect(audioEngine.requestNotificationPermission).not.toHaveBeenCalled();

    await fireEvent.press(
      getByRole('button', { name: strings.notifications.continueButton })
    );
    await waitFor(() => {
      expect(audioEngine.requestNotificationPermission).toHaveBeenCalledTimes(1);
    });
    // The mock denies it; playback is neither stopped nor started again.
    expect(audioEngine.stop).not.toHaveBeenCalled();
    expect(audioEngine.start).toHaveBeenCalledTimes(1);
  });

  it('updates sleep timer when timer chip is pressed', async () => {
    const { getByRole } = await render(<DebugPlayerScreen />);

    const oneHourChip = getByRole('button', {
      name: `${strings.debugPlayer.sleepTimerLabel} 1h`,
    });
    await fireEvent.press(oneHourChip);

    expect(audioEngine.setSleepTimer).toHaveBeenCalledWith(1);
  });

  it('offers bed in Chill, then drift progress and the way back in Sleep', async () => {
    usePlayerStore.setState({ state: 'playing', mode: 'chill' });
    const { getByRole, getByText } = await render(
      <DebugPlayerScreen />
    );
    await fireEvent.press(
      getByRole('button', { name: strings.debugPlayer.goToSleep })
    );
    expect(audioEngine.goToSleep).toHaveBeenCalledTimes(1);

    await act(async () => {
      usePlayerStore.setState({ mode: 'sleep', driftProgress: 0.42 });
    });
    expect(getByText('42%')).toBeTruthy();
    await fireEvent.press(
      getByRole('button', { name: strings.debugPlayer.backToMusic })
    );
    expect(audioEngine.backToMusic).toHaveBeenCalledTimes(1);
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
