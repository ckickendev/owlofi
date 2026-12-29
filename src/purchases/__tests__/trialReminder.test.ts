import type { ProStatus } from '../types';
import { planReminder, reminderTimeFor, syncReminder } from '../trialReminder';

const mockNative = {
  canNotify: jest.fn(() => true),
  schedule: jest.fn(() => true),
  cancel: jest.fn(),
};
jest.mock('expo', () => ({
  requireOptionalNativeModule: () => ({
    canNotify: () => mockNative.canNotify(),
    schedule: (...args: []) => mockNative.schedule(...args),
    cancel: () => mockNative.cancel(),
  }),
}));

const NOW = new Date(2027, 0, 1, 23, 30).getTime();
const ENDS = new Date(2027, 0, 8, 23, 30).getTime();
const trial: ProStatus = {
  active: true,
  kind: 'yearly',
  trial: true,
  willRenew: true,
  expiresAt: ENDS,
  confirmedAt: NOW,
  manageUrl: null,
};

describe('trial reminder', () => {
  beforeEach(() => jest.clearAllMocks());

  it.each([
    ['midday', [2027, 0, 8, 13, 5], [2027, 0, 6, 13, 5]],
    ['late evening', [2027, 0, 8, 23, 30], [2027, 0, 6, 20, 0]],
    ['the small hours', [2027, 0, 8, 2, 0], [2027, 0, 5, 20, 0]],
  ])('never rings at night: %s', (_name, end, expected) => {
    const time = (p: number[]) =>
      new Date(p[0], p[1], p[2], p[3], p[4]).getTime();
    expect(reminderTimeFor(time(end))).toBe(time(expected));
  });

  it('is set with the date of the charge', () => {
    syncReminder(trial, NOW);
    expect(mockNative.schedule).toHaveBeenCalledWith(
      new Date(2027, 0, 6, 20, 0).getTime(),
      expect.any(String),
      expect.stringContaining('January 8, 2027'),
      'owlofi://pro'
    );
  });

  it.each([
    ['cancelled', { willRenew: false }],
    ['paid plan', { trial: false }],
    ['ended', { active: false }],
  ])('is removed when the trial is over or %s', (_name, change) => {
    syncReminder({ ...trial, ...change }, NOW);
    expect(mockNative.cancel).toHaveBeenCalledTimes(1);
    expect(mockNative.schedule).not.toHaveBeenCalled();
  });

  it('is left alone while it may be about to ring', () => {
    const late = new Date(2027, 0, 7, 12).getTime();
    expect(planReminder(trial, late)).toBeNull();
    syncReminder(trial, late);
    expect(mockNative.cancel).not.toHaveBeenCalled();
    expect(mockNative.schedule).not.toHaveBeenCalled();
  });
});
