import Link from 'next/link';
import { Search, ShieldCheck, QrCode, CreditCard, Check } from 'lucide-react';
import { featuredMuns, listPublicMuns, cities } from '@/server/services/muns';
import { Placard, PlateRow } from '@/components/ui';
import { Footer } from '@/components/header';
import { rs } from '@/lib/format';

export const dynamic = 'force-dynamic';

export default async function Home() {
  const [featured, all, cityList] = await Promise.all([featuredMuns(6), listPublicMuns({ sort: 'soon', open: true }), cities()]);
  const soon = all.slice(0, 3);
  const seats = all.reduce((n, m) => n + m.seatsLeft, 0);
  const cheapest = all.length ? Math.min(...all.map((m) => m.fee)) : 0;
  return (
    <>
      <section className="hero">
        <div className="wrap hero-grid">
          <div>
            <h1>Every Model UN in Pakistan, one seat away.</h1>
            <p className="hero-lede">Compare conferences, pick your committees, pay once and walk in with a QR pass. Hosts run registration, payments and check-in from the same place.</p>
            <form action="/muns" className="searchbar" role="search">
              <Search aria-hidden="true" />
              <label htmlFor="q" className="sr-only">Search conferences, cities or committees</label>
              <input id="q" name="q" className="input" placeholder="Try Islamabad, UNSC or Margalla" />
              <button className="btn btn-primary">Search</button>
            </form>
            <dl className="hero-facts">
              <div><dt>Open for registration</dt><dd><b>{all.length}</b> conferences</dd></div>
              <div><dt>Seats still free</dt><dd><b>{seats.toLocaleString('en-PK')}</b></dd></div>
              <div><dt>Seats from</dt><dd><b>{cheapest ? rs(cheapest) : 'Free'}</b></dd></div>
            </dl>
          </div>
          <div className="hero-stack" aria-label="Starting soon">
            <div className="hero-stack-title">Starting soon</div>
            {soon.map((m) => <PlateRow key={m.id} m={m} />)}
            {!soon.length && <p className="muted">New conferences are being reviewed. Check back soon.</p>}
            <Link href="/muns" className="btn btn-quiet btn-block">See all conferences</Link>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="wrap">
          <div className="section-head"><h2>Featured conferences</h2><Link href="/muns" className="btn btn-quiet">Browse all</Link></div>
          <div className="placard-grid">{featured.map((m) => <Placard key={m.id} m={m} />)}</div>
        </div>
      </section>

      <section className="section band">
        <div className="wrap split">
          <div>
            <h2>From sign-up to your seat in three steps</h2>
            <ol className="steps">
              <li><b>Choose a conference.</b> Filter by city, month, fee and whether you are going alone or with a delegation.</li>
              <li><b>Rank your committees.</b> Pick up to three preferences for each delegate. The host allots portfolios after payment.</li>
              <li><b>Pay and get your pass.</b> Card, wallet or bank transfer. Your portfolio and QR entry pass appear in your account.</li>
            </ol>
          </div>
          <ul className="ticks">
            <li><ShieldCheck aria-hidden="true" /><span><b>Verified hosts.</b> Every organiser confirms their CNIC and phone before a conference goes live.</span></li>
            <li><CreditCard aria-hidden="true" /><span><b>Payments held safely.</b> Fees reach the host after the conference, with a receipt for every rupee.</span></li>
            <li><QrCode aria-hidden="true" /><span><b>Check in with a scan.</b> No printed lists at the door. Your pass works offline in the phone app too.</span></li>
          </ul>
        </div>
      </section>

      <section className="section">
        <div className="wrap split">
          <div>
            <h2>Running a conference?</h2>
            <p className="muted" style={{ maxWidth: '52ch' }}>Publish your MUN, take registrations and payments, allot portfolios, message delegates and scan them in on the day. You get paid out after the event.</p>
            <ul className="ticks compact">
              {['Committees, portfolios and schedule in one form', 'Live seat counts and payment status', 'Team roles for your secretariat', 'Payout to your bank after the conference'].map((x) => <li key={x}><Check aria-hidden="true" /><span>{x}</span></li>)}
            </ul>
            <div className="row" style={{ marginTop: 20 }}><Link href="/signup?role=host" className="btn btn-ink btn-lg">Start hosting</Link><Link href="/hosting" className="btn btn-quiet btn-lg">How hosting works</Link></div>
          </div>
          <div>
            <h3 className="small muted" style={{ marginBottom: 12 }}>Conferences by city</h3>
            <div className="city-list">{cityList.map((c) => <Link key={c} href={`/muns?city=${encodeURIComponent(c)}`} className="chip">{c}</Link>)}</div>
          </div>
        </div>
      </section>
      <Footer />
    </>
  );
}
