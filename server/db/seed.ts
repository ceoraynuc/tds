/* Demo data. Every MUN, host, delegate and organisation here is FICTIONAL and marked is_demo. */
import { eq, sql } from 'drizzle-orm';
import { getDb } from './index';
import * as t from './schema';
import { hashPassword } from '../services/accounts';
import { loadActor } from '../services/base';
import { createMun, decideMun } from '../services/muns';
import { startRegistration, applyPaymentState, createReferralCode } from '../services/registration';
import { addDays, todayPk, endOfDayPk, randomCode } from '../lib/core';

export const DEMO_PASSWORD = 'Demo1234!';
export const DEMO_LOGINS = [
  { role: 'Delegate', email: 'delegate@demo.tds', note: 'Ayesha, has passes and payments' },
  { role: 'Host', email: 'host@demo.tds', note: 'runs Margalla MUN (live)' },
  { role: 'Host (new)', email: 'host2@demo.tds', note: 'verified, no MUN yet' },
  { role: 'Ambassador', email: 'ambassador@demo.tds', note: 'attached to Margalla MUN' },
  { role: 'Admin (super)', email: 'admin@demo.tds', note: 'every section' },
  { role: 'Admin (finance)', email: 'finance@demo.tds', note: 'payments only' },
  { role: 'Team (attendance)', email: 'desk@demo.tds', note: 'scanner only' },
];

const COUNTRIES = ['Pakistan', 'China', 'United States', 'Russia', 'France', 'United Kingdom', 'India', 'Iran', 'Turkey', 'Saudi Arabia', 'Brazil', 'Japan', 'Germany', 'Egypt', 'Indonesia', 'South Africa', 'Nigeria', 'Kenya', 'Mexico', 'Canada', 'Afghanistan', 'Bangladesh', 'Malaysia', 'Qatar', 'Norway', 'Argentina', 'Chile', 'Sweden', 'Italy', 'Spain'];
const pick = (n: number, offset = 0) => Array.from({ length: n }, (_, i) => COUNTRIES[(i + offset) % COUNTRIES.length]);
const FIRST = ['Ayesha', 'Hamza', 'Zainab', 'Bilal', 'Mahnoor', 'Usman', 'Fatima', 'Ali', 'Hira', 'Saad', 'Iqra', 'Taimur', 'Laiba', 'Danish', 'Noor', 'Areeb', 'Sana', 'Faris', 'Maryam', 'Rayan', 'Eman', 'Shayan', 'Kinza', 'Omer', 'Anaya'];
const LAST = ['Qureshi', 'Malik', 'Siddiqui', 'Butt', 'Chaudhry', 'Sheikh', 'Khan', 'Raza', 'Abbasi', 'Hashmi', 'Mirza', 'Baig', 'Javed', 'Farooq', 'Naqvi'];
const SCHOOLS = ['Demo Grammar School', 'Fictional College Lahore', 'Sample Academy Karachi', 'Placeholder Institute Islamabad', 'Example High School Peshawar'];

async function user(role: t.User['role'], name: string, email: string, extra: Partial<t.User> = {}) {
  const db = getDb();
  const [u] = await db.insert(t.users).values({ role, name, email, passwordHash: await hashPassword(DEMO_PASSWORD), notifPrefs: { reminders: true, receipts: true, messages: true }, isDemo: true, ...extra }).returning();
  return u;
}

const munBase = (o: { name: string; tagline: string; city: string; venue: string; starts: number; days: number; fee: number; about: string; committees: [string, string, string, number][] }) => ({
  name: o.name, tagline: o.tagline, city: o.city, venue: o.venue, about: o.about,
  startsOn: addDays(todayPk(), o.starts), endsOn: addDays(todayPk(), o.starts + o.days - 1), fee: o.fee,
  modes: ['individual', 'delegation'] as ('individual' | 'delegation')[], delegationMin: 2, delegationMax: 8,
  committees: o.committees.map(([code, name, topic, n], i) => ({ code, name, topic, portfolios: pick(n, i * 5) })),
  schedule: [{ day: 1, startsAt: '09:00', title: 'Registration desk and opening ceremony' }, { day: 1, startsAt: '11:00', title: 'Committee session I' }, { day: 2, startsAt: '10:00', title: 'Committee sessions II–III' }, { day: o.days, startsAt: '16:00', title: 'Closing ceremony and awards' }],
});

