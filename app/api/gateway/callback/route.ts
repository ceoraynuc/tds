import { handleGatewayCallback } from '@/server/services/registration';

export async function POST(req: Request) {
  const raw = await req.text();
  const r = await handleGatewayCallback(raw, req.headers.get('x-signature'));
  return Response.json(r.ok ? { ok: true } : { error: r.error }, { status: r.status });
}
