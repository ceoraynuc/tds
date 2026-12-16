import Link from 'next/link';
import { Footer } from '@/components/header';

export const metadata = { title: 'Help and policies' };

const QA: [string, string][] = [
  ['How do I register for a conference?', 'Open the conference, press Register, fill in each delegate and rank three committees, then pay. Your seats are held for 30 minutes while you pay.'],
  ['When do I get my portfolio?', 'Portfolios are allotted from your committee picks as soon as payment clears. You will see it on your pass and get a notification.'],
  ['Can I get a refund?', 'Refunds are set by each host and handled through TDS support. If a conference is cancelled you get the full fee back.'],
  ['How does a delegation work?', 'The head delegate registers and pays for everyone. Each member gets an email to link their seat to their own account and see their own pass.'],
  ['What do I show at the door?', 'The QR code on your pass. It works on the website or offline in the TDS phone app.'],
  ['How do hosts get paid?', 'After the conference ends, TDS pays the host the fees collected minus the platform share agreed when the conference was submitted.'],
];

export default function Help() {
  return (
    <>
      <div className="wrap narrow" style={{ paddingBlock: '40px 80px' }}>
        <h1>Help and policies</h1>
        <p className="muted">Still stuck? <Link href="/inbox">Message the TDS team</Link> after signing in.</p>
        <div className="faq">{QA.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}</div>
      </div>
      <Footer />
    </>
  );
}
