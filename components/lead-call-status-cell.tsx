'use client';

import {useState, useTransition} from 'react';
import {loadLeadCallHistory, saveLeadCallStatus, type CallHistoryEntry} from '@/app/app/leads/offers/generator/actions';
import {CALL_STATUSES, NOTES_MAX, notesUnlocked, type CallRecord, type CallStatus} from '@/lib/lead-call-status';

const LABEL: Record<string, string> = Object.fromEntries(CALL_STATUSES);
const when = (iso: string) => new Date(iso).toLocaleString('en-US', {month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'America/New_York'});

function lastUpdate(record: CallRecord) {
  if (!record.updatedAt || !record.by) return '';
  return `Updated by ${record.by} · ${when(record.updatedAt)}`;
}

// Every saved version of this lead's status and notes (kept even if a note is later cleared).
function CallHistory({offer, leadId, business}: {offer: string; leadId: string; business: string}) {
  const [entries, setEntries] = useState<CallHistoryEntry[] | null>(null);
  const [error, setError] = useState('');
  const [pending, start] = useTransition();
  return <details className="text-xs" onToggle={e => {
    if (!(e.currentTarget as HTMLDetailsElement).open) return;
    start(async () => { const r = await loadLeadCallHistory({offer, leadId}); if (r.ok) { setEntries(r.entries); setError(''); } else setError(r.error); });
  }}>
    <summary className="cursor-pointer text-cyan-300" aria-label={`History for ${business}`}>History</summary>
    {pending && <p className="muted mt-1">Loading…</p>}
    {error && <p role="alert" className="mt-1 text-red-300">{error}</p>}
    {entries && (entries.length === 0 ? <p className="muted mt-1">No saved versions yet.</p> :
      <ol className="mt-2 max-h-56 space-y-2 overflow-y-auto border-l border-[#2c4350] pl-3">
        {entries.map((h, i) => <li key={i}>
          <p className="muted">{when(h.at)} · {h.by}{h.action === 'deleted' ? ' · deleted' : ''}</p>
          <p className="font-medium">{LABEL[h.status] ?? h.status}</p>
          {h.notes && <p className="whitespace-pre-line leading-5">{h.notes}</p>}
        </li>)}
      </ol>)}
  </details>;
}

export default function LeadCallStatusCell({offer, leadId, business, record, onChange}: {
  offer: string; leadId: string; business: string; record: CallRecord; onChange: (next: CallRecord) => void;
}) {
  const [draft, setDraft] = useState(record.notes);
  const [message, setMessage] = useState('');
  const [pending, start] = useTransition();
  const unlocked = notesUnlocked(record.status);

  function save(status: CallStatus, notes: string) {
    const previous = record;
    onChange({...record, status, notes});
    setMessage('Saving…');
    start(async () => {
      const result = await saveLeadCallStatus({offer, leadId, status, notes});
      if (result.ok) { onChange({status, notes, updatedAt: result.updatedAt, by: 'you'}); setMessage('Saved'); }
      else { onChange(previous); setDraft(previous.notes); setMessage(result.error); }
    });
  }

  return <div className="grid min-w-48 gap-2">
    <select aria-label={`Call status for ${business}`} value={record.status} disabled={pending}
      onChange={e => save(e.target.value as CallStatus, draft.trim())}
      className="rounded-lg border border-[#34505c] bg-transparent px-2 py-1.5 text-sm">
      {CALL_STATUSES.map(([value, label]) => <option key={value} value={value} className="bg-[#0f1b24]">{label}</option>)}
    </select>
    <textarea aria-label={`Call notes for ${business}`} rows={3} maxLength={NOTES_MAX} value={draft}
      disabled={!unlocked}
      placeholder={unlocked ? 'Notes from the call: what to change, who to ask for, when to call back' : 'Pick a status to add notes'}
      onChange={e => setDraft(e.target.value)}
      onBlur={() => { if (unlocked && draft.trim() !== record.notes) save(record.status, draft.trim()); }}
      className="rounded-lg border border-[#34505c] bg-transparent px-2 py-1.5 text-xs leading-5 disabled:cursor-not-allowed disabled:opacity-50"/>
    <p className="muted min-h-4 text-xs" role="status">{message || lastUpdate(record)}</p>
    {record.updatedAt && <CallHistory offer={offer} leadId={leadId} business={business}/>}
  </div>;
}
