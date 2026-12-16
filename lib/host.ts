import 'server-only';
import { cache } from 'react';
import { notFound } from 'next/navigation';
import { munAccess, type Actor } from '@/server/services/base';
import { requireActor } from './auth';

/** The MUN a host-side page is about, plus what this person may do on it. 404s if they have no part in it. */
export const hostMun = cache(async (id: string): Promise<{ a: Actor; mun: Awaited<ReturnType<typeof munAccess>>['mun']; owner: boolean; perms: string[] }> => {
  const a = await requireActor(['host', 'delegate'], `/host/mun/${id}`);
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  try {
    const acc = await munAccess(a, id);
    if (!acc.owner && !acc.perms.length) notFound();
    return { a, ...acc };
  } catch { notFound(); }
});
