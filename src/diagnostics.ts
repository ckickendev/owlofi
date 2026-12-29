import type { NightSessionLog } from './audio/types';
import { formatClock } from './formatClock';
import { SCENE_INFO } from './scenes/sceneInfo';

export const DIAGNOSTIC_DAYS = 7;

const DAY_MS = 24 * 60 * 60 * 1000;

export interface PhoneInfo {
  appVersion: string;
  model: string;
  system: string;
}

function formatDate(ms: number): string {
  const d = new Date(ms);
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${month}-${day}`;
}

function formatLength(ms: number): string {
  const minutes = Math.max(0, Math.round(ms / 60_000));
  return `${Math.floor(minutes / 60)} h ${minutes % 60} min`;
}

function describeSession(log: NightSessionLog): string {
  const until = log.endedAt ?? log.lastHeartbeatAt;
  // `unknown` means the app was closed or killed without stopping first.
  const ending = log.endedAt === null ? 'still open' : (log.reason ?? 'unknown');
  return [
    `${formatDate(log.startedAt)} ${formatClock(log.startedAt)}-${formatClock(until)}`,
    formatLength(until - log.startedAt),
    SCENE_INFO[log.sceneId]?.name ?? log.sceneId,
    `started in ${log.mode}`,
    `ended: ${ending}`,
    `${log.trackSwitches} track changes`,
  ].join(' | ');
}

/** Plain text the user can read before sharing. Nothing here leaves the phone. */
export function buildDiagnostics(
  phone: PhoneInfo,
  sessions: readonly NightSessionLog[],
  now: number
): string {
  const recent = sessions.filter(
    (log) => log.startedAt >= now - DIAGNOSTIC_DAYS * DAY_MS
  );
  return [
    'Owlofi diagnostics',
    `App version: ${phone.appVersion}`,
    `Phone: ${phone.model}`,
    `System: ${phone.system}`,
    `Copied: ${formatDate(now)} ${formatClock(now)}`,
    '',
    `Playback, last ${DIAGNOSTIC_DAYS} days (newest first):`,
    ...(recent.length > 0 ? recent.map(describeSession) : ['Nothing played.']),
  ].join('\n');
}
