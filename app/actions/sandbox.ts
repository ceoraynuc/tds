'use server';
import { redirect } from 'next/navigation';
import { eq } from 'drizzle-orm';
import { getDb } from '@/server/db';
import * as t from '@/server/db/schema';
import { sandboxSign, type GatewayState } from '@/server/services/gateway';
import { handleGatewayCallback } from '@/server/services/registration';

/** The fake bank page posts its decision the way a real gateway would: a signed server-to-server callback. */
export async function sandboxDecide(ref: string, state: GatewayState, back?: string) {
  const db = getDb();
  const [x] = await db.select().from(t.sandboxGatewayTxns).where(eq(t.sandboxGatewayTxns.ref, ref));
  if (!x || x.state !== 'created') redirect(x ? `/pay/${x.paymentId}` : '/');
  await db.update(t.sandboxGatewayTxns).set({ state, updatedAt: new Date() }).where(eq(t.sandboxGatewayTxns.ref, ref));
  const body = JSON.stringify({ ref, state, amount: x.amount });
  await handleGatewayCallback(body, sandboxSign(body));
  // The phone app opens this page in an auth browser session and closes it when it sees its own scheme.
  redirect(back === 'app' ? `tds://payment/${x.paymentId}` : `/pay/${x.paymentId}`);
}
