import { Platform } from 'react-native';
import Purchases, {
  type CustomerInfo,
  INTRO_ELIGIBILITY_STATUS,
  type PurchasesPackage,
  type PurchasesStoreProduct,
} from 'react-native-purchases';
import type {
  Customer,
  Offer,
  PurchaseProblem,
  PurchaseResult,
  StoreClient,
} from './types';

export const ENTITLEMENT_ID = 'pro';

const CODES = Purchases.PURCHASES_ERROR_CODE;

export function readCustomer(info: CustomerInfo): Customer {
  const parsed = Date.parse(info.requestDate);
  const confirmedAt = Number.isFinite(parsed) ? parsed : 0;
  const pro = info.entitlements.all[ENTITLEMENT_ID];
  if (!pro) {
    return { status: null, confirmedAt };
  }
  return {
    confirmedAt,
    status: {
      active: pro.isActive,
      kind: pro.expirationDateMillis === null ? 'lifetime' : 'yearly',
      trial: pro.periodType === 'TRIAL',
      willRenew: pro.willRenew,
      expiresAt: pro.expirationDateMillis,
      confirmedAt,
      manageUrl: info.managementURL,
    },
  };
}

/** Null when the trial has a length we could not put an exact date on. */
function countDays(unit: string, value: number): number | null {
  if (unit === 'DAY') {
    return value;
  }
  return unit === 'WEEK' ? value * 7 : null;
}

async function readTrialDays(
  product: PurchasesStoreProduct
): Promise<number | null> {
  // Google lists only the offers this person can still use.
  const option = product.defaultOption;
  if (option) {
    if (option.introPhase || option.installmentsInfo) {
      return null;
    }
    const free = option.freePhase;
    return free
      ? countDays(free.billingPeriod.unit, free.billingPeriod.value)
      : 0;
  }
  const intro = product.introPrice;
  if (!intro) {
    return 0;
  }
  if (Platform.OS === 'ios') {
    const found = await Purchases.checkTrialOrIntroductoryPriceEligibility([
      product.identifier,
    ]);
    if (
      found[product.identifier]?.status !==
      INTRO_ELIGIBILITY_STATUS.INTRO_ELIGIBILITY_STATUS_ELIGIBLE
    ) {
      return 0;
    }
  }
  return intro.price === 0
    ? countDays(intro.periodUnit, intro.periodNumberOfUnits * intro.cycles)
    : null;
}

/**
 * Leaves out anything whose cost and date we could not state truthfully, such
 * as a paid introductory price set up in the shop by mistake.
 */
export async function readOffer(pack: PurchasesPackage): Promise<Offer | null> {
  const { product } = pack;
  if (pack.packageType === Purchases.PACKAGE_TYPE.LIFETIME) {
    return {
      id: pack.identifier,
      kind: 'lifetime',
      price: product.priceString,
      trialDays: 0,
    };
  }
  const trialDays =
    product.subscriptionPeriod === 'P1Y' ? await readTrialDays(product) : null;
  if (trialDays === null) {
    console.warn(`[Owlofi] ${pack.identifier}: cannot describe its price`);
    return null;
  }
  return {
    id: pack.identifier,
    kind: 'yearly',
    price:
      product.defaultOption?.fullPricePhase?.price.formatted ??
      product.priceString,
    trialDays,
  };
}

export function readProblem(error: unknown): PurchaseProblem {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String(error.code)
      : null;
  switch (code) {
    case CODES.PURCHASE_CANCELLED_ERROR:
      return 'cancelled';
    case CODES.PAYMENT_PENDING_ERROR:
      return 'pending';
    case CODES.PRODUCT_ALREADY_PURCHASED_ERROR:
      return 'already-owned';
    case CODES.NETWORK_ERROR:
    case CODES.OFFLINE_CONNECTION_ERROR:
    case CODES.PRODUCT_REQUEST_TIMED_OUT_ERROR:
      return 'offline';
    case CODES.PURCHASE_NOT_ALLOWED_ERROR:
      return 'not-allowed';
    default:
      return 'failed';
  }
}

export function createRevenueCatStore(apiKey: string): StoreClient {
  const packages = new Map<string, PurchasesPackage>();

  const attempt = async (
    action: () => Promise<CustomerInfo>
  ): Promise<PurchaseResult> => {
    try {
      return { ok: true, customer: readCustomer(await action()) };
    } catch (error) {
      const problem = readProblem(error);
      if (problem === 'failed') {
        console.warn('[Owlofi] purchase failed', error);
      }
      return { ok: false, problem };
    }
  };

  return {
    connect: (onChange) => {
      Purchases.configure({
        apiKey,
        // An anonymous ID is enough. Nothing here is for ads or analytics.
        deviceIdentifierCollectionMode:
          Purchases.DEVICE_IDENTIFIER_COLLECTION_MODE.FUNCTIONAL,
        adTrackingEnabled: false,
        diagnosticsEnabled: false,
        // Store messages could cover the screen at night.
        shouldShowInAppMessagesAutomatically: false,
      });
      Purchases.addCustomerInfoUpdateListener((info) =>
        onChange(readCustomer(info))
      );
    },
    getCustomer: async ({ paymentPending }) => {
      if (paymentPending) {
        await Purchases.syncPurchases();
      }
      await Purchases.invalidateCustomerInfoCache();
      return readCustomer(await Purchases.getCustomerInfo());
    },
    getOffers: async () => {
      const { current } = await Purchases.getOfferings();
      const offers: Offer[] = [];
      for (const pack of [current?.annual, current?.lifetime]) {
        const offer = pack ? await readOffer(pack) : null;
        if (pack && offer) {
          packages.set(offer.id, pack);
          offers.push(offer);
        }
      }
      return offers;
    },
    buy: (offerId) =>
      attempt(async () => {
        const pack = packages.get(offerId);
        if (!pack) {
          throw new Error(`Unknown offer ${offerId}`);
        }
        return (await Purchases.purchasePackage(pack)).customerInfo;
      }),
    restore: () => attempt(() => Purchases.restorePurchases()),
  };
}
