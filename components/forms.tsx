'use client';
import { useActionState, useEffect, useRef, type ReactNode } from 'react';
import { useFormStatus } from 'react-dom';
import { LoaderCircle } from 'lucide-react';

type State = { ok?: boolean; error?: string; message?: string; data?: unknown } | null;
type Action = (prev: State, fd: FormData) => Promise<State>;

export function ActionForm({ action, children, className, resetOnOk, okMessage, confirm, id }: {
  action: Action; children: ReactNode; className?: string; resetOnOk?: boolean; okMessage?: string; confirm?: string; id?: string;
}) {
  const [state, formAction] = useActionState(action, null);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => { if (state?.ok && resetOnOk) ref.current?.reset(); }, [state, resetOnOk]);
  return (
    <form ref={ref} action={formAction} className={className} id={id}
      onSubmit={confirm ? (e) => { if (!window.confirm(confirm)) e.preventDefault(); } : undefined}>
      {state?.error && <p className="form-error" role="alert">{state.error}</p>}
      {state?.ok && (state.message || okMessage) && <p className="form-ok" role="status">{state.message || okMessage}</p>}
      {children}
    </form>
  );
}

export function Submit({ children, className = 'btn btn-primary', pendingText, disabled }: { children: ReactNode; className?: string; pendingText?: string; disabled?: boolean }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className={className} disabled={pending || disabled} aria-busy={pending}>
      {pending ? <><LoaderCircle className="spin" aria-hidden="true" />{pendingText ?? children}</> : children}
    </button>
  );
}
