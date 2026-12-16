'use server';
import { revalidatePath } from 'next/cache';
import { decideMun, setMunPercentages, decideChange } from '@/server/services/muns';
import { reviewCnic, revealCnic } from '@/server/services/accounts';
import { setUserStatus, upsertStaff, inviteAmbassador, updateSettings } from '@/server/services/admin';
import { adminApprovePayment, adminDeclinePayment } from '@/server/services/registration';
import { preparePayout, confirmPayout } from '@/server/services/money';
import { updateComplaint } from '@/server/services/comms';
import { requireActor } from '@/lib/auth';
import { run, str, num, type ActionState } from '@/lib/action';

const admin = () => requireActor(['admin']);
const re = (p: string) => revalidatePath(p, 'layout');

export async function decideMunAction(_: ActionState, f: FormData): Promise<ActionState> {
  return run(async () => {
    const d = str(f, 'decision') as 'accept' | 'revision' | 'reject';
    const s = await decideMun(await admin(), str(f, 'munId'), d, str(f, 'reason'));
    re('/admin');
    return { ok: true, message: s === 'accepted' ? 'Accepted. It is now live.' : s === 'revision' ? 'Sent back to the host.' : 'Rejected.' };
  });
}
export async function percentagesAction(_: ActionState, f: FormData): Promise<ActionState> {
  return run(async () => { await setMunPercentages(await admin(), str(f, 'munId'), num(f, 'feePct'), num(f, 'ambPct')); re('/admin/muns'); return { ok: true, message: 'Saved.' }; });
}
export async function decideChangeAction(_: ActionState, f: FormData): Promise<ActionState> {
  return run(async () => { await decideChange(await admin(), str(f, 'id'), str(f, 'decision') === 'approve', str(f, 'note')); re('/admin/muns'); });
}
export async function reviewCnicAction(_: ActionState, f: FormData): Promise<ActionState> {
  return run(async () => { await reviewCnic(await admin(), str(f, 'id'), str(f, 'decision') === 'approve', str(f, 'reason')); re('/admin'); });
}
export async function revealCnicAction(_: ActionState, f: FormData): Promise<ActionState> {
  return run(async () => ({ ok: true, message: await revealCnic(await admin(), str(f, 'id')) }));
}
export async function userStatusAction(_: ActionState, f: FormData): Promise<ActionState> {
  return run(async () => { await setUserStatus(await admin(), str(f, 'id'), str(f, 'status') as 'active' | 'suspended'); re('/admin/users'); });
}
export async function staffAction(_: ActionState, f: FormData): Promise<ActionState> {
  return run(async () => {
    await upsertStaff(await admin(), { userId: str(f, 'userId') || undefined, name: str(f, 'name'), email: str(f, 'email'), label: str(f, 'label'), sections: f.getAll('sections').map(String), isSuper: f.get('isSuper') === 'on' });
    re('/admin/users');
    return { ok: true, message: 'Saved.' };
  });
}
export async function inviteAmbassadorAction(_: ActionState, f: FormData): Promise<ActionState> {
  return run(async () => {
    await inviteAmbassador(await admin(), { name: str(f, 'name'), email: str(f, 'email'), phone: str(f, 'phone') || undefined });
    re('/admin/users');
    return { ok: true, message: 'Invite sent.' };
  });
}
export async function settingsAction(_: ActionState, f: FormData): Promise<ActionState> {
  return run(async () => { await updateSettings(await admin(), { platformPct: num(f, 'platformPct'), ambPct: num(f, 'ambPct'), payoutFee: num(f, 'payoutFee') }); re('/admin/settings'); return { ok: true, message: 'Saved.' }; });
}
export async function paymentDecisionAction(_: ActionState, f: FormData): Promise<ActionState> {
  return run(async () => {
    const a = await admin();
    if (str(f, 'decision') === 'approve') await adminApprovePayment(a, str(f, 'id'), str(f, 'note'));
    else await adminDeclinePayment(a, str(f, 'id'), str(f, 'note'));
    re('/admin/payments');
  });
}
export async function preparePayoutAction(_: ActionState, f: FormData): Promise<ActionState> {
  return run(async () => {
    const r = await preparePayout(await admin(), { munId: str(f, 'munId'), kind: str(f, 'kind') as 'host' | 'ambassador', gross: num(f, 'gross'), method: str(f, 'method'), reference: str(f, 'reference') });
    return { ok: true, data: r };
  });
}
export async function confirmPayoutAction(_: ActionState, f: FormData): Promise<ActionState> {
  return run(async () => { await confirmPayout(await admin(), str(f, 'intentId'), str(f, 'code')); re('/admin/payments'); return { ok: true, message: 'Payout recorded.' }; });
}
export async function complaintAction(_: ActionState, f: FormData): Promise<ActionState> {
  return run(async () => {
    const assign = f.getAll('assignTo').map(String);
    await updateComplaint(await admin(), str(f, 'id'), { status: (str(f, 'status') || undefined) as 'queued' | undefined, assignTo: f.has('assigning') ? assign : undefined, reply: str(f, 'reply') });
    re('/admin/complaints');
    return { ok: true, message: 'Updated.' };
  });
}
