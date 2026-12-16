import { tokenStore } from './storage';

/** Set EXPO_PUBLIC_API_URL to the deployed site (for example https://tds.example.com). */
export const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:3100').replace(/\/$/, '');

export class ApiError extends Error { constructor(message: string, public code: string, public status: number) { super(message); } }

let token: string | null = null;
export const setToken = (t: string | null) => { token = t; };

export async function api<T>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_URL}/api/v1/${path}`, {
      method: init.method ?? (init.body ? 'POST' : 'GET'),
      headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
      body: init.body ? JSON.stringify(init.body) : undefined,
    });
  } catch {
    throw new ApiError('You seem to be offline. Check your connection and try again.', 'offline', 0);
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(data?.error?.message ?? 'Something went wrong.', data?.error?.code ?? 'error', res.status);
  return data as T;
}
export { tokenStore };

export type Mun = {
  id: string; slug: string; name: string; tagline: string | null; city: string; venue: string | null; startsOn: string; endsOn: string; fee: number; accent: string;
  modes: ('individual' | 'delegation')[]; seatsLeft: number; seatsTotal: number; committees: string[]; rating: { avg: number; n: number } | null; registrationOpen: boolean;
};
export type MunDetail = Omit<Mun, 'committees'> & {
  about: string | null; host?: string; saved: boolean; delegationMin: number; delegationMax: number;
  committees: { id: string; code: string; name: string; topic: string | null; seats: number; free: number }[];
  schedule: { id: string; day: number; startsAt: string | null; title: string; details?: string | null }[];
  reviews: { id: string; stars: number; body: string; name: string; createdAt: string }[];
};
export type Pass = {
  id: string; code: string | null; qr: string | null; name: string; committee: string | null; committeeName: string | null; portfolio: string | null; delegation: string | null;
  checkedInAt: string | null; isPast: boolean; mun: { id: string; slug: string; name: string; city: string; venue: string | null; startsOn: string; endsOn: string; accent: string };
};
export type User = { id: string; name: string; role: 'delegate' | 'host' | 'ambassador' | 'admin'; email: string; phone?: string | null; institution?: string | null; city?: string | null };
export type Thread = { id: string; kind: string; title: string; last: string | null; lastAt: string; unread: boolean };
export type Message = { id: string; body: string; createdAt: string; sender: string | null; senderRole: string | null; mine: boolean };
export type Notification = { id: string; kind: string; title: string; body: string | null; link: string | null; readAt: string | null; createdAt: string };
export type Payment = { id: string; mun: string; slug: string; amount: number; status: string; method: string; receiptNo: string | null; createdAt: string };
