import Storage from 'expo-sqlite/kv-store';
import { addDays } from './planText';
import type {
  Customer,
  Offer,
  ProStatus,
  PurchaseProblem,
  StoreClient,
} from './types';

/**
 * A pretend shop for development without a RevenueCat key. It takes no money
 * and proves nothing about the real store. Release builds never load it.
 */
const DEMO_KEY = 'owlofi.demo_store';

const OFFERS: Offer[] = [
  { id: 'demo-yearly', kind: 'yearly', price: '$29.99', trialDays: 7 },
  { id: 'demo-lifetime', kind: 'lifetime', price: '$49.99', trialDays: 0 },
];

export type DemoAnswer = 'success' | PurchaseProblem;

interface DemoState {
  answer: DemoAnswer;
  offline: boolean;
  owned: ProStatus | null;
  waiting: ProStatus | null;
}

let state: DemoState = {
  answer: 'success',
  offline: false,
  owned: null,
  waiting: null,
};
let notify: (customer: Customer) => void = () => undefined;
let loaded: Promise<void> | null = null;

function load(): Promise<void> {
  loaded ??= Storage.getItem(DEMO_KEY)
    .then((raw) => {
      if (raw) {
        state = { ...state, ...(JSON.parse(raw) as Partial<DemoState>) };
      }
    })
    .catch(() => undefined);
  return loaded;
}

function readCustomer(): Customer {
  const confirmedAt = Date.now();
  const { owned } = state;
  if (!owned) {
    return { status: null, confirmedAt };
  }
  const active = owned.expiresAt === null || owned.expiresAt > confirmedAt;
  return { status: { ...owned, active, confirmedAt }, confirmedAt };
}

export function getDemoState(): Readonly<DemoState> {
  return state;
}

export async function changeDemo(change: Partial<DemoState>): Promise<void> {
  await load();
  state = { ...state, ...change };
  await Storage.setItem(DEMO_KEY, JSON.stringify(state));
  if (!state.offline) {
    notify(readCustomer());
  }
}

function createStatus(offer: Offer, now: number): ProStatus {
  const lifetime = offer.kind === 'lifetime';
  return {
    active: true,
    kind: offer.kind,
    trial: !lifetime,
    willRenew: !lifetime,
    expiresAt: lifetime ? null : addDays(now, offer.trialDays),
    confirmedAt: now,
    manageUrl: null,
  };
}

const ensureOnline = () => {
  if (state.offline) {
    throw new Error('Demo store is offline');
  }
};

export const demoStore: StoreClient = {
  connect: (onChange) => {
    notify = onChange;
  },
  getCustomer: async () => {
    await load();
    ensureOnline();
    return readCustomer();
  },
  getOffers: async () => {
    await load();
    ensureOnline();
    return OFFERS;
  },
  buy: async (offerId) => {
    await load();
    const offer = OFFERS.find((o) => o.id === offerId);
    if (!offer || state.offline) {
      return { ok: false, problem: state.offline ? 'offline' : 'failed' };
    }
    const status = createStatus(offer, Date.now());
    if (state.answer !== 'success') {
      if (state.answer === 'pending') {
        await changeDemo({ waiting: status });
      }
      return { ok: false, problem: state.answer };
    }
    await changeDemo({ owned: status, waiting: null });
    return { ok: true, customer: readCustomer() };
  },
  restore: async () => {
    await load();
    return state.offline
      ? { ok: false, problem: 'offline' }
      : { ok: true, customer: readCustomer() };
  },
};
