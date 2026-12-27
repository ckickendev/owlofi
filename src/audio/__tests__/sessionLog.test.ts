import type { AudioContext } from 'react-native-audio-api';
import { AudioContextClock } from '../audioClock';
import {
  HEARTBEAT_INTERVAL_SEC,
  type KeyValueStorage,
  SessionLogger,
} from '../sessionLog';
import { createMockAudioContext } from './mockAudioApi';

function createMemoryStorage(): KeyValueStorage {
  const map = new Map<string, string>();
  return {
    getItem: async (key) => map.get(key) ?? null,
    setItem: async (key, value) => {
      map.set(key, value);
    },
  };
}

describe('SessionLogger (overnight log)', () => {
  it('records start, 60s heartbeats on AudioClock with switch counts, and clean end', async () => {
    let wallClockMs = 1_700_000_000_000;
    let switches = 0;
    const storage = createMemoryStorage();
    const ctx = createMockAudioContext();
    await ctx.resume();
    const clock = new AudioContextClock(ctx as unknown as AudioContext);
    const logger = new SessionLogger({ storage, now: () => wallClockMs });

    await logger.startSession('rain-window', 'chill', () => switches, clock);

    switches = 2;
    await ctx.advanceAudioTime(HEARTBEAT_INTERVAL_SEC, (_t, delta) => {
      wallClockMs += Math.round(delta * 1000);
    });

    let logs = await logger.getSessions();
    expect(logs).toHaveLength(1);
    expect(logs[0].endedAt).toBeNull();
    expect(logs[0].lastHeartbeatAt).toBe(1_700_000_060_000);
    expect(logs[0].trackSwitches).toBe(2);

    wallClockMs += 30_000;
    switches = 3;
    await logger.endSession('user', switches);

    logs = await logger.getSessions();
    expect(logs[0].endedAt).toBe(1_700_000_090_000);
    expect(logs[0].reason).toBe('user');
    expect(logs[0].trackSwitches).toBe(3);

    clock.dispose();
  });

  it('recovers an unclosed session on next launch with reason unknown and last heartbeat time', async () => {
    let wallClockMs = 1_700_000_000_000;
    const storage = createMemoryStorage();
    const ctx = createMockAudioContext();
    await ctx.resume();
    const clock = new AudioContextClock(ctx as unknown as AudioContext);
    const firstRun = new SessionLogger({ storage, now: () => wallClockMs });

    await firstRun.startSession('rain-window', 'sleep', () => 4, clock);

    await ctx.advanceAudioTime(HEARTBEAT_INTERVAL_SEC, (_t, delta) => {
      wallClockMs += Math.round(delta * 1000);
    });
    // Simulate process killed by OS without calling endSession()
    firstRun.stopHeartbeat();
    clock.dispose();

    // Next app launch
    wallClockMs += 3_600_000;
    const nextRun = new SessionLogger({ storage, now: () => wallClockMs });
    const recovered = await nextRun.recoverIncompleteSessions();

    expect(recovered).toHaveLength(1);
    expect(recovered[0].reason).toBe('unknown');
    expect(recovered[0].endedAt).toBe(1_700_000_060_000);
    expect(recovered[0].trackSwitches).toBe(4);
  });
});
