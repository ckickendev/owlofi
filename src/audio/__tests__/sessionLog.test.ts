import {
  HEARTBEAT_INTERVAL_MS,
  type KeyValueStorage,
  SessionLogger,
} from '../sessionLog';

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
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('records start, 60s heartbeats with switch counts, and clean end', async () => {
    let clock = 1_700_000_000_000;
    let switches = 0;
    const storage = createMemoryStorage();
    const logger = new SessionLogger({ storage, now: () => clock });

    await logger.startSession('rain-window', 'chill', () => switches);

    clock += HEARTBEAT_INTERVAL_MS;
    switches = 2;
    jest.advanceTimersByTime(HEARTBEAT_INTERVAL_MS);
    await Promise.resolve();
    await Promise.resolve();

    let logs = await logger.getSessions();
    expect(logs).toHaveLength(1);
    expect(logs[0].endedAt).toBeNull();
    expect(logs[0].lastHeartbeatAt).toBe(1_700_000_060_000);
    expect(logs[0].trackSwitches).toBe(2);

    clock += 30_000;
    switches = 3;
    await logger.endSession('user', switches);

    logs = await logger.getSessions();
    expect(logs[0].endedAt).toBe(1_700_000_090_000);
    expect(logs[0].reason).toBe('user');
    expect(logs[0].trackSwitches).toBe(3);
  });

  it('recovers an unclosed session on next launch with reason unknown and last heartbeat time', async () => {
    let clock = 1_700_000_000_000;
    const storage = createMemoryStorage();
    const firstRun = new SessionLogger({ storage, now: () => clock });

    await firstRun.startSession('rain-window', 'sleep', () => 4);

    clock += HEARTBEAT_INTERVAL_MS;
    await firstRun.recordHeartbeat();
    // Simulate process killed by OS without calling endSession()
    firstRun.stopHeartbeat();

    // Next app launch
    clock += 3_600_000;
    const nextRun = new SessionLogger({ storage, now: () => clock });
    const recovered = await nextRun.recoverIncompleteSessions();

    expect(recovered).toHaveLength(1);
    expect(recovered[0].reason).toBe('unknown');
    expect(recovered[0].endedAt).toBe(1_700_000_060_000);
    expect(recovered[0].trackSwitches).toBe(4);
  });
});
