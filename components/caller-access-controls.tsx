'use client';

import {useActionState, useState, useTransition} from 'react';
import {addCaller, removeCaller, setCallerActive, type CallerFormState} from '@/app/app/leads/offers/callers/actions';

const START: CallerFormState = {ok: true, message: ''};

export function AddCallerForm() {
  const [state, action, pending] = useActionState(addCaller, START);
  return <form action={action} className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
    <label className="block text-sm">Name<input className="mt-2" name="name" maxLength={80} placeholder="Meghan" autoComplete="off"/></label>
    <label className="block text-sm">Login email<input className="mt-2" name="email" type="email" required maxLength={320} autoComplete="off"/></label>
    <button className="btn" type="submit" disabled={pending}>{pending ? 'Adding…' : 'Give Lead Intake access'}</button>
    {state.message && <p role="status" className={`text-sm sm:col-span-3 ${state.ok ? 'text-emerald-300' : 'text-red-300'}`}>{state.message}</p>}
  </form>;
}

export function CallerRowActions({userId, name, active}: {userId: string; name: string; active: boolean}) {
  const [pending, start] = useTransition();
  const [message, setMessage] = useState('');
  const run = (fn: () => Promise<CallerFormState>) => start(async () => { const r = await fn(); setMessage(r.ok ? '' : r.message); });
  return <div className="flex flex-wrap items-center gap-2">
    <button type="button" disabled={pending} onClick={() => run(() => setCallerActive(userId, !active))}
      className="rounded-lg border border-[#34505c] px-3 py-1.5 text-xs hover:bg-[#192d39]">{active ? 'Pause access' : 'Turn access back on'}</button>
    <button type="button" disabled={pending}
      onClick={() => { if (window.confirm(`Remove ${name}? That login will open nothing in the Command Center. Notes already saved stay.`)) run(() => removeCaller(userId)); }}
      className="rounded-lg border border-red-400/40 px-3 py-1.5 text-xs text-red-200 hover:bg-red-950/30">Remove</button>
    {message && <span role="alert" className="text-xs text-red-300">{message}</span>}
  </div>;
}
