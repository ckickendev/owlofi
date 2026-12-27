import { fireEvent, render, waitFor } from '@testing-library/react-native';
import HomeScreen from '../index';
import { audioEngine } from '../../src/audio/AudioEngine';
import { usePlayerStore } from '../../src/state/playerStore';
import { strings } from '../../src/strings';

jest.mock('../../src/audio/AudioEngine', () => ({
  audioEngine: {
    playTestTone: jest.fn(async () => undefined),
  },
}));

describe('HomeScreen (Sprint 0)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    usePlayerStore.setState({ isPlayingTestTone: false, errorMessage: null });
  });

  it('renders app name and plays test tone on button press', async () => {
    const { getByText, getByRole } = await render(<HomeScreen />);

    expect(getByText(strings.appName)).toBeTruthy();

    const button = getByRole('button', { name: strings.testTone.button });
    await fireEvent.press(button);

    await waitFor(() => {
      expect(audioEngine.playTestTone).toHaveBeenCalledTimes(1);
    });
  });
});
