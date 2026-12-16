import { requireActor } from '@/lib/auth';
import { PageHead } from '@/components/ui';
import { MunForm } from '@/components/mun-form';

export const metadata = { title: 'New conference' };

export default async function NewMun() {
  await requireActor(['host']);
  return <div style={{ maxWidth: 820 }}><PageHead title="New conference" sub="Save a draft now; nothing is public until TDS accepts it." /><MunForm /></div>;
}
