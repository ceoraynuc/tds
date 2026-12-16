'use server';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { toggleSaved, subscribeNewsletter } from '@/server/services/muns';
import { startRegistration, previewReferral, addReview, retryPayment, type RegistrationInput } from '@/server/services/registration';
import { contactMun } from '@/server/services/comms';
import { requireActor } from '@/lib/auth';
import { run, str, num, type ActionState } from '@/lib/action';

export async function saveMunAction(munId: string, slug: string) {
  const a = await requireActor(undefined, `/muns/${slug}`);
  await toggleSaved(a, munId);
  revalidatePath(`/muns/${slug}`);
}

export async function contactAction(_: ActionState, f: FormData): Promise<ActionState> {
  return run(async () => {
    const a = await requireActor();
    await contactMun(a, str(f, 'munId'), str(f, 'body'));
    return { ok: true, message: 'Sent. The organisers reply in your inbox.' };
  });
}

export async function reviewAction(_: ActionState, f: FormData): Promise<ActionState> {
  return run(async () => {
    const a = await requireActor();
    await addReview(a, str(f, 'munId'), num(f, 'stars'), str(f, 'body'));
    revalidatePath(`/muns/${str(f, 'slug')}`);
    return { ok: true, message: 'Thanks, your review is up.' };
  });
}

export async function newsletterAction(_: ActionState, f: FormData): Promise<ActionState> {
  return run(async () => { await subscribeNewsletter(str(f, 'email')); return { ok: true, message: 'You are on the list.' }; });
}

/** Called from the client register form with structured data. Returns the gateway URL to go to. */
export async function registerAction(input: RegistrationInput): Promise<{ error?: string; url?: string }> {
  let url = '';
  const r = await run(async () => {
    const a = await requireActor(['delegate']);
    const res = await startRegistration(a, input);
    url = new URL(res.redirectUrl).pathname;
  });
  return r?.error ? { error: r.error } : { url };
}

export async function referralPreviewAction(munId: string, code: string, seats: number) {
  try {
    const a = await requireActor(['delegate']);
    return { ok: true as const, ...(await previewReferral(a, munId, code, seats)) };
  } catch (e) {
    const { errorMessage } = await import('@/lib/action');
    return { ok: false as const, error: errorMessage(e) };
  }
}

export async function retryPaymentAction(_: ActionState, f: FormData): Promise<ActionState> {
  let url = '';
  const r = await run(async () => {
    const a = await requireActor(['delegate']);
    const method = str(f, 'method') as 'card' | 'wallet' | 'bank_transfer';
    const res = await retryPayment(a, str(f, 'registrationId'), method, crypto.randomUUID() + '-retry');
    url = new URL(res.redirectUrl).pathname;
  });
  if (r?.error) return r;
  redirect(url);
}
