import { notFound, redirect } from 'next/navigation';
import type { Metadata } from 'next';
import { getMunBySlug } from '@/server/services/muns';
import { requireActor } from '@/lib/auth';
import { getDb } from '@/server/db';
import * as t from '@/server/db/schema';
import { eq } from 'drizzle-orm';
import { RegisterForm } from './register-form';

export const metadata: Metadata = { title: 'Register' };
export const dynamic = 'force-dynamic';

export default async function Register({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const a = await requireActor(['delegate'], `/muns/${slug}/register`);
  const m = await getMunBySlug(slug, a);
  if (!m) notFound();
  if (!m.registrationOpen) redirect(`/muns/${slug}`);
  const [me] = await getDb().select({ phone: t.users.phone, institution: t.users.institution }).from(t.users).where(eq(t.users.id, a.id));
  return (
    <div className="wrap narrow" style={{ paddingBlock: '32px 80px' }}>
      <RegisterForm
        mun={{ id: m.id, slug: m.slug, name: m.name, fee: m.fee, modes: m.modes, delegationMin: m.delegationMin, delegationMax: m.delegationMax, seatsLeft: m.seatsLeft, accent: m.accent, committees: m.committees.map((c) => ({ id: c.id, code: c.code, name: c.name, free: c.free })) }}
        me={{ name: a.name, email: a.email, phone: me?.phone ?? '', institution: me?.institution ?? '' }}
      />
    </div>
  );
}
