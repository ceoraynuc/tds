import { and, asc, desc, eq, inArray, sql, or, isNull, gt } from 'drizzle-orm';
import { getDb, type DbOrTx } from '../db';
import * as t from '../db/schema';
import { fail, forbid, notFound } from '../lib/core';
import { adminCan, audit, notify, notifyAdmins, requireAdmin, requireMunPerm, type Actor } from './base';

async function addMember(db: DbOrTx, threadId: string, userId: string) {
  await db.insert(t.threadMembers).values({ threadId, userId }).onConflictDoNothing();
}

/** Admins with these sections can see support and complaint threads. */
function adminSeesSupport(a: Actor) { return adminCan(a, 'complaints') || adminCan(a, 'muns') || adminCan(a, 'ambassadors'); }

export async function canSeeThread(a: Actor, thread: typeof t.threads.$inferSelect, db: DbOrTx = getDb()) {
  const [mem] = await db.select().from(t.threadMembers).where(and(eq(t.threadMembers.threadId, thread.id), eq(t.threadMembers.userId, a.id)));
  if (mem) return true;
  if (a.role === 'admin' && (thread.kind === 'support' || thread.kind === 'complaint') && adminSeesSupport(a)) return true;
  if (thread.kind === 'mun' && thread.munId) {
    try { await requireMunPerm(a, thread.munId, 'inbox', db); return true; } catch { return false; }
  }
  return false;
}

export async function listThreads(a: Actor, opts: { munId?: string; support?: boolean } = {}) {
  const db = getDb();
  let ids: string[];
  if (opts.support) {
    if (!adminSeesSupport(a)) forbid();
    ids = (await db.select({ id: t.threads.id }).from(t.threads).where(inArray(t.threads.kind, ['support', 'complaint']))).map((r) => r.id);
  } else if (opts.munId) {
    await requireMunPerm(a, opts.munId, 'inbox');
    ids = (await db.select({ id: t.threads.id }).from(t.threads).where(eq(t.threads.munId, opts.munId))).map((r) => r.id);
  } else {
    ids = (await db.select({ id: t.threadMembers.threadId }).from(t.threadMembers).where(eq(t.threadMembers.userId, a.id))).map((r) => r.id);
  }
  if (!ids.length) return [];
  const rows = await db.select({
    th: t.threads,
    last: sql<string | null>`(SELECT body FROM messages m WHERE m.thread_id = ${t.threads.id} ORDER BY m.created_at DESC LIMIT 1)`,
    lastAt: sql<Date | null>`(SELECT max(created_at) FROM messages m WHERE m.thread_id = ${t.threads.id})`,
    readAt: sql<Date | null>`(SELECT last_read_at FROM thread_members tm WHERE tm.thread_id = ${t.threads.id} AND tm.user_id = ${a.id})`,
  }).from(t.threads).where(inArray(t.threads.id, ids));
  return rows.map((r) => ({ ...r.th, last: r.last, lastAt: r.lastAt ? new Date(r.lastAt) : r.th.createdAt, unread: !!r.lastAt && (!r.readAt || new Date(r.readAt) < new Date(r.lastAt)) }))
    .sort((x, y) => +y.lastAt - +x.lastAt);
}

export async function getThread(a: Actor, threadId: string) {
  const db = getDb();
  const [th] = await db.select().from(t.threads).where(eq(t.threads.id, threadId));
  if (!th) notFound('Conversation');
  if (!(await canSeeThread(a, th))) forbid();
  const msgs = await db.select({ id: t.messages.id, body: t.messages.body, createdAt: t.messages.createdAt, senderId: t.messages.senderId, sender: t.users.name, senderRole: t.users.role })
    .from(t.messages).leftJoin(t.users, eq(t.users.id, t.messages.senderId)).where(eq(t.messages.threadId, threadId)).orderBy(asc(t.messages.createdAt));
  await db.update(t.threadMembers).set({ lastReadAt: new Date() }).where(and(eq(t.threadMembers.threadId, threadId), eq(t.threadMembers.userId, a.id)));
  const [complaint] = th.kind === 'complaint' ? await db.select().from(t.complaints).where(eq(t.complaints.threadId, th.id)) : [];
  return { thread: th, messages: msgs, complaint: complaint ?? null };
}

export async function sendMessage(a: Actor, threadId: string, body: string) {
  const text = body.trim();
  if (!text) fail('Write a message first.');
  if (text.length > 4000) fail('Keep messages under 4000 characters.');
  const db = getDb();
  const [th] = await db.select().from(t.threads).where(eq(t.threads.id, threadId));
  if (!th) notFound('Conversation');
  if (!(await canSeeThread(a, th))) forbid();
  await db.transaction(async (tx) => {
    await addMember(tx, threadId, a.id);
    await tx.insert(t.messages).values({ threadId, senderId: a.id, body: text });
    await tx.update(t.threadMembers).set({ lastReadAt: new Date() }).where(and(eq(t.threadMembers.threadId, threadId), eq(t.threadMembers.userId, a.id)));
    const others = await tx.select({ id: t.threadMembers.userId }).from(t.threadMembers).where(eq(t.threadMembers.threadId, threadId));
    for (const o of others) if (o.id !== a.id) await notify(tx, o.id, { kind: 'message', title: `New message: ${th.title}`, body: text.slice(0, 140), link: inboxLink(o.id === a.id ? a : null, threadId) });
  });
}
const inboxLink = (_a: Actor | null, threadId: string) => `/inbox/${threadId}`;

