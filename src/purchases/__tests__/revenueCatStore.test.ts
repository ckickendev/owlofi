import Purchases, {
  type CustomerInfo,
  type PurchasesPackage,
} from 'react-native-purchases';
import {
  createRevenueCatStore,
  readCustomer,
  readOffer,
  readProblem,
} from '../revenueCatStore';

jest.mock('react-native-purchases', () => {
  const real = jest.requireActual(
    '@revenuecat/purchases-typescript-internal'
  );
  return {
    __esModule: true,
    ...real,
    default: {
      PURCHASES_ERROR_CODE: real.PURCHASES_ERROR_CODE,
      PACKAGE_TYPE: real.PACKAGE_TYPE,
      DEVICE_IDENTIFIER_COLLECTION_MODE: real.DEVICE_IDENTIFIER_COLLECTION_MODE,
      configure: jest.fn(),
      addCustomerInfoUpdateListener: jest.fn(),
      getOfferings: jest.fn(),
      purchasePackage: jest.fn(),
    },
  };
});

const END = Date.parse('2027-02-01T00:00:00Z');

function info(pro: object | null): CustomerInfo {
  return {
    requestDate: '2027-01-25T00:00:00Z',
    managementURL: 'https://example.com/manage',
    entitlements: { all: pro ? { pro } : {} },
  } as unknown as CustomerInfo;
}

function pack(product: object, packageType = 'ANNUAL'): PurchasesPackage {
  return {
    identifier: 'p',
    packageType,
    product: {
      identifier: 'pro_yearly',
      priceString: '€0.00',
      subscriptionPeriod: 'P1Y',
      introPrice: null,
      defaultOption: null,
      ...product,
    },
  } as unknown as PurchasesPackage;
}
const option = (change: object) => ({
  defaultOption: {
    introPhase: null,
    freePhase: null,
    installmentsInfo: null,
    fullPricePhase: { price: { formatted: '€32.99' } },
    ...change,
  },
});

describe('RevenueCat adapter', () => {
  it('reads a trial', () => {
    expect(
      readCustomer(
        info({
          isActive: true,
          periodType: 'TRIAL',
          willRenew: true,
          expirationDateMillis: END,
        })
      ).status
    ).toEqual({
      active: true,
      kind: 'yearly',
      trial: true,
      willRenew: true,
      expiresAt: END,
      confirmedAt: Date.parse('2027-01-25T00:00:00Z'),
      manageUrl: 'https://example.com/manage',
    });
    expect(readCustomer(info(null)).status).toBeNull();
  });

  it('takes the full price and the trial length from the store', async () => {
    const week = { billingPeriod: { unit: 'WEEK', value: 1 } };
    expect(await readOffer(pack(option({ freePhase: week })))).toEqual({
      id: 'p',
      kind: 'yearly',
      price: '€32.99',
      trialDays: 7,
    });
    expect((await readOffer(pack(option({}))))?.trialDays).toBe(0);
  });

  it('leaves out an offer it could not describe truthfully', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    expect(await readOffer(pack(option({ introPhase: {} })))).toBeNull();
    expect(
      await readOffer(pack({ ...option({}), subscriptionPeriod: 'P1M' }))
    ).toBeNull();
    warn.mockRestore();
  });

  it.each([
    ['1', 'cancelled'],
    ['20', 'pending'],
    ['6', 'already-owned'],
    ['10', 'offline'],
    ['35', 'offline'],
    ['3', 'not-allowed'],
    ['42', 'failed'],
  ])('error %s means %s', (code, problem) => {
    expect(readProblem({ code })).toBe(problem);
  });

  it('buys the package behind the chosen offer', async () => {
    const lifetime = pack({ priceString: '$49.99' }, 'LIFETIME');
    jest.mocked(Purchases.getOfferings).mockResolvedValue({
      all: {},
      current: { annual: null, lifetime },
    } as never);
    jest.mocked(Purchases.purchasePackage).mockResolvedValue({
      customerInfo: info({ isActive: true, expirationDateMillis: null }),
    } as never);
    const store = createRevenueCatStore('test_x');
    store.connect(() => undefined);
    expect(await store.getOffers()).toMatchObject([{ price: '$49.99' }]);
    expect(await store.buy('p')).toMatchObject({
      ok: true,
      customer: { status: { kind: 'lifetime', active: true } },
    });
    expect(Purchases.purchasePackage).toHaveBeenCalledWith(lifetime);
  });
});
