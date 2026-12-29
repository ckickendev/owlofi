import type { SceneId } from '../audio/types';
import type { ProStatus } from './types';

export const FREE_SCENE_ID: SceneId = 'rain-window';
export const PREVIEW_SEC = 60;

const DAY_MS = 24 * 60 * 60 * 1000;
/** A renewal cannot be seen without a connection, so the phone waits this long. */
export const OFFLINE_GRACE_MS = 7 * DAY_MS;

/**
 * Whether Pro is open right now. Only asked when something new starts playing;
 * nothing here may ever stop sound that is already on.
 */
export function hasPro(status: ProStatus | null, now: number): boolean {
  if (!status || !status.active) {
    return false;
  }
  if (status.expiresAt === null || now < status.expiresAt) {
    return true;
  }
  // Past its end date. Either the store said "still active" after that date
  // (a payment being retried), or nobody could ask the store since.
  const lastSure = Math.max(status.expiresAt, status.confirmedAt);
  const storeKeptItOpen = status.confirmedAt >= status.expiresAt;
  return (
    (storeKeptItOpen || status.willRenew) && now < lastSure + OFFLINE_GRACE_MS
  );
}

export function isProScene(sceneId: SceneId): boolean {
  return sceneId !== FREE_SCENE_ID;
}
