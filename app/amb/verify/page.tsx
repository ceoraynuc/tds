import { requireActor } from '@/lib/auth';
import { PageHead } from '@/components/ui';
import { VerifyPanels } from '@/components/verify-panels';

export const metadata = { title: 'Verification' };
export const dynamic = 'force-dynamic';

export default async function Verify() {
  const a = await requireActor(['ambassador']);
  return <><PageHead title="Verification" sub="Verify your CNIC before registering conferences, and add the bank account your earnings go to." /><VerifyPanels userId={a.id} /></>;
}
