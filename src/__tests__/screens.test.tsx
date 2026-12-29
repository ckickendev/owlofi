import { act, fireEvent, render } from '@testing-library/react-native';
import { Clipboard } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import PickWindowScreen from '../../app/index';
import PlayerScreen from '../../app/player';
import ProRoute from '../../app/pro';
import SettingsScreen from '../../app/settings';
import { audioEngine } from '../audio/AudioEngine';
import { IDLE_DIM_MS } from '../hooks/useIdleDim';
import { SceneWindow } from '../components/scenes/SceneWindow';
import { usePurchaseStore } from '../purchases/purchaseStore';
import type { ProStatus } from '../purchases/types';
import { SCENE_IDS } from '../scenes/sceneInfo';
import { isSceneReady } from '../scenes/scenes';
import { usePlayerStore } from '../state/playerStore';
import { createDefaultSettings } from '../state/savedSettings';
import { useSettingsStore } from '../state/settingsStore';
import { strings } from '../strings';

const mockRouter = {
  push: jest.fn(),
  back: jest.fn(),
  replace: jest.fn(),
  canGoBack: () => true,
};
jest.mock('expo-router', () => ({
  Redirect: () => null,
  useRouter: () => mockRouter,
  useIsFocused: () => true,
}));
// Only what Rain uses. The real motion is checked on a device.
jest.mock('react-native-reanimated', () => {
  const { View } = jest.requireActual('react-native');
  return {
    __esModule: true,
    default: { View },
    Easing: { linear: undefined },
    cancelAnimation: jest.fn(),
    useAnimatedStyle: () => ({}),
    useSharedValue: () => ({ get: () => 0, set: jest.fn() }),
    withRepeat: jest.fn(),
    withSequence: jest.fn(),
    withTiming: jest.fn(),
  };
});
jest.mock('expo-sqlite/kv-store', () => ({
  __esModule: true,
  default: {
    getItem: jest.fn(async () => null),
    setItem: jest.fn(async () => undefined),
    removeItem: jest.fn(),
  },
}));
jest.mock('../audio/AudioEngine', () => ({
  audioEngine: {
    start: jest.fn(async () => undefined),
    pause: jest.fn(async () => undefined),
    resume: jest.fn(async () => undefined),
    stop: jest.fn(async () => undefined),
    setLevel: jest.fn(),
    setSleepTimer: jest.fn(),
    goToSleep: jest.fn(),
    backToMusic: jest.fn(),
    setDriftMinutes: jest.fn(),
    endPreviewLimit: jest.fn(),
    getSessionLogs: jest.fn(async () => []),
    checkNotificationPermission: jest.fn(async () => 'Granted'),
    subscribe: jest.fn(() => () => undefined),
  },
}));

jest.mock('../scenes/scenes', () => {
  const actual = jest.requireActual('../scenes/scenes');
  return { ...actual, isSceneReady: jest.fn(actual.isSceneReady) };
});

const metrics = {
  frame: { x: 0, y: 0, width: 360, height: 740 },
  insets: { top: 24, left: 0, right: 0, bottom: 24 },
};
const show = (screen: React.ReactElement) =>
  render(<SafeAreaProvider initialMetrics={metrics}>{screen}</SafeAreaProvider>);
const text = strings.player;

const pro: ProStatus = {
  active: true,
  kind: 'lifetime',
  trial: false,
  willRenew: false,
  expiresAt: null,
  confirmedAt: Date.now(),
  manageUrl: null,
};
const realPurchases = usePurchaseStore.getState();

