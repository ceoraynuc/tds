import 'server-only';
import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { cache } from 'react';
import { actorFromToken, SESSION_COOKIE } from '@/server/auth/session';
import type { Actor } from '@/server/services/base';

/** The signed-in person for this request (cookie for the website, Bearer token for the apps). */
export const currentActor = cache(async (): Promise<Actor | null> => {
  const h = await headers();
  const bearer = h.get('authorization')?.match(/^Bearer\s+(.+)$/i)?.[1];
  const token = bearer ?? (await cookies()).get(SESSION_COOKIE)?.value;
  return actorFromToken(token);
});

export async function requireActor(roles?: Actor['role'][], next?: string): Promise<Actor> {
  const a = await currentActor();
  if (!a) redirect('/login' + (next ? `?next=${encodeURIComponent(next)}` : ''));
  if (roles && !roles.includes(a.role)) redirect(homeFor(a));
  return a;
}

export function homeFor(a: Pick<Actor, 'role'>) {
  return a.role === 'host' ? '/host' : a.role === 'ambassador' ? '/amb' : a.role === 'admin' ? '/admin' : '/me';
}
