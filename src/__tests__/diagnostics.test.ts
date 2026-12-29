import type { NightSessionLog } from '../audio/types';
import { buildDiagnostics } from '../diagnostics';

const HOUR = 3_600_000;
const NOW = new Date(2026, 11, 28, 9, 0).getTime();
const PHONE = {
  appVersion: '1.0.0',
  model: 'Test Phone',
  system: 'Android 15 (API 35)',
};

function night(startedAt: number, hours: number): NightSessionLog {
  return {
    id: String(startedAt),
    sceneId: 'campfire',
    mode: 'sleep',
    startedAt,
    endedAt: startedAt + hours * HOUR,
    lastHeartbeatAt: startedAt + hours * HOUR,
    reason: 'user',
    trackSwitches: 12,
  };
}

describe('buildDiagnostics', () => {
  it('lists the phone and each playback of the last 7 days', () => {
    const lastNight = new Date(2026, 11, 27, 23, 30).getTime();
    const text = buildDiagnostics(
      PHONE,
      [night(lastNight, 7.5), night(NOW - 8 * 24 * HOUR, 6)],
      NOW
    );
    expect(text).toContain('App version: 1.0.0');
    expect(text).toContain('Phone: Test Phone');
    expect(text).toContain('Android 15 (API 35)');
    expect(text).toContain(
      '2026-12-27 23:30-07:00 | 7 h 30 min | Campfire | started in sleep | ended: user | 12 track changes'
    );
    expect(text.match(/Campfire/g)).toHaveLength(1);
  });

  it('marks playback that is still open and copes with an empty log', () => {
    const open = { ...night(NOW - HOUR, 1), endedAt: null, reason: null };
    expect(buildDiagnostics(PHONE, [open], NOW)).toContain('ended: still open');
    expect(buildDiagnostics(PHONE, [], NOW)).toContain('Nothing played.');
  });
});
