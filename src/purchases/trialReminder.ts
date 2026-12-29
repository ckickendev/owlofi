import { type NativeModule, requireOptionalNativeModule } from 'expo';
import { formatDate } from '../formatDate';
import { strings } from '../strings';
import type { ProStatus } from './types';

declare class LocalReminderModule extends NativeModule {
  canNotify(): boolean;
  schedule(atMs: number, title: string, body: string, url: string): boolean;
  cancel(): void;
}

const native =
  requireOptionalNativeModule<LocalReminderModule>('OwlofiLocalReminder');

export const REMIND_DAYS_BEFORE = 2;
const EARLIEST_HOUR = 9;
const LATEST_HOUR = 20;

/**
 * Two days before the trial ends, or a little earlier so that it comes in the
 * daytime: people start trials at midnight and should not be woken by one.
 */
export function reminderTimeFor(endsAt: number): number {
  const at = new Date(endsAt);
  at.setDate(at.getDate() - REMIND_DAYS_BEFORE);
  if (at.getHours() < EARLIEST_HOUR) {
    at.setDate(at.getDate() - 1);
    at.setHours(LATEST_HOUR, 0, 0, 0);
  } else if (at.getHours() >= LATEST_HOUR) {
    at.setHours(LATEST_HOUR, 0, 0, 0);
  }
  return at.getTime();
}

/** Null when there is nothing to remind about, or it is already too late. */
export function planReminder(
  status: ProStatus | null,
  now: number
): number | null {
  if (
    !status?.active ||
    !status.trial ||
    !status.willRenew ||
    status.expiresAt === null
  ) {
    return null;
  }
  const at = reminderTimeFor(status.expiresAt);
  return at > now ? at : null;
}

/** False when notifications are off, or the phone has no reminder support. */
export function canRemind(): boolean {
  return native?.canNotify() ?? false;
}

/** Sets, moves or removes the one reminder so that it matches the status. */
export function syncReminder(status: ProStatus | null, now: number): void {
  const at = planReminder(status, now);
  if (at === null || !status?.expiresAt) {
    // A reminder that is due any minute belongs to a trial that is still on.
    const stillOnTrial =
      status?.active && status.trial && status.willRenew;
    if (!stillOnTrial) {
      native?.cancel();
    }
    return;
  }
  native?.schedule(
    at,
    strings.pro.reminder.title,
    strings.pro.reminder.body(formatDate(status.expiresAt)),
    'owlofi://pro'
  );
}
