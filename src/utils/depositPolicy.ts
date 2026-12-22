import { env } from '../config/env';

/**
 * The deposit policy: a reservation requires a deposit when the party is large
 * (>= DEPOSIT_MIN_PARTY_SIZE) or the table belongs to a VIP dining zone.
 */
export function depositRequiredFor(partySize: number, zoneIsVip: boolean): boolean {
  return partySize >= env.DEPOSIT_MIN_PARTY_SIZE || zoneIsVip;
}

export function depositAmountFor(partySize: number): number {
  return partySize * env.DEPOSIT_PER_GUEST;
}