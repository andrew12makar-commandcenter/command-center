'use client';

import {useState, useTransition} from 'react';
import {saveLeadCallStatus} from '@/app/app/leads/offers/generator/actions';
import {CALL_STATUSES, NOTES_MAX, notesUnlocked, type CallRecord, type CallStatus} from '@/lib/lead-call-status';

function lastUpdate(record: CallRecord) {
  if (!record.updatedAt || !record.by) return '';
  const when = new Date(record.updatedAt).toLocaleString('en-US', {month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'America/New_York'});
  return `Updated by ${record.by} · ${when}`;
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
  </div>;
}
