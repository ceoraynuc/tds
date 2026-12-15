import { eq } from 'drizzle-orm';
import { getDb } from '../db';
import * as t from '../db/schema';
import { hmac, safeEqual, randomCode, appUrl, fail } from '../lib/core';

export type GatewayState = 'created' | 'approved' | 'declined' | 'pending' | 'timeout';

/** What any payment gateway driver must do. Bank Alfalah, PayFast, Safepay etc. would each implement this. */
export interface PaymentGateway {
  name: string;
  /** Creates a hosted checkout. The amount always comes from our database, never from the browser. */
  createCheckout(p: { paymentId: string; amount: number; method: string }): Promise<{ ref: string; redirectUrl: string }>;
  /** Verifies a callback body against its signature header. */
  verify(rawBody: string, signature: string | null): boolean;
  /** Asks the gateway for the current state (used to reconcile pending payments). */
  query(ref: string): Promise<{ state: GatewayState; amount: number } | null>;
}

const sandboxSecret = () => process.env.SANDBOX_GATEWAY_SECRET || 'sandbox-secret-not-for-production';

/**
 * SANDBOX driver. No money moves. It keeps its own ledger (sandbox_gateway_txns) like a real gateway,
 * hosts a fake 3-D Secure page at /sandbox-gateway/[ref], and sends HMAC-signed callbacks.
 */
export const sandboxGateway: PaymentGateway = {
  name: 'sandbox',
  async createCheckout(p) {
    const ref = 'SBX-' + randomCode(14);
    await getDb().insert(t.sandboxGatewayTxns).values({ ref, paymentId: p.paymentId, amount: p.amount, method: p.method });
    return { ref, redirectUrl: `${appUrl()}/sandbox-gateway/${ref}` };
  },
  verify(rawBody, signature) {
    if (!signature) return false;
    return safeEqual(hmac(sandboxSecret(), rawBody), signature);
  },
  async query(ref) {
    const [x] = await getDb().select().from(t.sandboxGatewayTxns).where(eq(t.sandboxGatewayTxns.ref, ref));
    return x ? { state: x.state as GatewayState, amount: x.amount } : null;
  },
};

export function sandboxSign(body: string) { return hmac(sandboxSecret(), body); }

export function gateway(): PaymentGateway {
  const d = process.env.PAYMENT_GATEWAY ?? 'sandbox';
  if (d !== 'sandbox') fail(`PAYMENT_GATEWAY=${d} has no driver yet. Only "sandbox" exists until a merchant account is set up.`, 'no_gateway', 500);
  return sandboxGateway;
}
