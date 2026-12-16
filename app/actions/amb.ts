'use server';
import { revalidatePath } from 'next/cache';
import { ambassadorRegisterMun } from '@/server/services/muns';
import { requireActor } from '@/lib/auth';
import { run, str, num, type ActionState } from '@/lib/action';

export async function ambRegisterAction(_: ActionState, f: FormData): Promise<ActionState> {
  return run(async () => {
    const r = await ambassadorRegisterMun(await requireActor(['ambassador']), { munName: str(f, 'munName'), city: str(f, 'city'), startsOn: str(f, 'startsOn'), endsOn: str(f, 'endsOn'), hostName: str(f, 'hostName'), hostEmail: str(f, 'hostEmail'), hostPhone: str(f, 'hostPhone') || undefined, ambPct: num(f, 'ambPct') });
    revalidatePath('/amb', 'layout');
    return { ok: true, message: `${r.mun.name} is registered. ${str(f, 'hostName')} got an email to finish the details.` };
  });
}
