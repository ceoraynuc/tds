'use client';
import { useOptimistic, useTransition } from 'react';
import { attendanceAction } from '@/app/actions/host';

export function AttendanceToggle({ seatId, munId, present }: { seatId: string; munId: string; present: boolean }) {
  const [on, setOn] = useOptimistic(present);
  const [, start] = useTransition();
  return (
    <label className="switch" title={on ? 'Present' : 'Not checked in'}>
      <input type="checkbox" checked={on} onChange={(e) => { const v = e.target.checked; start(async () => { setOn(v); await attendanceAction(seatId, munId, v); }); }} />
      <span aria-hidden="true" /><span className="sr-only">Present</span>
    </label>
  );
}