export async function seed() {
  const db = getDb();
  const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(t.users);
  if (n > 0) return { skipped: true };

  // Staff
  const admin = await user('admin', 'Demo Super Admin', 'admin@demo.tds');
  await db.insert(t.staffProfiles).values({ userId: admin.id, label: 'Developer', isSuper: true, sections: [] });
  const finance = await user('admin', 'Demo Finance', 'finance@demo.tds');
  await db.insert(t.staffProfiles).values({ userId: finance.id, label: 'Finance', sections: ['payments'] });
  const support = await user('admin', 'Demo Support', 'support@demo.tds');
  await db.insert(t.staffProfiles).values({ userId: support.id, label: 'Support', sections: ['complaints', 'delegates'] });

  // Hosts and ambassador
  const host = await user('host', 'Demo Host Sara', 'host@demo.tds', { phone: '03001110001', phoneVerified: true, cnicStatus: 'verified', institution: 'Margalla Debating Society (fictional)', city: 'Islamabad' });
  const host2 = await user('host', 'Demo Host Kamran', 'host2@demo.tds', { phone: '03001110002', phoneVerified: true, cnicStatus: 'verified', institution: 'Ravi Model UN Club (fictional)', city: 'Lahore' });
  const host3 = await user('host', 'Demo Host Rabia', 'host3@demo.tds', { phone: '03001110003', phoneVerified: true, cnicStatus: 'pending', institution: 'Clifton Youth Forum (fictional)', city: 'Karachi' });
  const hostsMore = [];
  for (const [i, c] of ['Peshawar', 'Lahore', 'Karachi', 'Multan', 'Hyderabad'].entries()) hostsMore.push(await user('host', `Demo Host ${FIRST[i + 10]}`, `host${i + 4}@demo.tds`, { phone: `0300111001${i}`, phoneVerified: true, cnicStatus: 'verified', city: c }));
  const amb = await user('ambassador', 'Demo Ambassador Hassan', 'ambassador@demo.tds', { phone: '03001110099', phoneVerified: true, cnicStatus: 'verified', city: 'Islamabad' });
  for (const u of [host, host2, ...hostsMore, amb]) await db.insert(t.cnicVerifications).values({ userId: u.id, cnicNumber: `35202-${String(1000000 + Math.floor(Math.random() * 8999999))}-${Math.floor(Math.random() * 9)}`, status: 'verified', reviewedBy: admin.id, reviewedAt: new Date() });
  await db.insert(t.cnicVerifications).values({ userId: host3.id, cnicNumber: '42101-7654321-8', status: 'pending' });
  await db.insert(t.bankAccounts).values([{ userId: host.id, bankName: 'Demo Bank', title: 'Demo Host Sara', iban: 'PK00DEMO0000000000000001' }, { userId: amb.id, bankName: 'Demo Bank', title: 'Demo Ambassador Hassan', iban: 'PK00DEMO0000000000000002' }]);

  const adminA = (await loadActor(admin.id))!;

  // The flagship demo MUN: starts tomorrow so registration is open and check-in (from the day before) works today.
  const hostA = (await loadActor(host.id))!;
  const margalla = await createMun(hostA, munBase({
    name: 'Margalla Model United Nations', tagline: 'Three days of debate under the Margalla Hills', city: 'Islamabad', venue: 'Demo Convention Hall, Sector F-7',
    starts: 1, days: 3, fee: 6500, about: 'A fictional demo conference for trying The Delegate Suite. Five committees, a crisis room and a closing ceremony with awards.',
    committees: [['UNSC', 'Security Council', 'Maritime security in the Arabian Sea', 15], ['DISEC', 'Disarmament and International Security', 'Autonomous weapons and the laws of war', 20], ['UNHRC', 'Human Rights Council', 'Digital rights of young people', 18], ['WHO', 'World Health Organization', 'Heatwaves and public health in South Asia', 16], ['UNEP', 'Environment Programme', 'Glacier melt in the Hindu Kush', 14]],
  }));
  await db.update(t.muns).set({ ambassadorId: amb.id, source: 'ambassador', ambPct: '3', featured: true, isDemo: true, accent: 'jade' }).where(eq(t.muns.id, margalla.id));
  await db.update(t.muns).set({ status: 'pending', submittedAt: new Date(), payoutAccepted: true }).where(eq(t.muns.id, margalla.id));
  await decideMun(adminA, margalla.id, 'accept');
  // Registration for the flagship closes at the end of its first day.
  await db.update(t.muns).set({ registrationClosesAt: endOfDayPk(addDays(todayPk(), 1)) }).where(eq(t.muns.id, margalla.id));

  const others: { host: t.User; o: Parameters<typeof munBase>[0]; accent: string; featured?: boolean }[] = [
    { host: hostsMore[0], accent: 'marigold', featured: true, o: { name: 'Khyber Youth Assembly', tagline: 'A frontier city hosts the region\'s debates', city: 'Peshawar', venue: 'Demo University Auditorium', starts: 12, days: 2, fee: 4500, about: 'Fictional demo MUN. Two days, four committees and a historic crisis.', committees: [['UNGA', 'General Assembly', 'Refugee returns and regional trade', 20], ['ECOSOC', 'Economic and Social Council', 'Remittances and the informal economy', 14], ['JCC', 'Joint Crisis Committee', 'The 1990s water dispute (fictional)', 12], ['UNHCR', 'UN Refugee Agency', 'Long-term displacement', 12]] } },
    { host: hostsMore[1], accent: 'kite', featured: true, o: { name: 'Ravi Riverside MUN', tagline: 'Lahore\'s weekend of resolutions', city: 'Lahore', venue: 'Demo Arts Council Hall', starts: 20, days: 3, fee: 7000, about: 'Fictional demo MUN with a press corps and a Pakistan National Assembly committee.', committees: [['PNA', 'Pakistan National Assembly (simulation)', 'Smog and the provincial budget', 20], ['UNSC', 'Security Council', 'Peacekeeping mandates', 15], ['SPECPOL', 'Special Political and Decolonization', 'Outer space governance', 18], ['PRESS', 'International Press Corps', 'Reporting the conference', 10]] } },
    { host: hostsMore[2], accent: 'sky', featured: true, o: { name: 'Clifton Coast MUN', tagline: 'Debate by the Arabian Sea', city: 'Karachi', venue: 'Demo Expo Centre, Hall 2', starts: 34, days: 3, fee: 8000, about: 'Fictional demo MUN. Large conference with six committees.', committees: [['UNSC', 'Security Council', 'Piracy and shipping lanes', 15], ['DISEC', 'Disarmament', 'Drones in urban conflict', 20], ['UNEP', 'Environment', 'Mangroves and coastal cities', 16], ['WHO', 'World Health', 'Dengue and urban water', 16], ['ILO', 'International Labour Organization', 'Gig work', 14], ['ICJ', 'International Court of Justice', 'A fictional maritime boundary case', 8]] } },
    { host: hostsMore[3], accent: 'marigold', o: { name: 'Multan Saints MUN', tagline: 'A first conference for new delegates', city: 'Multan', venue: 'Demo Community Centre', starts: 45, days: 2, fee: 3000, about: 'Fictional demo MUN for beginners. Every delegate gets a mentor session.', committees: [['UNGA', 'General Assembly', 'Education for every child', 25], ['UNICEF', 'UNICEF', 'Child labour in supply chains', 15], ['FAO', 'Food and Agriculture', 'Wheat and water', 15]] } },
    { host: hostsMore[4], accent: 'kite', o: { name: 'Indus Delta MUN', tagline: 'Where the river meets the sea', city: 'Hyderabad', venue: 'Demo Public School Hall', starts: 60, days: 2, fee: 3500, about: 'Fictional demo MUN on climate and water.', committees: [['UNEP', 'Environment', 'Delta erosion and sea intrusion', 16], ['UNFCCC', 'Climate Conference', 'Loss and damage finance', 18], ['ECOSOC', 'Economic and Social Council', 'Fisheries and livelihoods', 14]] } },
  ];
  const live = [margalla];
  for (const x of others) {
    const a = (await loadActor(x.host.id))!;
    const m = await createMun(a, munBase(x.o));
    await db.update(t.muns).set({ status: 'pending', submittedAt: new Date(), payoutAccepted: true, featured: !!x.featured, isDemo: true, accent: x.accent }).where(eq(t.muns.id, m.id));
    await decideMun(adminA, m.id, 'accept');
    live.push(m);
  }

  // A MUN waiting for admin review (host CNIC still pending) and a draft.
  const h3 = (await loadActor(host3.id))!;
  const pend = await createMun(h3, munBase({ name: 'Seaview Diplomacy Summit', tagline: 'Pending review', city: 'Karachi', venue: 'Demo Marquee, Seaview', starts: 50, days: 2, fee: 5000, about: 'Fictional demo MUN waiting for admin review.', committees: [['UNGA', 'General Assembly', 'Ocean plastics', 20], ['UNSC', 'Security Council', 'Cyber attacks on ports', 15]] }));
  await db.update(t.muns).set({ status: 'pending', submittedAt: new Date(), payoutAccepted: true, isDemo: true }).where(eq(t.muns.id, pend.id));

  // A past, completed MUN with attendance and reviews.
  const [past] = await db.insert(t.muns).values({ slug: 'shalimar-gardens-mun-demo', hostId: host.id, status: 'completed', name: 'Shalimar Gardens MUN', tagline: 'Last season', city: 'Lahore', venue: 'Demo Heritage Hall', about: 'Fictional past demo MUN.', startsOn: addDays(todayPk(), -60), endsOn: addDays(todayPk(), -58), fee: 5000, modes: ['individual'], delegationMax: 6, feePct: '8', ambPct: '0', payoutAccepted: true, isDemo: true, registrationClosesAt: endOfDayPk(addDays(todayPk(), -60)) }).returning();
  const [pc] = await db.insert(t.committees).values({ munId: past.id, code: 'UNGA', name: 'General Assembly', topic: 'Heritage and tourism' }).returning();
  const pastPorts = await db.insert(t.portfolios).values(pick(12).map((name) => ({ committeeId: pc.id, name }))).returning();

  // Delegates
  const ayesha = await user('delegate', 'Ayesha Demo', 'delegate@demo.tds', { phone: '03001112233', phoneVerified: true, institution: SCHOOLS[0], city: 'Islamabad' });
  await user('delegate', 'Bilal Demo', 'delegate2@demo.tds', { institution: SCHOOLS[1], city: 'Lahore' });
  const desk = await user('delegate', 'Demo Desk Volunteer', 'desk@demo.tds', { city: 'Islamabad' });
  await db.insert(t.munTeam).values({ munId: margalla.id, userId: desk.id, title: 'Registration desk', perms: ['attendance'] });

  // Ambassador code on the flagship MUN.
  const ambA = (await loadActor(amb.id))!;
  await createReferralCode(ambA, margalla.id, { code: 'HASSAN10', pctOff: 10, maxUses: 100 });
  await createReferralCode(hostA, margalla.id, { code: 'EARLYBIRD', pctOff: 15, maxUses: 20 });

  // Paid registrations through the real service path (sandbox approvals).
  let k = 0;
  const delegates: t.User[] = [];
  for (let i = 0; i < 40; i++) {
    const name = `${FIRST[i % FIRST.length]} ${LAST[(i * 7) % LAST.length]}`;
    delegates.push(await user('delegate', name, `d${i + 1}@demo.tds`, { institution: SCHOOLS[i % SCHOOLS.length], city: ['Islamabad', 'Lahore', 'Karachi', 'Peshawar'][i % 4] }));
  }
  const comms = async (munId: string) => (await db.select({ id: t.committees.id }).from(t.committees).where(eq(t.committees.munId, munId))).map((c) => c.id);
  for (const [mi, m] of live.entries()) {
    const cs = await comms(m.id);
    const count = mi === 0 ? 24 : 6 + mi * 2;
    for (let i = 0; i < count; i++) {
      const d = delegates[(i + mi * 5) % delegates.length];
      const a = (await loadActor(d.id))!;
      const prefs = [cs[(i) % cs.length], cs[(i + 1) % cs.length], cs[(i + 2) % cs.length]].slice(0, Math.min(3, cs.length));
      try {
        const r = await startRegistration(a, { munId: m.id, type: 'individual', seats: [{ name: d.name, email: d.email, institution: d.institution ?? '', prefs }], method: i % 3 === 0 ? 'wallet' : 'card', idempotencyKey: `seed-${m.id}-${i}-${randomCode(8)}`, agree: true, referralCode: mi === 0 && i % 4 === 0 ? 'HASSAN10' : undefined });
        await applyPaymentState(r.paymentId, i % 11 === 10 ? 'declined' : 'approved');
        k++;
      } catch { /* duplicates are fine in demo data */ }
    }
  }
  // Ayesha: one paid pass for the flagship, a delegation for Ravi, a past attended MUN.
  const ayA = (await loadActor(ayesha.id))!;
  const mcs = await comms(margalla.id);
  const r1 = await startRegistration(ayA, { munId: margalla.id, type: 'individual', seats: [{ name: ayesha.name, email: ayesha.email, institution: SCHOOLS[0], prefs: mcs.slice(0, 3) }], method: 'card', idempotencyKey: 'seed-ayesha-margalla-0001', agree: true });
  await applyPaymentState(r1.paymentId, 'approved');
  const ravi = live[2];
  const rcs = await comms(ravi.id);
  const r2 = await startRegistration(ayA, { munId: ravi.id, type: 'delegation', delegationName: 'Demo Grammar Delegation', seats: [
    { name: ayesha.name, email: ayesha.email, institution: SCHOOLS[0], prefs: rcs.slice(0, 3) },
    { name: 'Zara Demo', email: 'zara.member@demo.tds', institution: SCHOOLS[0], prefs: rcs.slice(1, 4) },
    { name: 'Omar Demo', email: 'omar.member@demo.tds', institution: SCHOOLS[0], prefs: [rcs[0], rcs[2], rcs[3]] },
  ], method: 'card', idempotencyKey: 'seed-ayesha-ravi-00000001', agree: true });
  await applyPaymentState(r2.paymentId, 'approved');
  const [preg] = await db.insert(t.registrations).values({ munId: past.id, type: 'individual', payerId: ayesha.id, payerName: ayesha.name, payerEmail: ayesha.email, seatCount: 1, amount: 5000, status: 'confirmed' }).returning();
  const [pseat] = await db.insert(t.seats).values({ registrationId: preg.id, munId: past.id, userId: ayesha.id, name: ayesha.name, email: ayesha.email, institution: SCHOOLS[0], portfolioId: pastPorts[0].id, isHead: true, checkedInAt: new Date(Date.now() - 59 * 864e5), award: 'Honourable Mention' }).returning();
  await db.insert(t.passes).values({ seatId: pseat.id, code: 'TDS-' + randomCode(10) });
  await db.insert(t.payments).values({ registrationId: preg.id, munId: past.id, payerId: ayesha.id, amount: 5000, method: 'card', status: 'paid', gateway: 'sandbox', idempotencyKey: 'seed-past-1', receiptNo: 'TDS-DEMO-PAST01', paidAt: new Date(Date.now() - 70 * 864e5) });
  for (const [i, d] of delegates.slice(0, 6).entries()) {
    const [rg] = await db.insert(t.registrations).values({ munId: past.id, type: 'individual', payerId: d.id, payerName: d.name, payerEmail: d.email, seatCount: 1, amount: 5000, status: 'confirmed' }).returning();
    await db.insert(t.seats).values({ registrationId: rg.id, munId: past.id, userId: d.id, name: d.name, email: d.email, portfolioId: pastPorts[i + 1].id, isHead: true, checkedInAt: new Date(Date.now() - 59 * 864e5) });
    await db.insert(t.payments).values({ registrationId: rg.id, munId: past.id, payerId: d.id, amount: 5000, method: 'card', status: 'paid', gateway: 'sandbox', idempotencyKey: 'seed-past-p' + i, receiptNo: 'TDS-DEMO-P' + i, paidAt: new Date(Date.now() - 70 * 864e5) });
    await db.insert(t.reviews).values({ munId: past.id, hostId: host.id, userId: d.id, stars: [5, 4, 5, 4, 5, 3][i], body: ['Well run committees and fair chairs.', 'Good debate, lunch queue was long.', 'Crisis updates were brilliant.', 'Loved the venue. Start on time next year.', 'Best first MUN I could ask for.', 'Fine overall; sound system needs work.'][i] });
  }
  await db.insert(t.payouts).values({ munId: past.id, kind: 'host', recipientId: host.id, gross: 20000, fee: 200, net: 19800, method: 'bank', reference: 'DEMO-TRF-001', paidBy: finance.id, paidAt: new Date(Date.now() - 50 * 864e5) });

  // A support thread and a complaint so inboxes are not empty.
  const [th] = await db.insert(t.threads).values({ kind: 'complaint', title: 'Complaint: Payment' }).returning();
  await db.insert(t.threadMembers).values({ threadId: th.id, userId: ayesha.id });
  await db.insert(t.messages).values({ threadId: th.id, senderId: ayesha.id, body: 'My first card attempt was declined but the bank SMS said it went through. Can you check?' });
  await db.insert(t.complaints).values({ reporterId: ayesha.id, munId: margalla.id, subject: 'Payment', details: 'My first card attempt was declined but the bank SMS said it went through. Can you check?', threadId: th.id });

  return { skipped: false, registrations: k };
}