describe('screens', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.clearAllMocks();
    useSettingsStore.setState(createDefaultSettings());
    usePurchaseStore.setState({ ...realPurchases, status: null }, true);
    usePlayerStore.setState({
      ready: true,
      state: 'idle',
      sceneId: 'rain-window',
      mode: 'chill',
      driftProgress: 0,
      errorMessage: null,
      previewing: false,
      previewEnded: false,
      hasAskedNotificationPermission: true,
      notificationPromptVisible: false,
    });
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('starts Chill with one tap on a window', async () => {
    const { getByRole, getByText } = await show(<PickWindowScreen />);
    expect(getByText(strings.home.welcome)).toBeTruthy();
    await fireEvent.press(getByRole('button', { name: /Rain on the Window/ }));
    expect(audioEngine.start).toHaveBeenCalledWith(
      'rain-window',
      'chill',
      expect.anything(),
      null
    );
    expect(mockRouter.push).toHaveBeenCalledWith('/player');
  });

  it('does not start a window that has no sound yet', async () => {
    const ready = jest.mocked(isSceneReady);
    ready.mockImplementation((id) => id !== 'last-train');
    const { getByRole } = await show(<PickWindowScreen />);
    await fireEvent.press(getByRole('button', { name: /Last Train/ }));
    expect(audioEngine.start).not.toHaveBeenCalled();
    ready.mockImplementation(() => true);
  });

  it.each([/Last Train/, /Campfire/, /City at 2 AM/])(
    'starts %s with one tap',
    async (name) => {
      const { getByRole } = await show(<PickWindowScreen />);
      await fireEvent.press(getByRole('button', { name }));
      expect(audioEngine.start).toHaveBeenCalledTimes(1);
    }
  );

  it('plays only a preview of a Pro window and does not open the shop', async () => {
    const { getByRole, getAllByText } = await show(<PickWindowScreen />);
    expect(getAllByText(strings.home.proNote)).toHaveLength(3);
    await fireEvent.press(getByRole('button', { name: /Campfire/ }));
    expect(audioEngine.start).toHaveBeenCalledWith(
      'campfire',
      'chill',
      expect.anything(),
      60
    );
    expect(mockRouter.push).toHaveBeenCalledTimes(1);
    expect(mockRouter.push).toHaveBeenCalledWith('/player');
    expect(useSettingsStore.getState().lastSceneId).toBeNull();
  });

  it('plays every window in full with Pro', async () => {
    usePurchaseStore.setState({ status: pro });
    const { getByRole, queryByText } = await show(<PickWindowScreen />);
    expect(queryByText(strings.home.proNote)).toBeNull();
    await fireEvent.press(getByRole('button', { name: /Campfire/ }));
    expect(audioEngine.start).toHaveBeenCalledWith(
      'campfire',
      'chill',
      expect.anything(),
      null
    );
  });

  it('offers Pro in a preview, and lets it play on once bought', async () => {
    usePlayerStore.setState({
      state: 'playing',
      sceneId: 'campfire',
      previewing: true,
    });
    const { getByRole, queryByRole } = await show(<PlayerScreen />);
    expect(queryByRole('button', { name: text.goToSleep })).toBeNull();
    await fireEvent.press(getByRole('button', { name: text.seePro }));
    expect(mockRouter.push).toHaveBeenCalledWith('/pro');
    await act(async () => usePurchaseStore.setState({ status: pro }));
    expect(audioEngine.endPreviewLimit).toHaveBeenCalled();
  });

  it('leaves the night alone when Pro ends while it plays', async () => {
    usePurchaseStore.setState({ status: pro });
    usePlayerStore.setState({
      state: 'playing',
      mode: 'sleep',
      sceneId: 'campfire',
    });
    const { getByRole, queryByRole } = await show(<PlayerScreen />);
    await act(async () =>
      usePurchaseStore.setState({ status: { ...pro, active: false } })
    );
    expect(audioEngine.stop).not.toHaveBeenCalled();
    expect(audioEngine.pause).not.toHaveBeenCalled();
    expect(getByRole('button', { name: text.backToMusic })).toBeTruthy();
    expect(queryByRole('button', { name: text.seePro })).toBeNull();

    // The next time it is locked again.
    await act(async () => usePlayerStore.setState({ state: 'idle' }));
    expect(getByRole('button', { name: text.seePro })).toBeTruthy();
    await fireEvent.press(getByRole('button', { name: text.play }));
    expect(audioEngine.start).toHaveBeenCalledWith(
      'campfire',
      'chill',
      expect.anything(),
      60
    );
  });

  it('says what is charged and when before anyone can buy', async () => {
    const buy = jest.fn();
    usePurchaseStore.setState({
      openPro: async () => undefined,
      buy,
      offersState: 'ready',
      offers: [
        { id: 'y', kind: 'yearly', price: '€32.99', trialDays: 7 },
        { id: 'l', kind: 'lifetime', price: '€54.99', trialDays: 0 },
      ],
    });
    const { getByRole, getByText } = await show(<ProRoute />);
    expect(getByRole('button', { name: strings.pro.close })).toBeTruthy();
    expect(getByRole('button', { name: strings.pro.restore })).toBeTruthy();
    expect(getByRole('button', { name: strings.pro.terms })).toBeTruthy();
    expect(getByText(/On \w+ \d+, \d{4} you are charged €32.99/)).toBeTruthy();
    expect(getByText(/charged €54.99 today, once/)).toBeTruthy();
    expect(getByText(/You can cancel any time in the/)).toBeTruthy();
    // No native reminders here, so it must not promise one.
    expect(getByText(strings.pro.reminder.off)).toBeTruthy();
    await fireEvent.press(getByRole('button', { name: 'Start 7 days free' }));
    expect(buy).toHaveBeenCalledWith('y');
  });

  it('offers no second purchase while a payment waits', async () => {
    usePurchaseStore.setState({ openPro: async () => undefined, pending: true });
    const { getByText, queryByRole } = await show(<ProRoute />);
    expect(getByText(strings.pro.pending)).toBeTruthy();
    expect(queryByRole('button', { name: /Pay|free/ })).toBeNull();
  });

  it('returns to a running Drift without restarting it', async () => {
    useSettingsStore.setState({ lastSceneId: 'rain-window' });
    usePlayerStore.setState({ state: 'playing', mode: 'sleep' });
    const { getByRole, queryByText } = await show(<PickWindowScreen />);
    expect(queryByText(strings.home.welcome)).toBeNull();
    await fireEvent.press(getByRole('button', { name: /Rain on the Window/ }));
    expect(audioEngine.start).not.toHaveBeenCalled();
    expect(mockRouter.push).toHaveBeenCalledWith('/player');
  });

  it('goes to bed and back, and remembers the Drift time', async () => {
    usePlayerStore.setState({ state: 'playing' });
    const { getByRole } = await show(<PlayerScreen />);
    await fireEvent.press(getByRole('button', { name: text.goToSleep }));
    expect(audioEngine.goToSleep).toHaveBeenCalledTimes(1);
    await fireEvent.press(getByRole('radio', { name: /45 min/ }));
    expect(useSettingsStore.getState().driftMinutes).toBe(45);

    await act(async () => usePlayerStore.setState({ mode: 'sleep' }));
    await fireEvent.press(getByRole('button', { name: text.backToMusic }));
    expect(audioEngine.backToMusic).toHaveBeenCalledTimes(1);
  });

  it('dims after 20 seconds in Sleep; the first touch only brightens', async () => {
    usePlayerStore.setState({ state: 'playing', mode: 'sleep' });
    const { getByRole, queryByRole } = await show(<PlayerScreen />);
    await act(async () => jest.advanceTimersByTime(IDLE_DIM_MS - 100));
    expect(queryByRole('button', { name: text.stop })).toBeNull();
    await act(async () => jest.advanceTimersByTime(200));

    expect(queryByRole('button', { name: text.backToMusic })).toBeNull();
    await fireEvent.press(getByRole('button', { name: text.stop }));
    expect(audioEngine.stop).not.toHaveBeenCalled();
    await fireEvent.press(getByRole('button', { name: text.stop }));
    expect(audioEngine.stop).toHaveBeenCalledTimes(1);
    expect(getByRole('button', { name: text.backToMusic })).toBeTruthy();
  });

  it('never dims in Chill, and stays dark when the timer ends the night', async () => {
    usePlayerStore.setState({ state: 'playing', mode: 'chill' });
    const { getByRole, queryByRole } = await show(<PlayerScreen />);
    await act(async () => jest.advanceTimersByTime(IDLE_DIM_MS * 3));
    expect(queryByRole('button', { name: text.stop })).toBeNull();

    await act(async () => usePlayerStore.setState({ mode: 'sleep' }));
    await act(async () => jest.advanceTimersByTime(IDLE_DIM_MS + 100));
    await act(async () => usePlayerStore.setState({ state: 'idle' }));
    expect(queryByRole('button', { name: text.stop })).toBeNull();
    expect(getByRole('button', { name: new RegExp(text.dimHint) })).toBeTruthy();
  });

  it.each([
    ['starting', text.status.starting],
    ['interrupted', text.status.interrupted],
    ['error', text.status.error],
  ] as const)('explains the %s state', async (state, message) => {
    usePlayerStore.setState({ state });
    const { getByText } = await show(<PlayerScreen />);
    expect(getByText(new RegExp(message.slice(0, 20)))).toBeTruthy();
  });

  it('can be cancelled while the window is still opening', async () => {
    usePlayerStore.setState({ state: 'starting' });
    const { getByRole } = await show(<PlayerScreen />);
    await fireEvent.press(getByRole('button', { name: text.pause }));
    expect(audioEngine.stop).toHaveBeenCalledTimes(1);
  });

  it('offers a retry when the music could not be reloaded', async () => {
    usePlayerStore.setState({ state: 'playing', errorMessage: 'decode failed' });
    const { getByRole } = await show(<PlayerScreen />);
    await fireEvent.press(getByRole('button', { name: text.retryMusic }));
    expect(audioEngine.backToMusic).toHaveBeenCalledTimes(1);
  });

  it('opens levels and timer, usable with a screen reader', async () => {
    usePlayerStore.setState({ state: 'playing' });
    const { getByRole, getByLabelText } = await show(<PlayerScreen />);
    await fireEvent.press(getByRole('button', { name: text.sound }));
    await fireEvent(getByLabelText(text.levels.warmth), 'accessibilityAction', {
      nativeEvent: { actionName: 'decrement' },
    });
    expect(audioEngine.setLevel).toHaveBeenCalledWith(
      'pad',
      expect.closeTo(0.6, 5)
    );
    await fireEvent.press(getByRole('radio', { name: /2 hours/ }));
    expect(audioEngine.setSleepTimer).toHaveBeenCalledWith(2);
  });

  it.each(SCENE_IDS)('draws %s awake and at the end of Drift', async (id) => {
    for (const progress of [0, 1]) {
      const { getByTestId } = await show(
        <SceneWindow sceneId={id} progress={progress} testID="art" />
      );
      const art = getByTestId('art', { includeHiddenElements: true });
      await fireEvent(art, 'layout', {
        nativeEvent: { layout: { x: 0, y: 0, width: 360, height: 460 } },
      });
      expect(art.children.length).toBeGreaterThan(1);
    }
  });

  it('shows battery help, privacy and sound credits', async () => {
    const { getByText, getAllByText } = await show(<SettingsScreen />);
    expect(getByText(strings.settings.allNight.title)).toBeTruthy();
    expect(getByText('Samsung')).toBeTruthy();
    expect(getByText(strings.settings.privacy.withShop)).toBeTruthy();
    expect(getAllByText(/License: /)).toHaveLength(20);
  });

  it('copies the diagnostics and says so', async () => {
    const setString = jest
      .spyOn(Clipboard, 'setString')
      .mockImplementation(() => undefined);
    const { getByText } = await show(<SettingsScreen />);
    await act(async () => {
      fireEvent.press(getByText(strings.settings.diagnostics.copy));
    });
    expect(setString).toHaveBeenCalledWith(
      expect.stringContaining('Owlofi diagnostics')
    );
    expect(getByText(strings.settings.diagnostics.copied)).toBeTruthy();
  });
});
