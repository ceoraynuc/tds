import Link from 'next/link';
import { Footer } from '@/components/header';

export const metadata = { title: 'Host a MUN' };

export default function Hosting() {
  return (
    <>
      <div className="wrap" style={{ paddingBlock: '48px 80px' }}>
        <div className="split">
          <div>
            <h1>Host your Model UN on TDS</h1>
            <p className="hero-lede">Publish once. Take registrations and payments, allot portfolios, message delegates and check them in with a scan.</p>
            <div className="row" style={{ marginTop: 24 }}><Link href="/signup?role=host" className="btn btn-primary btn-lg">Create a host account</Link><Link href="/login?next=/host" className="btn btn-quiet btn-lg">I already host</Link></div>
          </div>
          <ol className="steps">
            <li><b>Verify yourself.</b> Confirm your phone, CNIC and the bank account payouts go to.</li>
            <li><b>Describe your conference.</b> Dates, venue, fee, committees and portfolios, and a schedule.</li>
            <li><b>Submit for review.</b> The TDS team checks it, usually within a working day, and it goes live.</li>
            <li><b>Run it.</b> Watch seats fill, add your secretariat as team members, and scan passes at the door.</li>
            <li><b>Get paid.</b> After the conference, fees minus the agreed platform share reach your bank.</li>
          </ol>
        </div>
      </div>
      <Footer />
    </>
  );
}
