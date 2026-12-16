import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { api, setToken, tokenStore, type User } from './api';

type Me = { user: User; unread: { notifications: number; messages: number }; isTeam: boolean };
type Auth = { me: Me | null; ready: boolean; signIn: (email: string, password: string) => Promise<void>; signOut: () => Promise<void>; refresh: () => Promise<void> };
const Ctx = createContext<Auth>(null as unknown as Auth);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [me, setMe] = useState<Me | null>(null);
  const [ready, setReady] = useState(false);
  const refresh = useCallback(async () => {
    try { setMe(await api<Me>('me')); } catch { setMe(null); }
  }, []);
  useEffect(() => {
    (async () => {
      const t = await tokenStore.get();
      if (t) { setToken(t); await refresh(); }
      setReady(true);
    })();
  }, [refresh]);
  const signIn = useCallback(async (email: string, password: string) => {
    const r = await api<{ token: string }>('auth/login', { body: { email, password } });
    setToken(r.token); await tokenStore.set(r.token); await refresh();
  }, [refresh]);
  const signOut = useCallback(async () => {
    await api('auth/logout', { method: 'POST' }).catch(() => {});
    setToken(null); await tokenStore.clear(); setMe(null);
  }, []);
  return <Ctx.Provider value={{ me, ready, signIn, signOut, refresh }}>{children}</Ctx.Provider>;
}
export const useAuth = () => useContext(Ctx);
