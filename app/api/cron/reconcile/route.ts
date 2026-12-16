import { reconcilePayments } from '@/server/services/registration';
import { rolloverCompleted } from '@/server/services/muns';

/** Vercel Cron calls this every 10 minutes with CRON_SECRET as a Bearer token. */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (secret && req.headers.get('authorization') !== `Bearer ${secret}`) return new Response('Unauthorized', { status: 401 });
  const r = await reconcilePayments();
  const completed = await rolloverCompleted();
  return Response.json({ ...r, completed });
}
