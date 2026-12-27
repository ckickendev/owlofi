import { fireEvent, render, waitFor } from '@testing-library/react-native';
import DebugPlayerScreen from '../index';
import { audioEngine } from '../../src/audio/AudioEngine';
import { DEFAULT_LAYER_LEVELS } from '../../src/audio/levels';
import { usePlayerStore } from '../../src/state/playerStore';
import { strings } from '../../src/strings';

jest.mock('../../src/audio/AudioEngine', () => ({
  audioEngine: {
    start: jest.fn(async () => undefined),
    pause: jest.fn(async () => undefined),
    resume: jest.fn(async () => undefined),
    stop: jest.fn(async () => undefined),
    nextTrack: jest.fn(async () => undefined),
    setLevel: jest.fn(),
    subscribe: jest.fn(() => () => undefined),
  },
}));

describe('DebugPlayerScreen (Sprint 1)', () => {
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
      errorMessage: null,
    });
  });

  it('renders debug player controls and triggers start on Play press', async () => {
    const { getByText, getByRole } = await render(<DebugPlayerScreen />);

    expect(getByText(strings.appName)).toBeTruthy();
    expect(getByText(strings.debugPlayer.layers.music)).toBeTruthy();
    expect(getByText(strings.debugPlayer.layers.pad)).toBeTruthy();
    expect(getByText(strings.debugPlayer.layers.ambience)).toBeTruthy();

    const playButton = getByRole('button', { name: strings.debugPlayer.play });
    await fireEvent.press(playButton);

    await waitFor(() => {
      expect(audioEngine.start).toHaveBeenCalledWith(
        'rain-window',
        'chill',
        DEFAULT_LAYER_LEVELS
      );
    });
  });

  it('enables Next track button when playing and calls engine.nextTrack', async () => {
    usePlayerStore.setState({
      state: 'playing',
      currentTrackName: 'Window Piano (Placeholder 1)',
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
