import 'server-only';
import { NextResponse } from 'next/server';
import { ZodError } from 'zod';
import { AppError } from '@/server/lib/core';

/** The phone apps call these routes from their own origin in development (Expo web), so allow CORS with a bearer token. */
export const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET,POST,DELETE,OPTIONS',
  'Access-Control-Allow-Headers': 'Authorization,Content-Type',
};
export const json = (data: unknown, status = 200) => NextResponse.json(data, { status, headers: CORS });

export function apiError(e: unknown) {
  if (e instanceof AppError) return json({ error: { code: e.code, message: e.message } }, e.status);
  if (e instanceof ZodError) return json({ error: { code: 'invalid', message: e.issues[0]?.message ?? 'Check the request.' } }, 400);
  console.error(e);
  return json({ error: { code: 'server', message: 'Something went wrong on our side.' } }, 500);
}