async function directThread(db: DbOrTx, title: string, kind: 'direct' | 'support' | 'mun' | 'complaint', members: string[], munId?: string | null) {
  const [th] = await db.insert(t.threads).values({ kind, title, munId: munId ?? null }).returning();
  for (const m of members) await addMember(db, th.id, m);
  return th;
}

export async function startSupport(a: Actor, title: string, body: string) {
  if (!title.trim() || !body.trim()) fail('Add a subject and a message.');
  const db = getDb();
  const th = await db.transaction(async (tx) => {
    const th = await directThread(tx, title.trim(), 'support', [a.id]);
    await tx.insert(t.messages).values({ threadId: th.id, senderId: a.id, body: body.trim() });
    await notifyAdmins(tx, 'complaints', { kind: 'support', title: `Support: ${title.trim()}`, link: `/inbox/${th.id}` });
    return th;
  });
  return th.id;
}

/** Host (or team with inbox) messages one delegate. Contact details stay hidden; the message lands in their inbox. */
export async function messageDelegate(a: Actor, seatId: string, body: string) {
  const db = getDb();
  const [s] = await db.select().from(t.seats).where(eq(t.seats.id, seatId));
  if (!s) notFound('Delegate');
  const { mun } = await requireMunPerm(a, s.munId, 'inbox');
  const [reg] = await db.select().from(t.registrations).where(eq(t.registrations.id, s.registrationId));
  const to = s.userId ?? reg.payerId;
  if (!to) fail('This delegate has no account yet, so they cannot receive messages.');
  const th = await db.transaction(async (tx) => {
    const th = await directThread(tx, `${mun.name}: ${s.name}`, 'mun', [a.id, to!], mun.id);
    await tx.insert(t.messages).values({ threadId: th.id, senderId: a.id, body: body.trim() });
    await notify(tx, to, { kind: 'message', title: `Message from ${mun.name}`, body: body.trim().slice(0, 140), link: `/inbox/${th.id}` });
    return th;
  });
  return th.id;
}

/** One broadcast thread per MUN; every confirmed delegate account is a member. */
export async function broadcast(a: Actor, munId: string, body: string) {
  const { mun } = await requireMunPerm(a, munId, 'inbox');
  if (!body.trim()) fail('Write a message first.');
  const db = getDb();
  await db.transaction(async (tx) => {
    let [th] = await tx.select().from(t.threads).where(and(eq(t.threads.munId, munId), eq(t.threads.kind, 'mun'), eq(t.threads.title, `${mun.name}: all delegates`)));
    if (!th) th = await directThread(tx, `${mun.name}: all delegates`, 'mun', [a.id], munId);
    const users = await tx.selectDistinct({ id: sql<string>`coalesce(${t.seats.userId}, ${t.registrations.payerId})` }).from(t.seats).innerJoin(t.registrations, eq(t.registrations.id, t.seats.registrationId)).where(and(eq(t.seats.munId, munId), eq(t.registrations.status, 'confirmed')));
    for (const u of users) if (u.id) await addMember(tx, th.id, u.id);
    await tx.insert(t.messages).values({ threadId: th.id, senderId: a.id, body: body.trim() });
    for (const u of users) if (u.id) await notify(tx, u.id, { kind: 'message', title: `${mun.name} sent an update`, body: body.trim().slice(0, 140), link: `/inbox/${th.id}` });
    await audit(tx, { actorId: a.id, category: 'Delegates', action: 'Message to all delegates', entityType: 'mun', entityId: munId, after: { recipients: users.length } });
  });
}

/** Delegate contacts the organisers of a MUN they can see. */
export async function contactMun(a: Actor, munId: string, body: string) {
  const db = getDb();
  const [m] = await db.select().from(t.muns).where(eq(t.muns.id, munId));
  if (!m || m.status !== 'accepted') notFound('MUN');
  if (!body.trim()) fail('Write a message first.');
  const th = await db.transaction(async (tx) => {
    const th = await directThread(tx, `${m.name}: question from ${a.name}`, 'mun', [a.id, m.hostId], m.id);
    await tx.insert(t.messages).values({ threadId: th.id, senderId: a.id, body: body.trim() });
    await notify(tx, m.hostId, { kind: 'message', title: `Question about ${m.name}`, body: body.trim().slice(0, 140), link: `/inbox/${th.id}` });
    return th;
  });
  return th.id;
}

