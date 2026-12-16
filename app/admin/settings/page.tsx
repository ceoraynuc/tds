import { requireActor } from '@/lib/auth';
import { getSettings } from '@/server/services/base';
import { PageHead, Note } from '@/components/ui';
import { ActionForm, Submit } from '@/components/forms';
import { settingsAction } from '@/app/actions/admin';

export const dynamic = 'force-dynamic';

export default async function AdminSettings() {
  const a = await requireActor(['admin']);
  const s = await getSettings();
  return (
    <div className="stack">
      <PageHead title="Platform fees" sub="Defaults for new conferences. Each conference keeps the fees it was accepted with." />
      {!a.staff?.isSuper && <Note tone="warn">Only a super admin can change these.</Note>}
      <section className="panel">
        <ActionForm action={settingsAction} className="form-grid three">
          <label className="field"><span>Platform share %</span><input className="input num" type="number" step="0.5" name="platformPct" defaultValue={s.platformPct} /></label>
          <label className="field"><span>Ambassador share %</span><input className="input num" type="number" step="0.5" name="ambPct" defaultValue={s.ambPct} /></label>
          <label className="field"><span>Payout bank fee (Rs)</span><input className="input num" type="number" name="payoutFee" defaultValue={s.payoutFee} /></label>
          <div className="span-2"><Submit disabled={!a.staff?.isSuper}>Save defaults</Submit></div>
        </ActionForm>
      </section>
    </div>
  );
}
