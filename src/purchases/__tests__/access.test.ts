import { OFFLINE_GRACE_MS, hasPro, isProScene } from '../access';
import { describeBuyButton, describeCharge, describePlan } from '../planText';
import { chooseStore } from '../storeKey';
import type { ProStatus } from '../types';

const DAY = 24 * 60 * 60 * 1000;
const NOW = new Date(2027, 0, 10, 23, 30).getTime();

const status = (change: Partial<ProStatus> = {}): ProStatus => ({
  active: true,
  kind: 'yearly',
  trial: false,
  willRenew: true,
  expiresAt: NOW + 100 * DAY,
  confirmedAt: NOW - DAY,
  manageUrl: null,
  ...change,
});

describe('who has Pro', () => {
  it.each([
    ['nobody told us anything', null, false],
    ['a running plan', status(), true],
    ['a lifetime purchase', status({ expiresAt: null }), true],
    ['a refund', status({ active: false }), false],
    ['a cancelled plan before its end', status({ willRenew: false }), true],
    [
      'a cancelled plan after its end',
      status({ willRenew: false, expiresAt: NOW - 1 }),
      false,
    ],
    [
      'a renewal nobody could confirm offline',
      status({ expiresAt: NOW - DAY, confirmedAt: NOW - 30 * DAY }),
      true,
    ],
    [
      'the same after too many days',
      status({
        expiresAt: NOW - OFFLINE_GRACE_MS,
        confirmedAt: NOW - 30 * DAY,
      }),
      false,
    ],
    [
      'a retried payment the store keeps open',
      status({ expiresAt: NOW - 2 * DAY, confirmedAt: NOW }),
      true,
    ],
    [
      'an end the store has confirmed',
      status({ active: false, expiresAt: NOW - 2 * DAY, confirmedAt: NOW }),
      false,
    ],
  ])('%s', (_name, value, expected) => {
    expect(hasPro(value, NOW)).toBe(expected);
  });

  it('keeps Rain on the Window free', () => {
    expect(isProScene('rain-window')).toBe(false);
    expect(isProScene('campfire')).toBe(true);
  });
});

describe('what is charged and when', () => {
  const yearly = {
    id: 'y',
    kind: 'yearly',
    price: '729.000 ₫',
    trialDays: 7,
  } as const;

  it('names the date and the store price for a trial', () => {
    const text = describeCharge(yearly, NOW);
    expect(text).toContain('You pay nothing today');
    expect(text).toContain('On January 17, 2027 you are charged 729.000 ₫');
    expect(describeBuyButton(yearly)).toBe('Start 7 days free');
  });

  it('never promises a trial to someone who gets none', () => {
    const offer = { ...yearly, trialDays: 0 };
    expect(describeCharge(offer, NOW)).toContain('charged 729.000 ₫ today');
    expect(describeBuyButton(offer)).not.toMatch(/free/i);
  });

  it('says lifetime is paid once', () => {
    const offer = { id: 'l', kind: 'lifetime', price: '$49', trialDays: 0 };
    expect(describeCharge({ ...offer, kind: 'lifetime' }, NOW)).toContain(
      'once. It never renews'
    );
  });

  it('tells a cancelled trial that nothing will be charged', () => {
    const plan = status({ trial: true, willRenew: false });
    expect(describePlan(plan, NOW)).toContain('will not be charged');
  });
});

describe('which shop a build may open', () => {
  const pick = (key: string | undefined, dev: boolean, platform = 'android') =>
    chooseStore({ key, dev, platform }).kind;

  it('never opens the Test Store or the demo in a release build', () => {
    expect(pick('test_abc', false)).toBe('off');
    expect(pick('', false)).toBe('off');
    expect(pick(undefined, false)).toBe('off');
  });

  it('opens the right one otherwise', () => {
    expect(pick('goog_abc', false)).toBe('revenuecat');
    expect(pick('test_abc', true)).toBe('revenuecat');
    expect(pick(undefined, true)).toBe('demo');
    expect(pick('goog_abc', false, 'ios')).toBe('off');
    expect(pick('sk_abc', false)).toBe('off');
  });
});
