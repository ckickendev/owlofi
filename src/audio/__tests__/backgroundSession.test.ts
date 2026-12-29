import { PlaybackNotificationManager } from 'react-native-audio-api';
import { NativeBackgroundSession } from '../backgroundSession';

const mockCalls: string[] = [];

jest.mock('react-native-audio-api', () => ({
  AudioManager: {
    setSystemOptions: jest.fn(),
    observeAudioInterruptions: jest.fn(),
    addSystemEventListener: jest.fn(),
  },
  PlaybackNotificationManager: {
    show: jest.fn(async () => {
      mockCalls.push('show');
    }),
    hide: jest.fn(async () => {
      mockCalls.push('hide');
    }),
    addEventListener: jest.fn(),
    enableControl: jest.fn(async (name: string, enabled: boolean) => {
      mockCalls.push(`${name}:${enabled}`);
    }),
  },
}));

let mockCloseApp: (() => void) | undefined;
jest.mock('../appClosed', () => ({
  onAppClosed: (listener: () => void) => {
    mockCloseApp = listener;
    return { remove: jest.fn() };
  },
}));

const INFO = {
  sceneName: 'Rain on the Window',
  mode: 'chill',
  state: 'playing',
} as const;

describe('NativeBackgroundSession media controls', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockCalls.length = 0;
  });

  it('publishes play and pause to the media session on the first show', async () => {
    const session = new NativeBackgroundSession();
    await session.showNotification(INFO);

    expect(mockCalls).toContain('play:true');
    expect(mockCalls).toContain('pause:true');
    expect(mockCalls[mockCalls.length - 1]).toBe('show');
  });

  it('configures controls once, and again after the notification is hidden', async () => {
    const session = new NativeBackgroundSession();
    await session.showNotification(INFO);
    mockCalls.length = 0;

    await session.showNotification({ ...INFO, state: 'paused' });
    expect(mockCalls).toEqual(['show']);

    await session.hideNotification();
    expect(PlaybackNotificationManager.hide).toHaveBeenCalledTimes(1);
    mockCalls.length = 0;
    await session.showNotification(INFO);
    expect(mockCalls).toContain('pause:true');
    expect(mockCalls[mockCalls.length - 1]).toBe('show');
  });

  it('never shows the notification again after it was hidden halfway', async () => {
    const session = new NativeBackgroundSession();
    const showing = session.showNotification(INFO);
    await session.hideNotification();
    await showing;
    expect(mockCalls.lastIndexOf('hide')).toBeGreaterThan(
      mockCalls.lastIndexOf('show')
    );
  });

  it('stops when the app is swiped away', () => {
    const onStop = jest.fn();
    new NativeBackgroundSession().attach({
      onPlay: jest.fn(),
      onPause: jest.fn(),
      onStop,
      onInterruption: jest.fn(),
      onRouteChange: jest.fn(),
    });
    mockCloseApp?.();
    expect(onStop).toHaveBeenCalledTimes(1);
  });
});
