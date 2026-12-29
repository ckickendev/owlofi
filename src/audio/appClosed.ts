import { type NativeModule, requireOptionalNativeModule } from 'expo';

declare class AppClosedModule extends NativeModule<{
  onAppClosed: () => void;
}> {
  moveToBackground(): boolean;
}

const native = requireOptionalNativeModule<AppClosedModule>('OwlofiAppClosed');

/**
 * Calls back when the user swipes the app away from Recents. Android only: iOS
 * ends the app itself. See modules/app-closed.
 */
export function onAppClosed(listener: () => void): { remove: () => void } {
  return (
    native?.addListener('onAppClosed', listener) ?? { remove: () => undefined }
  );
}

/** Leaves the app the way Home does. False when the phone should decide. */
export function moveToBackground(): boolean {
  return native?.moveToBackground() ?? false;
}
