import { AppState, Platform } from 'react-native';
import { create } from 'zustand';
import type { SceneId } from '../audio/types';
import { hasPro, isProScene } from './access';
import {
  type SavedPurchases,
  loadPurchases,
  savePurchases,
} from './savedPurchases';
import { type StoreChoice, chooseStore } from './storeKey';
import { canRemind, syncReminder } from './trialReminder';
import type { Customer, Offer, PurchaseProblem, StoreClient } from './types';

export type PurchaseMessage =
  | Exclude<PurchaseProblem, 'cancelled' | 'pending'>
  | 'bought'
  | 'restored'
  | 'nothing-to-restore'
  | 'not-open-yet';

/** Coming back to the app asks the store again, but not every few seconds. */
const REFRESH_GAP_MS = 60_000;

// Written out in full: Expo replaces these names while bundling.
const API_KEY =
  Platform.OS === 'ios'
    ? process.env.EXPO_PUBLIC_REVENUECAT_IOS_KEY
    : process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_KEY;

const choice = chooseStore({
  key: API_KEY,
  platform: Platform.OS,
  dev: __DEV__,
});

/** Loaded only when needed, so a phone that never buys never runs the SDK. */
function openShop(which: StoreChoice): StoreClient | null {
  if (which.kind === 'revenuecat') {
    const { createRevenueCatStore } =
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      require('./revenueCatStore') as typeof import('./revenueCatStore');
    return createRevenueCatStore(which.apiKey);
  }
  if (__DEV__ && which.kind === 'demo') {
    const { demoStore } =
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      require('./demoStore') as typeof import('./demoStore');
    return demoStore;
  }
  return null;
}

export interface PurchaseState extends SavedPurchases {
  /** Off means nothing is sold and every window is open. */
  shop: StoreChoice['kind'];
  offers: Offer[];
  offersState: 'idle' | 'loading' | 'ready' | 'failed';
  busy: 'buying' | 'restoring' | null;
  message: PurchaseMessage | null;
  remindersOn: boolean;
  /** Reads what is saved. Contacts the store only for people who have bought. */
  initialize: () => Promise<void>;
  /** For the Pro screen: connects and asks for prices. */
  openPro: () => Promise<void>;
  buy: (offerId: string) => Promise<void>;
  restore: () => Promise<void>;
  refresh: () => Promise<void>;
  checkReminders: () => void;
}

export function createPurchaseStore(
  shopKind: StoreChoice['kind'],
  createClient: () => StoreClient | null,
  now: () => number = Date.now
) {
  let client: StoreClient | null = null;
  let lastRefresh = 0;

  return create<PurchaseState>((set, get) => {
    const apply = (customer: Customer, sure = false) => {
      // The SDK can hand over an old copy; it must not undo newer news.
      if (!sure && customer.confirmedAt < get().confirmedAt) {
        return;
      }
      const pending = get().pending && !hasPro(customer.status, now());
      const saved = { ...customer, pending };
      set(saved);
      void savePurchases(saved);
      syncReminder(customer.status, now());
    };

    const setPending = (pending: boolean) => {
      set({ pending });
      const { status, confirmedAt } = get();
      void savePurchases({ status, confirmedAt, pending });
    };

    const connect = (): StoreClient | null => {
      if (client) {
        return client;
      }
      try {
        const created = createClient();
        created?.connect((customer) => apply(customer));
        client = created;
      } catch (error) {
        // A shop that will not open must never take the music with it.
        console.warn('[Owlofi] store unavailable', error);
      }
      return client;
    };

    return {
      shop: shopKind,
      status: null,
      confirmedAt: 0,
      pending: false,
      offers: [],
      offersState: 'idle',
      busy: null,
      message: null,
      remindersOn: false,

      initialize: async () => {
        if (shopKind === 'off') {
          return;
        }
        set(await loadPurchases());
        get().checkReminders();
        if (get().status || get().pending) {
          connect();
          void get().refresh();
        }
      },

      openPro: async () => {
        set({ message: null });
        get().checkReminders();
        const shop = connect();
        if (!shop) {
          set({ offersState: 'failed' });
          return;
        }
        void get().refresh();
        if (get().offersState === 'loading') {
          return;
        }
        // Prices already on screen stay there while they are checked again.
        const known = get().offers.length > 0;
        set({ offersState: known ? 'ready' : 'loading' });
        try {
          const offers = await shop.getOffers();
          set({ offers, offersState: offers.length > 0 ? 'ready' : 'failed' });
        } catch {
          set({ offersState: known ? 'ready' : 'failed' });
        }
      },

      buy: async (offerId) => {
        if (!client || get().busy || get().pending) {
          return;
        }
        set({ busy: 'buying', message: null });
        try {
          const result = await client.buy(offerId);
          if (result.ok) {
            apply(result.customer, true);
            set({
              message: hasPro(get().status, now()) ? 'bought' : 'not-open-yet',
            });
          } else if (result.problem === 'pending') {
            setPending(true);
          } else if (result.problem !== 'cancelled') {
            set({ message: result.problem });
          }
        } catch {
          set({ message: 'failed' });
        } finally {
          set({ busy: null });
        }
      },

      restore: async () => {
        const shop = connect();
        if (!shop || get().busy) {
          return;
        }
        set({ busy: 'restoring', message: null });
        try {
          const result = await shop.restore();
          if (result.ok) {
            apply(result.customer, true);
            if (hasPro(get().status, now())) {
              set({ message: 'restored' });
            } else {
              // Nothing paid for is known, so buying is possible again.
              setPending(false);
              set({ message: 'nothing-to-restore' });
            }
          } else if (result.problem !== 'cancelled') {
            set({
              message: result.problem === 'pending' ? null : result.problem,
            });
          }
        } catch {
          set({ message: 'failed' });
        } finally {
          set({ busy: null });
        }
      },

      refresh: async () => {
        get().checkReminders();
        if (!client || now() - lastRefresh < REFRESH_GAP_MS) {
          return;
        }
        lastRefresh = now();
        try {
          apply(await client.getCustomer({ paymentPending: get().pending }));
        } catch {
          // No connection: what is saved still counts, and the next look at
          // the app may ask again at once.
          lastRefresh = 0;
        }
      },

      checkReminders: () => set({ remindersOn: canRemind() }),
    };
  });
}

export const usePurchaseStore = createPurchaseStore(choice.kind, () =>
  openShop(choice)
);

AppState.addEventListener('change', (next) => {
  if (next === 'active') {
    void usePurchaseStore.getState().refresh();
  }
});

/** Whether a window plays in full. Ask only when starting something new. */
export function canPlayFully(
  sceneId: SceneId,
  { shop, status }: Pick<PurchaseState, 'shop' | 'status'>,
  now: number = Date.now()
): boolean {
  return shop === 'off' || !isProScene(sceneId) || hasPro(status, now);
}
