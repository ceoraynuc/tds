import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { CalendarDays, MapPin, Users, Bookmark, BookmarkCheck, Star, ShieldCheck, Clock } from 'lucide-react';
import { getMunBySlug, savedMuns } from '@/server/services/muns';
import { canReview } from '@/server/services/registration';
import { currentActor } from '@/lib/auth';
import { dateRange, rs, placardCode, day, dateTime, ago } from '@/lib/format';
import { Note } from '@/components/ui';
import { ActionForm, Submit } from '@/components/forms';
import { Footer } from '@/components/header';
import { saveMunAction, contactAction, reviewAction } from '@/app/actions/mun';

type P = { params: Promise<{ slug: string }> };
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const m = await getMunBySlug((await params).slug);
  return { title: m?.name ?? 'Conference', description: m?.tagline || undefined };
}
export const dynamic = 'force-dynamic';

export default async function MunPage({ params }: P) {
  const { slug } = await params;
  const a = await currentActor();
  const m = await getMunBySlug(slug, a);
  if (!m) notFound();
  const [saved, reviewable] = await Promise.all([a?.role === 'delegate' ? savedMuns(a) : [], canReview(a, m.id)]);
  const isSaved = saved.some((s) => s.id === m.id);
  const days = [...new Set(m.schedule.map((s) => s.day))];
  const modes = m.modes.map((x) => (x === 'individual' ? 'on your own' : `as a delegation of ${m.delegationMin} to ${m.delegationMax}`)).join(' or ');
  return (
    <>
      <div className="mun-hero" data-accent={m.accent}>
        <div className="wrap mun-head">
          <div className="mun-title">
            <div className="placard-plate"><div className="placard-code" aria-hidden="true">{placardCode(m.name)}</div></div>
            <div>
              <h1>{m.name}</h1>
              {m.tagline && <p className="hero-lede">{m.tagline}</p>}
              <div className="placard-meta">
                <span><CalendarDays aria-hidden="true" />{dateRange(m.startsOn, m.endsOn)}</span>
                <span><MapPin aria-hidden="true" />{m.venue}, {m.city}</span>
                {m.rating && <span><Star aria-hidden="true" />{m.rating.avg} from {m.rating.n} reviews</span>}
              </div>
            </div>
          </div>
          {a?.role === 'delegate' && (
            <form action={saveMunAction.bind(null, m.id, m.slug)}>
              <button className="btn btn-quiet">{isSaved ? <><BookmarkCheck aria-hidden="true" />Saved</> : <><Bookmark aria-hidden="true" />Save</>}</button>
            </form>
          )}
        </div>
      </div>

      <div className="wrap mun-body">
        <div className="stack-lg">
          {m.status !== 'accepted' && m.status !== 'completed' && <Note tone="warn">This is a preview. Delegates cannot see this conference until it is accepted.</Note>}
          {m.about && <section><h2>About</h2><p className="prose">{m.about}</p></section>}

          <section>
            <h2>Committees</h2>
            <div className="committees">
              {m.committees.map((c) => (
                <details key={c.id} className="committee">
                  <summary>
                    <span className="committee-code">{c.code}</span>
                    <span className="grow"><b>{c.name}</b>{c.topic && <span className="small muted block">{c.topic}</span>}</span>
                    <span className="small muted">{c.free} of {c.seats} free</span>
                  </summary>
                  <ul className="portfolio-list">{c.portfolios.map((p) => <li key={p}>{p}</li>)}</ul>
                </details>
              ))}
            </div>
          </section>

          {days.length > 0 && (
            <section>
              <h2>Schedule</h2>
              <div className="grid-days">
                {days.map((d) => (
                  <div key={d} className="panel panel-tight">
                    <h3 className="small">Day {d}</h3>
                    <ol className="timeline">{m.schedule.filter((s) => s.day === d).map((s) => <li key={s.id}><span className="num">{s.startsAt?.slice(0, 5) ?? ""}</span>{s.title}</li>)}</ol>
                  </div>
                ))}
              </div>
            </section>
          )}

          <section>
            <h2>Reviews</h2>
            {m.reviews.length ? (
              <ul className="reviews">{m.reviews.map((r) => (
                <li key={r.id}><div className="row"><b>{r.name}</b><span className="stars" aria-label={`${r.stars} out of 5`}>{'★'.repeat(r.stars)}<span className="faint">{'★'.repeat(5 - r.stars)}</span></span><span className="small faint">{ago(r.createdAt)}</span></div>{r.body && <p>{r.body}</p>}</li>
              ))}</ul>
            ) : <p className="muted">No reviews yet. Delegates who attend can review after checking in.</p>}
            {reviewable && (
              <ActionForm action={reviewAction} className="panel stack" resetOnOk>
                <h3>How was it?</h3>
                <input type="hidden" name="munId" value={m.id} /><input type="hidden" name="slug" value={m.slug} />
                <fieldset className="seg" aria-label="Stars">{[1, 2, 3, 4, 5].map((n) => <label key={n}><input type="radio" name="stars" value={n} defaultChecked={n === 5} />{n}</label>)}</fieldset>
                <textarea name="body" className="input" rows={3} placeholder="What should the next delegate know?" />
                <Submit>Post review</Submit>
              </ActionForm>
            )}
          </section>
        </div>

        <aside className="book">
          <div className="panel stack">
            <div className="price"><b>{m.fee ? rs(m.fee) : 'Free'}</b><span className="muted"> a seat</span></div>
            <ul className="kv-list small">
              <li><Users aria-hidden="true" />{m.seatsLeft} of {m.seatsTotal} seats left</li>
              <li><Clock aria-hidden="true" />{m.registrationClosesAt ? `Registration closes ${dateTime(m.registrationClosesAt)}` : 'Registration dates to be announced'}</li>
              <li><ShieldCheck aria-hidden="true" />Register {modes}</li>
            </ul>
            {m.registrationOpen ? (
              a && a.role !== 'delegate' ? <Note>Sign in with a delegate account to register.</Note>
                : <Link href={a ? `/muns/${m.slug}/register` : `/login?next=/muns/${m.slug}/register`} className="btn btn-primary btn-lg btn-block">Register</Link>
            ) : <button className="btn btn-block" disabled>{m.seatsLeft === 0 ? 'Fully booked' : 'Registration closed'}</button>}
            <p className="small muted">Your seat is held for 30 minutes while you pay. Portfolios are allotted from your committee picks after payment.</p>
          </div>
          <div className="panel stack">
            <h3>Organised by</h3>
            <p><b>{m.host.name}</b>{m.host.institution && <span className="muted"><br />{m.host.institution}</span>}</p>
            {m.host.cnicStatus === 'verified' && <p className="small"><ShieldCheck aria-hidden="true" className="ic" /> Identity verified by TDS</p>}
            {a ? (
              <ActionForm action={contactAction} className="stack" resetOnOk>
                <input type="hidden" name="munId" value={m.id} />
                <label className="sr-only" htmlFor="contact-body">Message</label>
                <textarea id="contact-body" name="body" className="input" rows={3} required placeholder="Ask the organisers a question" />
                <Submit className="btn btn-quiet">Send message</Submit>
              </ActionForm>
            ) : <Link href={`/login?next=/muns/${m.slug}`} className="btn btn-quiet btn-block">Sign in to message the organisers</Link>}
          </div>
          <p className="small faint">Runs {day(m.startsOn)} to {day(m.endsOn)}.</p>
        </aside>
      </div>
      <Footer />
    </>
  );
}
