import {
  AudioManager,
  PlaybackNotificationManager,
  type AudioEventSubscription,
  type PermissionStatus,
  type PlaybackControlName,
} from 'react-native-audio-api';
import { onAppClosed } from './appClosed';
import type { PlaybackMode } from './types';

export type InterruptionEvent = Parameters<
  Parameters<typeof AudioManager.addSystemEventListener<'interruption'>>[1]
>[0];

export type RouteChangeEvent = Parameters<
  Parameters<typeof AudioManager.addSystemEventListener<'routeChange'>>[1]
>[0];

export interface BackgroundCallbacks {
  onPlay: () => void;
  onPause: () => void;
  onStop: () => void;
  onInterruption: (event: InterruptionEvent) => void;
  onRouteChange: (event: RouteChangeEvent) => void;
}

export interface BackgroundSessionController {
  attach(callbacks: BackgroundCallbacks): void;
  detach(): void;
  activateSession(): Promise<void>;
  deactivateSession(): Promise<void>;
  showNotification(info: {
    sceneName: string;
    mode: PlaybackMode;
    state: 'playing' | 'paused';
  }): Promise<void>;
  hideNotification(): Promise<void>;
  checkNotificationPermission(): Promise<PermissionStatus>;
  requestNotificationPermission(): Promise<PermissionStatus>;
}

const DISABLED_CONTROLS: readonly PlaybackControlName[] = [
  'seekTo',
  'skipForward',
  'skipBackward',
  'nextTrack',
  'previousTrack',
];

function formatModeArtist(mode: PlaybackMode): string {
  return mode === 'sleep' ? 'Sleep' : 'Chill';
}

export class NativeBackgroundSession implements BackgroundSessionController {
  private subscriptions: { remove: () => void }[] = [];
  private controlsConfigured = false;
  private attached = false;
  /** Goes up with every show or hide, so an older one knows it is outdated. */
  private notificationTurn = 0;

  public attach(callbacks: BackgroundCallbacks): void {
    if (this.attached) {
      return;
    }
    this.attached = true;

    AudioManager.setSystemOptions({
      ios: {
        category: 'playback',
        mode: 'default',
      },
    });
    AudioManager.observeAudioInterruptions('gain');

    const pushIfDefined = (sub: AudioEventSubscription | undefined) => {
      if (sub) {
        this.subscriptions.push(sub);
      }
    };

    pushIfDefined(
      AudioManager.addSystemEventListener('interruption', callbacks.onInterruption)
    );
    pushIfDefined(
      AudioManager.addSystemEventListener('routeChange', callbacks.onRouteChange)
    );
    pushIfDefined(
      PlaybackNotificationManager.addEventListener(
        'playbackNotificationPlay',
        callbacks.onPlay
      )
    );
    pushIfDefined(
      PlaybackNotificationManager.addEventListener(
        'playbackNotificationPause',
        callbacks.onPause
      )
    );
    pushIfDefined(
      PlaybackNotificationManager.addEventListener(
        'playbackNotificationStop',
        callbacks.onStop
      )
    );
    pushIfDefined(
      PlaybackNotificationManager.addEventListener(
        'playbackNotificationDismissed',
        callbacks.onStop
      )
    );
    // Android stops the service here, but the audio library starts it again.
    this.subscriptions.push(onAppClosed(callbacks.onStop));
  }

  public detach(): void {
    for (const sub of this.subscriptions) {
      sub.remove();
    }
    this.subscriptions = [];
    this.attached = false;
  }

  public async activateSession(): Promise<void> {
    try {
      await AudioManager.setAudioSessionActivity(true);
    } catch {
      // Keep playback resilient if OS session activation rejects transiently
    }
  }

  public async deactivateSession(): Promise<void> {
    try {
      await AudioManager.setAudioSessionActivity(false);
    } catch {
      // Ignore deactivation errors during teardown
    }
  }

  public async showNotification(info: {
    sceneName: string;
    mode: PlaybackMode;
    state: 'playing' | 'paused';
  }): Promise<void> {
    const turn = ++this.notificationTurn;
    const outdated = () => turn !== this.notificationTurn;
    try {
      const content = {
        title: info.sceneName,
        artist: formatModeArtist(info.mode),
        state: info.state,
        isLiveStream: true,
      };
      await PlaybackNotificationManager.show(content);

      if (!this.controlsConfigured && !outdated()) {
        await PlaybackNotificationManager.enableControl('play', true);
        await PlaybackNotificationManager.enableControl('pause', true);
        for (const control of DISABLED_CONTROLS) {
          await PlaybackNotificationManager.enableControl(control, false);
        }
        // Showing again after a hide would leave a notification for no sound.
        if (outdated()) {
          return;
        }
        this.controlsConfigured = true;
        // On Android enableControl() only reaches the media session on the next
        // full show(). Without this, lock-screen and headset buttons do nothing.
        await PlaybackNotificationManager.show(content);
      }
    } catch {
      // Permission denied or notification unavailable must not block audio
    }
  }

  public async hideNotification(): Promise<void> {
    this.notificationTurn += 1;
    this.controlsConfigured = false;
    try {
      await PlaybackNotificationManager.hide();
    } catch {
      // Ignore if notification was never shown
    }
  }

  public async checkNotificationPermission(): Promise<PermissionStatus> {
    try {
      return await AudioManager.checkNotificationPermissions();
    } catch {
      return 'Undetermined';
    }
  }

  public async requestNotificationPermission(): Promise<PermissionStatus> {
    try {
      return await AudioManager.requestNotificationPermissions();
    } catch {
      return 'Denied';
    }
  }
}
