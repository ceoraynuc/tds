'use server';
import { revalidatePath } from 'next/cache';
import { resendInvite } from '@/server/services/registration';
import { fileComplaint, startSupport, sendMessage } from '@/server/services/comms';
import { updateProfile, changePassword, requestOtp, verifyMyPhone, submitCnic, addBankAccount } from '@/server/services/accounts';
import { markAllRead } from '@/server/services/base';
import { requireActor } from '@/lib/auth';
import { run, str, type ActionState } from '@/lib/action';
import { redirect } from 'next/navigation';

export async function resendInviteAction(_: ActionState, f: FormData): Promise<ActionState> {
  return run(async () => { await resendInvite(await requireActor(), str(f, 'seatId')); revalidatePath('/me/delegations'); return { ok: true, message: 'Invite sent again.' }; });
}
export async function complaintAction(_: ActionState, f: FormData): Promise<ActionState> {
  return run(async () => {
    await fileComplaint(await requireActor(), { munId: str(f, 'munId') || null, subject: str(f, 'subject'), details: str(f, 'details') });
    revalidatePath('/me/complaints');
    return { ok: true, message: 'Filed. Our team replies in your inbox, usually within two working days.' };
  });
}
export async function supportAction(_: ActionState, f: FormData): Promise<ActionState> {
  let id = '';
  const r = await run(async () => { id = await startSupport(await requireActor(), str(f, "title"), str(f, "body")); });
  if (r?.error) return r;
  redirect(`/inbox/${id}`);
}
export async function sendMessageAction(_: ActionState, f: FormData): Promise<ActionState> {
  return run(async () => { await sendMessage(await requireActor(), str(f, 'threadId'), str(f, 'body')); revalidatePath(`/inbox/${str(f, 'threadId')}`); });
}
export async function markAllReadAction() {
  await markAllRead(await requireActor());
  revalidatePath('/notifications');
}
export async function profileAction(_: ActionState, f: FormData): Promise<ActionState> {
  return run(async () => {
    await updateProfile(await requireActor(), { name: str(f, 'name'), institution: str(f, 'institution'), city: str(f, 'city'), notifPrefs: { reminders: f.get('reminders') === 'on', receipts: f.get('receipts') === 'on', messages: f.get('messages') === 'on' } });
    revalidatePath('/settings');
    return { ok: true, message: 'Saved.' };
  });
}
export async function passwordAction(_: ActionState, f: FormData): Promise<ActionState> {
  return run(async () => { await changePassword(await requireActor(), String(f.get('current') ?? ''), String(f.get('next') ?? '')); return { ok: true, message: 'Password changed.' }; });
}
export async function phoneCodeAction(_: ActionState, f: FormData): Promise<ActionState> {
  return run(async () => { const a = await requireActor(); await requestOtp(str(f, 'phone'), 'verify_phone', a.id); return { ok: true, data: { phone: str(f, 'phone') }, message: 'Code sent. In this demo build codes are written to the server log.' }; });
}
export async function phoneVerifyAction(_: ActionState, f: FormData): Promise<ActionState> {
  return run(async () => { await verifyMyPhone(await requireActor(), str(f, 'phone'), str(f, 'code')); revalidatePath('/settings'); revalidatePath('/host/verify'); return { ok: true, message: 'Phone verified.' }; });
}
export async function cnicAction(_: ActionState, f: FormData): Promise<ActionState> {
  return run(async () => { await submitCnic(await requireActor(), str(f, 'cnic')); revalidatePath('/host/verify'); revalidatePath('/amb/verify'); return { ok: true, message: 'Submitted. Our team checks it within a working day.' }; });
}
export async function bankAction(_: ActionState, f: FormData): Promise<ActionState> {
  return run(async () => { await addBankAccount(await requireActor(), { bankName: str(f, 'bankName'), title: str(f, 'title'), iban: str(f, 'iban') }); revalidatePath('/host/verify'); revalidatePath('/amb/verify'); return { ok: true, message: 'Bank account saved.' }; });
}
