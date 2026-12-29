import { formatDate } from '../formatDate';
import { strings } from '../strings';
import { hasPro } from './access';
import type { Offer, ProStatus } from './types';

const text = strings.pro;

export function addDays(now: number, days: number): number {
  const d = new Date(now);
  d.setDate(d.getDate() + days);
  return d.getTime();
}

/** When money is taken and how much. Always shown right above the button. */
export function describeCharge(offer: Offer, now: number): string {
  if (offer.kind === 'lifetime') {
    return text.charge.once(offer.price);
  }
  return offer.trialDays > 0
    ? text.charge.trial(offer.price, formatDate(addDays(now, offer.trialDays)))
    : text.charge.yearly(offer.price);
}

export function describeBuyButton(offer: Offer): string {
  if (offer.kind === 'lifetime') {
    return text.buy.once(offer.price);
  }
  return offer.trialDays > 0
    ? text.buy.trial(offer.trialDays)
    : text.buy.yearly(offer.price);
}

/** One line for someone who has, or had, Pro. */
export function describePlan(status: ProStatus, now: number): string {
  if (!hasPro(status, now)) {
    return text.plan.ended;
  }
  if (status.expiresAt === null) {
    return text.plan.lifetime;
  }
  if (now >= status.expiresAt) {
    return text.plan.unconfirmed;
  }
  const date = formatDate(status.expiresAt);
  if (status.trial) {
    return status.willRenew
      ? text.plan.trial(date)
      : text.plan.trialCancelled(date);
  }
  return status.willRenew ? text.plan.renews(date) : text.plan.cancelled(date);
}
