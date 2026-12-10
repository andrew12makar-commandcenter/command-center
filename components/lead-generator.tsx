'use client';

import {useMemo, useState} from 'react';
import {Download, Search} from 'lucide-react';
import {parseCsv} from '@/lib/csv';
import {offerLabels, type Offer} from '@/lib/offer-leads';
import {websiteStatusLabel} from '@/lib/medical-leads';
import {offerSetupGuides} from '@/lib/offer-setup-guides';
import {callKey, DEFAULT_CALL_STATUS, type CallRecord} from '@/lib/lead-call-status';
import LeadCallStatusCell from '@/components/lead-call-status-cell';
import {parsePeople, peopleFor, type Person} from '@/lib/lead-people';

type Files = {offer: Offer; ready: string; discovered?: string};
const NOT_CALLED: CallRecord = {status: DEFAULT_CALL_STATUS, notes: '', updatedAt: null};
const PAGE_SIZE = 15;

function download(content: string, filename: string) {
  const url = URL.createObjectURL(new Blob([content], {type: 'text/plain;charset=utf-8'}));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function PersonLine({p}: {p: Person}) {
  return <li>
    <span className="font-medium">{p.name}</span>
    {p.role && <span className="muted text-xs"> · {p.role}</span>}
    {p.source && <a className="ml-1 text-xs text-cyan-300 underline" href={p.source} target="_blank" rel="noreferrer">source</a>}
  </li>;
}

// Owners first; long staff lists (salons) fold after four names.
function AskFor({people}: {people: Person[]}) {
  if (!people.length) return <p className="muted text-xs">No name listed publicly</p>;
  const first = people.slice(0, 4), rest = people.slice(4);
  return <div className="min-w-40 text-sm">
    <ul className="space-y-1.5">{first.map(p => <PersonLine key={p.name} p={p}/>)}</ul>
    {rest.length > 0 && <details className="mt-1.5">
      <summary className="cursor-pointer text-xs text-cyan-300">+{rest.length} more</summary>
      <ul className="mt-1.5 space-y-1.5">{rest.map(p => <PersonLine key={p.name} p={p}/>)}</ul>
    </details>}
  </div>;
}

export default function LeadGenerator({files, calls: savedCalls = {}, saving = false, people: peopleCsv = ''}:
  {files: Files[]; calls?: Record<string, CallRecord>; saving?: boolean; people?: string}) {
  const listedPeople = useMemo(() => parsePeople(peopleCsv), [peopleCsv]);
  const [offer, setOffer] = useState<Offer>('missed_call_recovery');
  const [calls, setCalls] = useState(savedCalls);
  const [search, setSearch] = useState('');
  const [grade, setGrade] = useState('all');
  const [site, setSite] = useState('all');
  const [practice, setPractice] = useState('all');
  const [page, setPage] = useState(0);
  const [copyStatus, setCopyStatus] = useState('');
  const lists = useMemo(() => files.map(file => {
    const [headers = [], ...rows] = parseCsv(file.ready);
    const [dHeaders = [], ...dRows] = file.discovered ? parseCsv(file.discovered) : [];
    return {...file, leads: rows.map(row => Object.fromEntries(headers.map((key, i) => [key, row[i] ?? '']))),
      events: dRows.map(row => Object.fromEntries(dHeaders.map((key, i) => [key, row[i] ?? ''])))};
  }), [files]);
  const current = lists.find(file => file.offer === offer)!;
  const term = search.trim().toLowerCase();
  const medical = current.offer === 'medical_services';
  const filtered = current.leads.filter(row => {
    if (medical && grade !== 'all' && row.grade !== grade) return false;
    if (medical && site !== 'all' && row.website_status !== site) return false;
    if (medical && practice === 'chiropractic' && row.is_chiropractic !== 'yes') return false;
    if (medical && practice === 'other' && row.is_chiropractic === 'yes') return false;
    return [row.business_name, row.city, row.event_name, row.phone, row.category].some(value => value?.toLowerCase().includes(term));
  });
  const start = page * PAGE_SIZE;
  const visible = filtered.slice(start, start + PAGE_SIZE);

  return <main className="mx-auto max-w-6xl">
    <p className="kicker">Three-Way Scaled Business</p>
    <h1 className="mt-2 text-4xl font-semibold">Lead Intake</h1>
    <p className="muted mt-2 text-sm">Call lists for Missed-Call Recovery, Customer Retention and Medical Services, saved in the repo so they can&apos;t be lost.</p>
    <nav aria-label="Business offers" className="mt-6 grid gap-3 sm:grid-cols-3">
      {lists.map(file => <button type="button" key={file.offer} aria-pressed={file.offer === offer}
        onClick={() => {setOffer(file.offer);setSearch('');setGrade('all');setSite('all');setPractice('all');setPage(0);}}
        className={`panel cursor-pointer p-4 text-left ${file.offer === offer ? 'ring-1 ring-cyan-300' : ''}`}>
        <span className="font-semibold">{offerLabels[file.offer]}</span>
        <span className="muted mt-2 block text-xs">{file.leads.length} ready to call{file.events.length ? ` · ${file.events.length} events discovered` : ''}</span>
      </button>)}
    </nav>
    <section aria-label="ChatGPT setup guides" className="mt-4 grid items-start gap-3 sm:grid-cols-2">
      {offerSetupGuides.map(guide => <details key={guide.title} className="panel p-4 text-sm"
        onToggle={() => setCopyStatus('')}>
        <summary className="cursor-pointer font-medium">{guide.title} setup guide</summary>
        <button type="button" className="btn mt-3" onClick={async () => {
          try {
            await navigator.clipboard.writeText(guide.prompt);
            setCopyStatus(`${guide.title} prompt copied.`);
          } catch {
            setCopyStatus('Select and copy the prompt text below.');
          }
        }}>Copy prompt</button>
        <p className="muted mt-2 text-xs" role="status">
          {copyStatus.startsWith(guide.title) || copyStatus.startsWith('Select') ? copyStatus : ''}
        </p>
        <p className="mt-3 whitespace-pre-line leading-6">{guide.prompt}</p>
      </details>)}
    </section>
    <section className="panel mt-5 p-4" aria-label={offerLabels[offer]}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-semibold">{offerLabels[offer]}</h2>
        <div className="flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-2 rounded-lg border border-[#34505c] px-3 py-2">
            <Search size={16} aria-hidden="true"/>
            <input className="min-w-0" aria-label="Find a lead" placeholder="Find a lead" value={search}
              onChange={e => {setSearch(e.target.value);setPage(0);}}/>
          </label>
          {current.leads.length > 0 && <button type="button" className="btn inline-flex items-center gap-2"
            onClick={() => download(current.ready, `${offer}-import.csv`)}><Download size={15}/> Call list CSV</button>}
        </div>
      </div>
      {medical && <div className="mt-3 flex flex-wrap gap-2">
        <select aria-label="Filter by grade" className="!w-auto rounded-lg border border-[#34505c] bg-transparent px-2 py-2 text-sm" value={grade}
          onChange={e => {setGrade(e.target.value);setPage(0);}}>
          <option value="all" className="bg-[#0f1b24]">All grades</option>
          {['A', 'B', 'C'].map(value => <option key={value} value={value} className="bg-[#0f1b24]">Grade {value}</option>)}
        </select>
        <select aria-label="Filter by website status" className="!w-auto rounded-lg border border-[#34505c] bg-transparent px-2 py-2 text-sm" value={site}
          onChange={e => {setSite(e.target.value);setPage(0);}}>
          <option value="all" className="bg-[#0f1b24]">All website statuses</option>
          {Object.entries(websiteStatusLabel).map(([value, label]) => <option key={value} value={value} className="bg-[#0f1b24]">{label}</option>)}
        </select>
        <select aria-label="Filter chiropractic practices" className="!w-auto rounded-lg border border-[#34505c] bg-transparent px-2 py-2 text-sm" value={practice}
          onChange={e => {setPractice(e.target.value);setPage(0);}}>
          <option value="all" className="bg-[#0f1b24]">All practices</option>
          <option value="chiropractic" className="bg-[#0f1b24]">Chiropractic</option>
          <option value="other" className="bg-[#0f1b24]">Hide chiropractic</option>
        </select>
      </div>}
      {!saving && current.leads.length > 0 && <p className="mt-3 rounded-lg border border-amber-400/40 px-3 py-2 text-xs text-amber-200" role="note">
        Call status and notes can&apos;t be saved yet: the call-status database update (migration 0009) still needs to be applied.
      </p>}
      {visible.length ? <div className="mt-4 md:overflow-x-auto">
        {/* Phones: each lead is a stacked card (status and notes full width); md and up: the table. */}
        <table className="block w-full text-left text-sm md:table">
          <thead className="muted hidden md:table-header-group">
            <tr><th className="p-2">Business</th><th className="p-2">Checked phone</th><th className="p-2">Call script</th><th className="p-2">Call status</th><th className="p-2">Ask for</th></tr>
          </thead>
          <tbody className="block md:table-row-group">{visible.map(row => <tr key={row.lead_id} className="grid grid-cols-2 border-t border-[#243745] py-2 align-top md:table-row md:py-0">
            <td className="p-2">
              <p className="font-medium">{row.business_name}</p>
              <p className="muted mt-1 text-xs">{row.city}</p>
              {medical && <p className="muted mt-1 text-xs">
                {row.grade && <>Grade {row.grade}</>}
                {row.segment && <> · {row.segment.replaceAll('_', ' ')}</>}
                {row.website_status && <> · {websiteStatusLabel[row.website_status] ?? row.website_status}</>}
                {row.is_chiropractic === 'yes' && <> · Chiropractic</>}
              </p>}
              {medical && row.street && <p className="muted mt-1 text-xs">{row.street}{row.state ? `, ${row.state}` : ''} {row.postcode}</p>}
              {medical && /^https?:\/\//i.test(row.website) && <a className="mt-1 block break-all text-xs text-cyan-300 underline" href={row.website}
                target="_blank" rel="noreferrer">Website</a>}
              {medical && row.notes && <p className="muted mt-1 break-all text-xs">Research notes: {row.notes}</p>}
              {/^https?:\/\//i.test(row.event_url) && <a className="mt-1 block text-xs text-cyan-300 underline" href={row.event_url}
                target="_blank" rel="noreferrer">{row.event_name}</a>}
            </td>
            <td className="whitespace-nowrap p-2 text-right md:text-left">
              {row.phone ? <a className="text-cyan-300 underline" href={`tel:${row.phone.replace(/[^+\d]/g, '')}`}>{row.phone}</a> : <span className="text-amber-200">No phone</span>}
              {medical && row.phone_source && <p className="muted mt-1 text-xs font-normal">Listed in {row.phone_source}</p>}
              {medical && row.phone_conflict === 'yes' && <p className="mt-1 text-xs font-normal text-amber-200">Sources disagree on this number</p>}
              {medical && row.alt_phone && <p className="mt-1 text-xs font-normal">Also listed <a className="text-cyan-300 underline" href={`tel:${row.alt_phone.replace(/[^+\d]/g, '')}`}>{row.alt_phone}</a></p>}
              {/^https?:\/\//i.test(row.identity_url) && <a className="mt-1 block text-xs underline" href={row.identity_url}
                target="_blank" rel="noreferrer">Phone source</a>}
            </td>
            <td className="col-span-2 p-2">
              <details className="min-w-32"><summary className="cursor-pointer text-cyan-300">Open call script</summary>
                {row.public_owner_name && <p className="mt-2 text-xs">
                  {row.public_owner_name} · {row.public_owner_role} · <a href={row.public_owner_source}
                    target="_blank" rel="noreferrer" className="underline">Owner source</a>
                </p>}
                {row.phone_checked_at_et && <p className="muted mt-1 text-xs">
                  Phone evidence checked {row.phone_checked_at_et.slice(0,16).replace('T',' ')} ET
                </p>}
                <p className={`mt-2 whitespace-pre-line text-xs leading-5 ${medical ? 'max-w-xl' : 'max-w-sm'}`}>{row.full_call_script || row.opener}</p>
              </details>
            </td>
            <td className="col-span-2 p-2">
              <LeadCallStatusCell key={callKey(offer, row.lead_id)} offer={offer} leadId={row.lead_id} business={row.business_name}
                record={calls[callKey(offer, row.lead_id)] ?? NOT_CALLED}
                onChange={next => setCalls(all => ({...all, [callKey(offer, row.lead_id)]: next}))}/>
            </td>
            <td className="col-span-2 p-2">
              <p className="muted mb-1 text-[10px] font-semibold uppercase tracking-wide md:hidden">Ask for</p>
              <AskFor people={peopleFor(row, listedPeople[callKey(offer, row.lead_id)])}/>
            </td>
          </tr>)}</tbody>
        </table>
      </div> : <p className="muted mt-4 text-sm">{search.trim() ? 'No matching leads.' : 'No verified leads ready to call yet.'}</p>}
      {current.events.length > 0 && <div className="mt-6">
        <h3 className="font-semibold">Discovered upcoming events ({current.events.length})</h3>
        <p className="muted mt-1 text-xs">Found by the event discovery run. Not yet phone-verified: confirm the organizer&apos;s number before calling.</p>
        <div className="mt-3 max-h-[32rem] overflow-auto">
          <table className="w-full text-left text-sm">
            <thead className="muted"><tr><th className="p-2">Event</th><th className="p-2">Date</th><th className="p-2">Venue / organizer</th></tr></thead>
            <tbody>{current.events.filter(e => !term || [e.title, e.venue, e.organizer].some(v => v?.toLowerCase().includes(term)))
              .map((e, i) => <tr key={i} className="border-t border-[#243745] align-top">
              <td className="p-2">{/^https?:\/\//i.test(e.event_url) ? <a className="text-cyan-300 underline" href={e.event_url} target="_blank" rel="noreferrer">{e.title}</a> : e.title}</td>
              <td className="whitespace-nowrap p-2">{e.date}</td>
              <td className="p-2">{e.venue}{e.organizer && e.organizer !== e.venue ? ` · ${e.organizer}` : ''}</td>
            </tr>)}</tbody>
          </table>
        </div>
      </div>}
      {filtered.length > PAGE_SIZE && <div className="muted mt-4 flex flex-wrap items-center gap-3 text-xs">
        <span>{start + 1}–{start + visible.length} of {filtered.length}</span>
        <button type="button" className="btn" disabled={!page} onClick={() => setPage(page-1)}>Previous</button>
        <button type="button" className="btn" disabled={start + PAGE_SIZE >= filtered.length}
          onClick={() => setPage(page+1)}>Next</button>
      </div>}
    </section>
  </main>;
}
