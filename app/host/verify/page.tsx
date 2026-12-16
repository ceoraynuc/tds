import { requireActor } from '@/lib/auth';
import { PageHead } from '@/components/ui';
import { VerifyPanels } from '@/components/verify-panels';

export const metadata = { title: 'Verification' };
export const dynamic = 'force-dynamic';

export default async function Verify() {
  const a = await requireActor(['host']);
  return <><PageHead title="Verification" sub="TDS checks every organiser before their conference goes live. This keeps delegates' money safe." /><VerifyPanels userId={a.id} /></>;
}
