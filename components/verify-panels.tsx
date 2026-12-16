import { eq, desc } from 'drizzle-orm';
import { getDb } from '@/server/db';
import * as t from '@/server/db/schema';
import { PageHead, Pill } from '@/components/ui';
import { ActionForm, Submit } from '@/components/forms';
import { PhoneVerify } from '@/components/phone-verify';
import { cnicAction, bankAction } from '@/app/actions/me';


export async function VerifyPanels({ userId }: { userId: string }) {
  const db = getDb();
  const [u] = await db.select().from(t.users).where(eq(t.users.id, userId));
  const [cnic] = await db.select().from(t.cnicVerifications).where(eq(t.cnicVerifications.userId, userId)).orderBy(desc(t.cnicVerifications.createdAt)).limit(1);
  const banks = await db.select().from(t.bankAccounts).where(eq(t.bankAccounts.userId, userId));
  return (
    <div className="stack">
      <section className="panel stack"><div className="panel-head"><h2>Phone</h2>{u.phoneVerified && <Pill s="verified" />}</div><PhoneVerify phone={u.phone ?? ''} verified={u.phoneVerified} /></section>
      <section className="panel stack">
        <div className="panel-head"><h2>CNIC</h2><Pill s={u.cnicStatus} label={u.cnicStatus === 'none' ? 'Not sent' : undefined} /></div>
        {u.cnicStatus === 'verified' ? <p className="muted">Your identity is verified. Delegates see a verified badge on your conferences.</p> : u.cnicStatus === 'pending' ? <p className="muted">Our team is checking it, usually within a working day.</p> : (
          <ActionForm action={cnicAction} className="row">
            {cnic?.reason && <p className="form-error" style={{ width: '100%' }}>Last time: {cnic.reason}</p>}
            <label className="field grow"><span>CNIC number</span><input className="input num" name="cnic" placeholder="12345-1234567-1" pattern="\d{5}-\d{7}-\d" required /></label>
            <Submit className="btn btn-primary">Send for review</Submit>
          </ActionForm>
        )}
        <p className="small faint">Stored encrypted. Only TDS verification staff can see the full number.</p>
      </section>
      <section className="panel stack">
        <div className="panel-head"><h2>Payout bank account</h2></div>
        {banks.map((b) => <p key={b.id}><b>{b.bankName}</b>, {b.title}<br /><span className="num muted">{b.iban.slice(0, 4)} •••• •••• {b.iban.slice(-4)}</span></p>)}
        <ActionForm action={bankAction} className="stack" resetOnOk>
          <div className="form-grid">
            <label className="field"><span>Bank</span><input className="input" name="bankName" placeholder="Meezan Bank" required /></label>
            <label className="field"><span>Account title</span><input className="input" name="title" required /></label>
            <label className="field" style={{ gridColumn: '1 / -1' }}><span>IBAN</span><input className="input num" name="iban" placeholder="PK36SCBL0000001123456702" required /></label>
          </div>
          <Submit className="btn btn-quiet">{banks.length ? 'Replace bank account' : 'Save bank account'}</Submit>
        </ActionForm>
      </section>
    </div>
  );
}

