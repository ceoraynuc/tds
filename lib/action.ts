import 'server-only';
import { ZodError } from 'zod';
import { unstable_rethrow } from 'next/navigation';
import { AppError } from '@/server/lib/core';

export type ActionState = { ok?: boolean; error?: string; message?: string; data?: unknown } | null;

/** Turns AppError / ZodError into a message a form can show. Anything else is logged and kept vague. */
export function errorMessage(e: unknown): string {
  if (e instanceof AppError) return e.message;
  if (e instanceof ZodError) return e.issues[0]?.message ?? 'Check the form and try again.';
  console.error(e);
  return 'Something went wrong on our side. Try again in a moment.';
}

export async function run(fn: () => Promise<ActionState | void>): Promise<ActionState> {
  try {
    return (await fn()) ?? { ok: true };
  } catch (e) {
    unstable_rethrow(e);
    return { error: errorMessage(e) };
  }
}

export const str = (f: FormData, k: string) => String(f.get(k) ?? '').trim();
export const num = (f: FormData, k: string) => Number(f.get(k) ?? 0);
