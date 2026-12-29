export type StoreChoice =
  | { kind: 'revenuecat'; apiKey: string }
  /** Development only: a pretend shop, so the screens work without a key. */
  | { kind: 'demo' }
  /** Nothing is sold and every window is open, as in the free beta. */
  | { kind: 'off' };

const REAL_KEY = { android: /^goog_\w+$/, ios: /^appl_\w+$/ } as const;
const TEST_KEY = /^test_\w+$/;

/**
 * The RevenueCat SDK crashes a release build that holds a Test Store key. The
 * build already refuses one (app.config.js); this is the second lock.
 */
export function chooseStore(options: {
  key: string | undefined;
  platform: string;
  dev: boolean;
}): StoreChoice {
  const key = options.key?.trim() ?? '';
  const real =
    options.platform === 'android' || options.platform === 'ios'
      ? REAL_KEY[options.platform]
      : null;
  if (real?.test(key) || (options.dev && TEST_KEY.test(key))) {
    return { kind: 'revenuecat', apiKey: key };
  }
  return { kind: options.dev ? 'demo' : 'off' };
}
