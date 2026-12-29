import { canPlayFully, createPurchaseStore } from '../purchaseStore';
import { PURCHASES_KEY } from '../savedPurchases';
import type { Customer, ProStatus, StoreClient } from '../types';

const mockSaved = new Map<string, string>();
jest.mock('expo-sqlite/kv-store', () => ({
  __esModule: true,
  default: {
    getItem: jest.fn(async (key: string) => mockSaved.get(key) ?? null),
    setItem: jest.fn(async (key: string, value: string) => {
      mockSaved.set(key, value);
    }),
  },
}));

const DAY = 24 * 60 * 60 * 1000;
let now = 0;

const plan = (change: Partial<ProStatus> = {}): ProStatus => ({
  active: true,
  kind: 'yearly',
  trial: false,
  willRenew: true,
  expiresAt: now + 30 * DAY,
  confirmedAt: now,
  manageUrl: null,
  ...change,
});
const customer = (status: ProStatus | null, confirmedAt = now): Customer => ({
  status,
  confirmedAt,
});

function setup() {
  let push!: (c: Customer) => void;
  const client = {
    connect: jest.fn((onChange: (c: Customer) => void) => {
      push = onChange;
    }),
    getCustomer: jest.fn(async () => customer(null)),
    getOffers: jest.fn(async () => [
      { id: 'y', kind: 'yearly' as const, price: '$1', trialDays: 7 },
    ]),
    buy: jest.fn<ReturnType<StoreClient['buy']>, [string]>(),
    restore: jest.fn<ReturnType<StoreClient['restore']>, []>(),
  };
  const store = createPurchaseStore(
    'revenuecat',
    () => client,
    () => now
  );
  return { client, store, push: (c: Customer) => push(c) };
}
const flush = async () => {
  for (let i = 0; i < 20; i += 1) {
    await Promise.resolve();
  }
};
const saved = () => JSON.parse(mockSaved.get(PURCHASES_KEY) ?? 'null');

describe('purchases', () => {
  beforeEach(() => {
    mockSaved.clear();
    now = new Date(2027, 0, 10).getTime();
  });

  it('does not contact the store for someone who never bought', async () => {
    const { client, store } = setup();
    await store.getState().initialize();
    expect(client.connect).not.toHaveBeenCalled();
    expect(canPlayFully('campfire', store.getState(), now)).toBe(false);
    expect(canPlayFully('rain-window', store.getState(), now)).toBe(true);
  });

  it('opens every window after buying, and remembers it', async () => {
    const { client, store } = setup();
    await store.getState().openPro();
    client.buy.mockResolvedValue({ ok: true, customer: customer(plan()) });
    await store.getState().buy('y');
    expect(store.getState().message).toBe('bought');
    expect(canPlayFully('campfire', store.getState(), now)).toBe(true);
    expect(saved().status.active).toBe(true);
  });

  it('says nothing after Cancel', async () => {
    const { client, store } = setup();
    await store.getState().openPro();
    client.buy.mockResolvedValue({ ok: false, problem: 'cancelled' });
    await store.getState().buy('y');
    expect(store.getState()).toMatchObject({
      message: null,
      busy: null,
      status: null,
    });
  });

  it('never buys twice at once', async () => {
    const { client, store } = setup();
    await store.getState().openPro();
    client.buy.mockReturnValue(new Promise(() => undefined));
    void store.getState().buy('y');
    void store.getState().buy('y');
    expect(client.buy).toHaveBeenCalledTimes(1);
  });

  it('waits for an approval, even through a restart, then opens', async () => {
    const first = setup();
    await first.store.getState().openPro();
    first.client.buy.mockResolvedValue({ ok: false, problem: 'pending' });
    await first.store.getState().buy('y');
    expect(first.store.getState().pending).toBe(true);
    expect(canPlayFully('campfire', first.store.getState(), now)).toBe(false);

    const second = setup();
    await second.store.getState().initialize();
    await flush();
    expect(second.client.getCustomer).toHaveBeenCalledWith({
      paymentPending: true,
    });
    expect(second.store.getState().pending).toBe(true);
    second.push(customer(plan()));
    expect(second.store.getState().pending).toBe(false);
    expect(canPlayFully('campfire', second.store.getState(), now)).toBe(true);
  });

  it('restores, or says there is nothing', async () => {
    const { client, store } = setup();
    client.restore.mockResolvedValue({ ok: true, customer: customer(null) });
    await store.getState().restore();
    expect(store.getState().message).toBe('nothing-to-restore');
    client.restore.mockResolvedValue({ ok: true, customer: customer(plan()) });
    await store.getState().restore();
    expect(store.getState().message).toBe('restored');
    expect(canPlayFully('campfire', store.getState(), now)).toBe(true);
  });

  it('keeps Pro without a connection, then locks when the end is confirmed', async () => {
    const before = setup();
    before.client.restore.mockResolvedValue({
      ok: true,
      customer: customer(plan()),
    });
    await before.store.getState().restore();

    now += 31 * DAY;
    const offline = setup();
    offline.client.getCustomer.mockRejectedValue(new Error('no network'));
    await offline.store.getState().initialize();
    await flush();
    expect(canPlayFully('campfire', offline.store.getState(), now)).toBe(true);

    offline.push(customer(plan({ active: false, expiresAt: now - DAY })));
    expect(canPlayFully('campfire', offline.store.getState(), now)).toBe(false);
  });

  it('ignores an old copy that arrives after newer news', async () => {
    const { client, store, push } = setup();
    client.restore.mockResolvedValue({ ok: true, customer: customer(plan()) });
    await store.getState().restore();
    push(customer(null, now - DAY));
    expect(store.getState().status?.active).toBe(true);
  });

  it('explains missing prices and can try again', async () => {
    const { client, store } = setup();
    client.getOffers.mockRejectedValueOnce(new Error('no network'));
    await store.getState().openPro();
    expect(store.getState().offersState).toBe('failed');
    await store.getState().openPro();
    expect(store.getState().offersState).toBe('ready');
  });

  it('survives a shop that cannot start', async () => {
    const store = createPurchaseStore('revenuecat', () => {
      throw new Error('no billing');
    });
    await store.getState().openPro();
    expect(store.getState().offersState).toBe('failed');
  });

  it('survives damaged saved data', async () => {
    mockSaved.set(PURCHASES_KEY, '{"status":{"kind":"gold"},"confirmedAt":"x"}');
    const { store } = setup();
    await store.getState().initialize();
    expect(store.getState()).toMatchObject({ status: null, confirmedAt: 0 });
  });
});