// ---------- complaints ----------
export const COMPLAINT_TOPICS = ['Payment', 'Allotment', 'Organiser conduct', 'Harassment or safety', 'Something else'];
export async function fileComplaint(a: Actor, v: { munId?: string | null; subject: string; details: string }) {
  if (!v.subject.trim() || v.details.trim().length < 10) fail('Pick a topic and describe what happened (at least 10 characters).');
  const db = getDb();
  return db.transaction(async (tx) => {
    const th = await directThread(tx, `Complaint: ${v.subject.trim()}`, 'complaint', [a.id], v.munId ?? null);
    await tx.insert(t.messages).values({ threadId: th.id, senderId: a.id, body: v.details.trim() });
    const [c] = await tx.insert(t.complaints).values({ reporterId: a.id, munId: v.munId || null, subject: v.subject.trim(), details: v.details.trim(), threadId: th.id }).returning();
    await notifyAdmins(tx, 'complaints', { kind: 'complaint', title: `New complaint: ${v.subject}`, link: '/admin/complaints' });
    return c;
  });
}
export async function myComplaints(a: Actor) {
  return getDb().select().from(t.complaints).where(eq(t.complaints.reporterId, a.id)).orderBy(desc(t.complaints.createdAt));
}
export async function listComplaints(a: Actor) {
  requireAdmin(a, 'complaints');
  const db = getDb();
  const rows = await db.select({ c: t.complaints, reporter: t.users.name, mun: t.muns.name }).from(t.complaints).leftJoin(t.users, eq(t.users.id, t.complaints.reporterId)).leftJoin(t.muns, eq(t.muns.id, t.complaints.munId)).orderBy(desc(t.complaints.createdAt));
  const asg = rows.length ? await db.select({ cid: t.complaintAssignees.complaintId, name: t.users.name, id: t.users.id }).from(t.complaintAssignees).innerJoin(t.users, eq(t.users.id, t.complaintAssignees.adminId)).where(inArray(t.complaintAssignees.complaintId, rows.map((r) => r.c.id))) : [];
  return rows.map((r) => ({ ...r, assignees: asg.filter((x) => x.cid === r.c.id) }));
}
export async function updateComplaint(a: Actor, id: string, v: { status?: 'queued' | 'investigating' | 'resolved' | 'dismissed'; assignTo?: string[]; reply?: string }) {
  requireAdmin(a, 'complaints');
  const db = getDb();
  await db.transaction(async (tx) => {
    const [c] = await tx.select().from(t.complaints).where(eq(t.complaints.id, id));
    if (!c) notFound('Complaint');
    if (v.assignTo) {
      const staff = await tx.select({ id: t.users.id }).from(t.users).where(and(inArray(t.users.id, v.assignTo.length ? v.assignTo : ['00000000-0000-0000-0000-000000000000']), eq(t.users.role, 'admin')));
      await tx.delete(t.complaintAssignees).where(eq(t.complaintAssignees.complaintId, id));
      for (const s of staff) { await tx.insert(t.complaintAssignees).values({ complaintId: id, adminId: s.id }); if (c.threadId) await addMember(tx, c.threadId, s.id); await notify(tx, s.id, { kind: 'complaint', title: `Assigned: ${c.subject}`, link: '/admin/complaints' }); }
      await audit(tx, { actorId: a.id, category: 'Complaints', action: 'Complaint assigned', entityType: 'complaint', entityId: id, after: { assignees: staff.map((s) => s.id) } });
    }
    if (v.status && v.status !== c.status) {
      await tx.update(t.complaints).set({ status: v.status }).where(eq(t.complaints.id, id));
      await audit(tx, { actorId: a.id, category: 'Complaints', action: 'Complaint status changed', entityType: 'complaint', entityId: id, before: { status: c.status }, after: { status: v.status } });
      await notify(tx, c.reporterId, { kind: 'complaint', title: `Your complaint is ${v.status}`, body: c.subject, link: c.threadId ? `/inbox/${c.threadId}` : undefined });
    }
    if (v.reply?.trim() && c.threadId) {
      await addMember(tx, c.threadId, a.id);
      await tx.insert(t.messages).values({ threadId: c.threadId, senderId: a.id, body: v.reply.trim() });
      await notify(tx, c.reporterId, { kind: 'message', title: 'Reply to your complaint', body: v.reply.trim().slice(0, 140), link: `/inbox/${c.threadId}` });
    }
  });
}

export async function unreadThreads(a: Actor) {
  const db = getDb();
  const [r] = await db.select({ n: sql<number>`count(*)::int` }).from(t.threadMembers)
    .where(and(eq(t.threadMembers.userId, a.id), sql`EXISTS (SELECT 1 FROM messages m WHERE m.thread_id = ${t.threadMembers.threadId} AND m.sender_id IS DISTINCT FROM ${a.id} AND (${t.threadMembers.lastReadAt} IS NULL OR m.created_at > ${t.threadMembers.lastReadAt}))`));
  void or; void isNull; void gt;
  return r?.n ?? 0;
}
