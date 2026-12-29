import Storage from 'expo-sqlite/kv-store';
import type { ProStatus } from './types';

export const PURCHASES_KEY = 'owlofi.purchases.v1';

export interface SavedPurchases {
  status: ProStatus | null;
  confirmedAt: number;
  /** A payment was started and is waiting for someone to approve it. */
  pending: boolean;
}

export const NOTHING_SAVED: SavedPurchases = {
  status: null,
  confirmedAt: 0,
  pending: false,
};

const isTime = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value);

function asRecord(value: unknown): Record<string, unknown> {
  return typeof value === 'object' && value !== null
    ? (value as Record<string, unknown>)
    : {};
}

function readStatus(value: unknown): ProStatus | null {
  const raw = asRecord(value);
  const { kind, expiresAt, confirmedAt, manageUrl } = raw;
  if (
    (kind !== 'yearly' && kind !== 'lifetime') ||
    !(expiresAt === null || isTime(expiresAt)) ||
    !isTime(confirmedAt)
  ) {
    return null;
  }
  return {
    active: raw.active === true,
    kind,
    trial: raw.trial === true,
    willRenew: raw.willRenew === true,
    expiresAt,
    confirmedAt,
    manageUrl: typeof manageUrl === 'string' ? manageUrl : null,
  };
}

export async function loadPurchases(): Promise<SavedPurchases> {
  try {
    const raw = asRecord(
      JSON.parse((await Storage.getItem(PURCHASES_KEY)) ?? 'null')
    );
    return {
      status: readStatus(raw.status),
      confirmedAt: isTime(raw.confirmedAt) ? raw.confirmedAt : 0,
      pending: raw.pending === true,
    };
  } catch {
    return NOTHING_SAVED;
  }
}

export async function savePurchases(saved: SavedPurchases): Promise<void> {
  try {
    await Storage.setItem(PURCHASES_KEY, JSON.stringify(saved));
  } catch {
    // The store is asked again next time
  }
}
