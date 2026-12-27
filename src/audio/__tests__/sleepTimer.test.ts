import {
  SLEEP_TIMER_FADE_SEC,
  computeSleepTimerSchedule,
  createSleepTimerEndAt,
  getSleepTimerRemainingSec,
  isSleepTimerExpired,
} from '../sleepTimer';

describe('sleepTimer', () => {
  const baseMs = 1_700_000_000_000;

  it('returns null endAt when timer is Off (0 hours)', () => {
    expect(createSleepTimerEndAt(baseMs, 0)).toBeNull();
    expect(getSleepTimerRemainingSec(null, baseMs)).toBeNull();
    expect(isSleepTimerExpired(null, baseMs)).toBe(false);
  });

  it('calculates endAt accurately for 1h, 2h, 4h, 8h', () => {
    const endAt1h = createSleepTimerEndAt(baseMs, 1);
    expect(endAt1h).toBe(baseMs + 3_600_000);
    expect(getSleepTimerRemainingSec(endAt1h, baseMs + 600_000)).toBe(3000);
    expect(isSleepTimerExpired(endAt1h, baseMs + 3_600_000)).toBe(true);
  });

  it('schedules 60s fade before endAt on AudioContext clock', () => {
    const endAt = createSleepTimerEndAt(baseMs, 1)!;
    // After a 10-minute interruption, 50 minutes (3000s) remain
    const nowAfterInterruption = baseMs + 10 * 60 * 1000;
    const sched = computeSleepTimerSchedule(endAt, nowAfterInterruption, 120);

    expect(sched.expired).toBe(false);
    expect(sched.remainingSec).toBe(3000);
    expect(sched.stopTime).toBe(3120);
    expect(sched.fadeStartTime).toBe(3120 - SLEEP_TIMER_FADE_SEC);
  });

  it('clamps fadeStartTime to contextCurrentTime when less than 60s remain', () => {
    const endAt = baseMs + 25_000;
    const sched = computeSleepTimerSchedule(endAt, baseMs, 50);

    expect(sched.expired).toBe(false);
    expect(sched.fadeStartTime).toBe(50);
    expect(sched.stopTime).toBe(75);
  });

  it('marks schedule expired when nowMs is at or past endAt', () => {
    const endAt = baseMs + 10_000;
    const sched = computeSleepTimerSchedule(endAt, baseMs + 15_000, 100);

    expect(sched.expired).toBe(true);
    expect(sched.remainingSec).toBe(0);
  });
});
