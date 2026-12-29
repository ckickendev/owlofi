export type PlanKind = 'yearly' | 'lifetime';

/** What the store last told us about Pro. Times are in milliseconds. */
export interface ProStatus {
  active: boolean;
  kind: PlanKind;
  trial: boolean;
  willRenew: boolean;
  /** Null when it never ends. */
  expiresAt: number | null;
  /** When the store's server confirmed this, by its own clock. */
  confirmedAt: number;
  manageUrl: string | null;
}

export interface Customer {
  status: ProStatus | null;
  confirmedAt: number;
}

export interface Offer {
  id: string;
  kind: PlanKind;
  /** Exactly as the store writes it, with its currency. */
  price: string;
  /** 0 when this person gets no free trial. */
  trialDays: number;
}

export type PurchaseProblem =
  | 'cancelled'
  | 'pending'
  | 'already-owned'
  | 'offline'
  | 'not-allowed'
  | 'failed';

export type PurchaseResult =
  | { ok: true; customer: Customer }
  | { ok: false; problem: PurchaseProblem };

/** The only thing the rest of the app knows about a shop. */
export interface StoreClient {
  connect(onChange: (customer: Customer) => void): void;
  /** Asks the server, not a cache. Rejects when it cannot be reached. */
  getCustomer(options: { paymentPending: boolean }): Promise<Customer>;
  getOffers(): Promise<Offer[]>;
  buy(offerId: string): Promise<PurchaseResult>;
  restore(): Promise<PurchaseResult>;
}
