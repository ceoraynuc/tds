'use server';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { createMun, submitMun, updateMun, requestChange, addCommittee, editCommittee, addTeamMember, removeTeamMember, completeAwaitingMun, hostDeclineAwaiting, type MunInput } from '@/server/services/muns';
import { checkIn, setAttendance, setAward, changeAllotment, hostAddDelegate, createReferralCode, toggleReferralCode } from '@/server/services/registration';
import { broadcast, messageDelegate } from '@/server/services/comms';
import { requireActor } from '@/lib/auth';
import { run, str, num, errorMessage, type ActionState } from '@/lib/action';

const re = (id: string) => revalidatePath(`/host/mun/${id}`, 'layout');

export async function createMunAction(input: MunInput, awaitingId?: string): Promise<{ error?: string }> {
  let id = '';
  const r = await run(async () => {
    const a = await requireActor(['host']);
    if (awaitingId) { await completeAwaitingMun(a, awaitingId, input); id = awaitingId; }
    else id = (await createMun(a, input)).id;
  });
  if (r?.error) return { error: r.error };
  redirect(`/host/mun/${id}`);
}
export async function submitMunAction(_: ActionState, f: FormData): Promise<ActionState> {
  return run(async () => { await submitMun(await requireActor(['host']), str(f, 'munId'), f.get('terms') === 'on'); re(str(f, 'munId')); return { ok: true, message: 'Submitted. The TDS team reviews new conferences within a working day.' }; });
}
export async function declineAwaitingAction(_: ActionState, f: FormData): Promise<ActionState> {
  return run(async () => { await hostDeclineAwaiting(await requireActor(['host']), str(f, 'munId'), str(f, 'reason')); revalidatePath('/host'); });
}
export async function updateMunAction(_: ActionState, f: FormData): Promise<ActionState> {
  return run(async () => {
    const id = str(f, 'munId');
    const keys = ['name', 'tagline', 'about', 'city', 'venue', 'startsOn', 'endsOn', 'contactName', 'contactPhone', 'contactEmail', 'registrationClosesOn'] as const;
    const patch: Record<string, string | number> = {};
    for (const k of keys) if (f.has(k)) patch[k] = str(f, k);
    if (f.has('fee')) patch.fee = num(f, 'fee');
    await updateMun(await requireActor(), id, patch);
    re(id);
    return { ok: true, message: 'Saved.' };
  });
}
export async function changeRequestAction(_: ActionState, f: FormData): Promise<ActionState> {
  return run(async () => {
    await requestChange(await requireActor(), str(f, 'munId'), str(f, 'field') as 'fee', str(f, 'value'), str(f, 'reason'));
    return { ok: true, message: 'Sent to the TDS team for approval.' };
  });
}
const lines = (s: string) => s.split(/\n|,/).map((x) => x.trim()).filter(Boolean);
export async function addCommitteeAction(_: ActionState, f: FormData): Promise<ActionState> {
  return run(async () => {
    await addCommittee(await requireActor(), str(f, 'munId'), { code: str(f, 'code'), name: str(f, 'name'), topic: str(f, 'topic'), portfolios: lines(str(f, 'portfolios')) });
    re(str(f, 'munId'));
    return { ok: true, message: 'Committee added.' };
  });
}
export async function addPortfoliosAction(_: ActionState, f: FormData): Promise<ActionState> {
  return run(async () => {
    await editCommittee(await requireActor(), str(f, 'committeeId'), { topic: str(f, 'topic') || undefined, addPortfolios: lines(str(f, 'portfolios')) });
    re(str(f, 'munId'));
    return { ok: true, message: 'Saved.' };
  });
}
export async function teamAddAction(_: ActionState, f: FormData): Promise<ActionState> {
  return run(async () => {
    await addTeamMember(await requireActor(), str(f, 'munId'), { name: str(f, 'name'), email: str(f, 'email'), title: str(f, 'title'), perms: f.getAll('perms').map(String) });
    re(str(f, 'munId'));
    return { ok: true, message: 'Invited. They get an email to set up their account.' };
  });
}
export async function teamRemoveAction(memberId: string, munId: string) {
  await removeTeamMember(await requireActor(), memberId);
  re(munId);
}
export async function checkInAction(_: ActionState, f: FormData): Promise<ActionState> {
  return run(async () => {
    const r = await checkIn(await requireActor(), str(f, 'code'), str(f, 'munId') || undefined);
    re(str(f, 'munId'));
    return { ok: !r.already, error: r.already ? `${r.name} was already checked in.` : undefined, message: `${r.name} checked in${r.committee ? `: ${r.committee}, ${r.portfolio}` : ''}.` };
  });
}
export async function attendanceAction(seatId: string, munId: string, present: boolean) {
  try { await setAttendance(await requireActor(), seatId, present); } catch (e) { return { error: errorMessage(e) }; }
  re(munId); return {};
}
export async function awardAction(_: ActionState, f: FormData): Promise<ActionState> {
  return run(async () => { await setAward(await requireActor(), str(f, 'seatId'), str(f, 'award')); re(str(f, 'munId')); return { ok: true, message: 'Saved.' }; });
}
export async function allotAction(_: ActionState, f: FormData): Promise<ActionState> {
  return run(async () => { await changeAllotment(await requireActor(), str(f, 'seatId'), str(f, 'portfolioId')); re(str(f, 'munId')); return { ok: true, message: 'Portfolio changed.' }; });
}
export async function addDelegateAction(_: ActionState, f: FormData): Promise<ActionState> {
  return run(async () => {
    await hostAddDelegate(await requireActor(), str(f, 'munId'), { name: str(f, 'name'), email: str(f, 'email'), institution: str(f, 'institution'), committeeId: str(f, 'committeeId') || undefined, amount: num(f, 'amount') });
    re(str(f, 'munId'));
    return { ok: true, message: 'Delegate added and emailed.' };
  });
}
export async function broadcastAction(_: ActionState, f: FormData): Promise<ActionState> {
  return run(async () => { await broadcast(await requireActor(), str(f, 'munId'), str(f, 'body')); re(str(f, 'munId')); return { ok: true, message: 'Sent to every confirmed delegate.' }; });
}
export async function messageDelegateAction(_: ActionState, f: FormData): Promise<ActionState> {
  return run(async () => { await messageDelegate(await requireActor(), str(f, 'seatId'), str(f, 'body')); re(str(f, 'munId')); return { ok: true, message: 'Sent.' }; });
}
export async function codeAction(_: ActionState, f: FormData): Promise<ActionState> {
  return run(async () => {
    await createReferralCode(await requireActor(), str(f, 'munId'), { code: str(f, 'code'), pctOff: num(f, 'pctOff'), maxUses: num(f, 'maxUses') });
    re(str(f, 'munId')); revalidatePath('/amb', 'layout');
    return { ok: true, message: 'Code created.' };
  });
}
export async function toggleCodeAction(codeId: string, munId: string) {
  await toggleReferralCode(await requireActor(), codeId);
  re(munId); revalidatePath('/amb', 'layout');
}
