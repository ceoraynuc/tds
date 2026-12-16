import { requireActor } from '@/lib/auth';
import { PageHead } from '@/components/ui';
import { ActionForm, Submit } from '@/components/forms';
import { ambRegisterAction } from '@/app/actions/amb';

export const metadata = { title: 'Register a conference' };

export default async function AmbRegister() {
  await requireActor(['ambassador']);
  return (
    <div style={{ maxWidth: 720 }}>
      <PageHead title="Register a conference" sub="Add the basics and the organiser's contact. They get an email to fill in the rest and submit it." />
      <ActionForm action={ambRegisterAction} className="panel stack" resetOnOk>
        <div className="form-grid">
          <label className="field" style={{ gridColumn: '1 / -1' }}><span>Conference name</span><input className="input" name="munName" required /></label>
          <label className="field"><span>City</span><input className="input" name="city" required /></label>
          <label className="field"><span>Your share (%)</span><input className="input num" type="number" name="ambPct" min={0} max={20} step={0.5} defaultValue={3} /></label>
          <label className="field"><span>First day</span><input className="input" type="date" name="startsOn" required /></label>
          <label className="field"><span>Last day</span><input className="input" type="date" name="endsOn" required /></label>
        </div>
        <h2>Organiser</h2>
        <div className="form-grid">
          <label className="field"><span>Name</span><input className="input" name="hostName" required /></label>
          <label className="field"><span>Email</span><input className="input" type="email" name="hostEmail" required /></label>
          <label className="field"><span>Mobile <small>optional</small></span><input className="input" type="tel" name="hostPhone" /></label>
        </div>
        <Submit>Register and email the organiser</Submit>
      </ActionForm>
    </div>
  );
}
