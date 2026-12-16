import Link from 'next/link';
import { redirect } from 'next/navigation';
import { currentActor, homeFor } from '@/lib/auth';
import { LoginForms } from './login-forms';

export const metadata = { title: 'Sign in' };
export const dynamic = 'force-dynamic';

const DEMO = [
  { label: 'Delegate', email: 'delegate@demo.tds' }, { label: 'Host', email: 'host@demo.tds' }, { label: 'Ambassador', email: 'ambassador@demo.tds' },
  { label: 'Admin', email: 'admin@demo.tds' }, { label: 'Finance', email: 'finance@demo.tds' }, { label: 'Support', email: 'support@demo.tds' },
];

export default async function Login({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next = '' } = await searchParams;
  const a = await currentActor();
  if (a) redirect(next.startsWith('/') ? next : homeFor(a));
  return (
    <div className="auth">
      <div className="auth-card stack">
        <h1>Sign in</h1>
        <LoginForms next={next} demo={process.env.SHOW_DEMO_LOGINS === '0' ? [] : DEMO} />
        <p className="small muted">New to The Delegate Suite? <Link href={`/signup${next ? `?next=${encodeURIComponent(next)}` : ''}`}>Create an account</Link></p>
      </div>
    </div>
  );
}
