'use client';

import {useMemo, useState} from 'react';
import {Download, Search} from 'lucide-react';
import {parseCsv} from '@/lib/csv';
import {offerLabels, offerPricing, type Offer} from '@/lib/offer-leads';

type EventMetrics = {
  as_of: string;
  through: string;
  target: number;
  candidates: number;
  listed_venues: number;
  listed_organizers: number;
  public_fetches: number;
  successful_fetches: number;
  paid_api_calls: number;
  by_source: Record<string, number>;
};

type Files = {
  offer: Offer;
  queue: string;
  prompt: string;
  ready: string;
  routes: string;
  eventIntake: string;
  eventInstructions: string;
  eventMetrics: EventMetrics | null;
};
const toRecords = (source: string) => {
  const [header = [], ...rows] = parseCsv(source);
  return rows.map(row => Object.fromEntries(header.map((name, i) => [name, row[i] ?? ''])));
};

function download(content: string, filename: string) {
  const url = URL.createObjectURL(new Blob([content], {type: 'text/plain;charset=utf-8'}));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function LeadGenerator({files}: {files: Files[]}) {
  const [offer, setOffer] = useState<Offer>('missed_call_recovery');
  const [view, setView] = useState<'ready'|'queue'|'events'>('ready');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  const [after, setAfter] = useState('');
  const [size, setSize] = useState(25);
  const current = files.find(file => file.offer === offer)!;
  const queueRows = useMemo(() => toRecords(current.queue), [current.queue]);
  const start = after ? queueRows.findIndex(row => row.lead_id === after) + 1 : 0;
  const batch = queueRows.slice(start, start + size);
  const routes = useMemo(() => new Map(toRecords(current.routes).map(row => [row.lead_id, row])), [current.routes]);
  const batchIds = new Set(batch.map(row => row.lead_id));
  const batchCsv = (source: string) => {
    const [header, ...rows] = parseCsv(source);
    if (!header) return '';
    const id = header.indexOf('lead_id');
    return [header, ...rows.filter(row => batchIds.has(row[id]))]
      .map(row => row.map(value => '"' + value.replaceAll('"', '""') + '"').join(',')).join('\n') + '\n';
  };
  const batchPrompt = batch.length ? current.prompt.replace(/Process only the .*?First five dry-run IDs: [^\n]+/,
    `Process only the ${batch.length} attached IDs in file order. First ID ${batch[0].lead_id}. Last ID ${batch.at(-1)!.lead_id}. Dry-run IDs: ${batch.slice(0,5).map(row => row.lead_id).join(', ')}.`) : '';
  const metrics = current.eventMetrics;
  const records = useMemo(() => toRecords({ready: current.ready, queue: current.queue, events: current.eventIntake}[view]), [current, view]);
  const searchTerm = search.trim().toLowerCase();
  const filtered = records.filter(row => {
    const fields = view === 'events'
      ? [row.title, row.organizer, row.venue, row.source]
      : [row.business_name, row.city, row.lead_id];
    return fields.some(value => value?.toLowerCase().includes(searchTerm));
  });
  const pageSize = 15;
  const visible = filtered.slice(page * pageSize, (page + 1) * pageSize);
  const reset = () => { setPage(0); setSearch(''); };

  return <main className="mx-auto max-w-6xl">
    <p className="kicker">Lead engine</p>
    <h1 className="mt-2 text-4xl font-semibold">Lead list generator</h1>
    <p className="muted mt-3 max-w-2xl text-sm">Browse the checked leads and download the exact queue and instructions your research bot needs to continue.</p>
    <nav aria-label="Business offers" className="mt-6 grid gap-3 sm:grid-cols-3">
      {files.map(file => <button type="button" key={file.offer} aria-pressed={file.offer === offer}
        onClick={() => {setOffer(file.offer);setView(file.eventMetrics ? 'events' : 'ready');setAfter('');reset();}}
        className={`panel cursor-pointer p-4 text-left ${file.offer === offer ? 'ring-1 ring-cyan-300' : ''}`}>
        <span className="font-semibold">{offerLabels[file.offer]}</span>
        <span className="muted mt-2 block text-xs">{toRecords(file.ready).length} ready · {file.eventMetrics ? `${file.eventMetrics.candidates} event candidates` : `${toRecords(file.queue).length} in research`}</span>
      </button>)}
    </nav>
    <section className="panel mt-5 p-4">
      <h2 className="font-semibold">{offerLabels[offer]}</h2>
      <p className="muted mt-1 text-xs">{offerPricing[offer]}</p>
      {view !== 'events' && <>
      <div className="mt-4 flex flex-wrap items-end gap-3">
        <label className="text-xs">Resume after<select className="panel mt-1 block p-2 text-sm" value={after} onChange={e => setAfter(e.target.value)}>
          <option value="">Start of queue</option>{queueRows.map(row => <option key={row.lead_id} value={row.lead_id}>{row.lead_id}</option>)}
        </select></label>
        <label className="text-xs">Batch size<select className="panel mt-1 block p-2 text-sm" value={size} onChange={e => setSize(Number(e.target.value))}>
          {[5,25,50,120].map(n => <option key={n}>{n}</option>)}
        </select></label>
        <p className="muted pb-2 text-xs" aria-live="polite">{batch.length} candidates in this batch</p>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <button className="btn inline-flex items-center gap-2" disabled={!batch.length} onClick={() => download(batchCsv(current.queue), `${offer}-slice.csv`)}><Download size={15}/> Candidate CSV</button>
        <button className="btn" disabled={!batch.length} onClick={() => download(batchPrompt, `${offer}-instructions.txt`)}>Bot instructions</button>
        {current.routes && <button className="btn" disabled={!batch.length} onClick={() => download(batchCsv(current.routes), 'event-routes.csv')}>Instagram routes</button>}
        <button className="btn" disabled={!toRecords(current.ready).length} onClick={() => download(current.ready, `${offer}-import.csv`)}>Checked call list</button>
      </div>
      </>}
    </section>
    <section className="panel mt-5 p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2" aria-label="List view">
          {metrics && <button className="btn" aria-pressed={view === 'events'} onClick={() => {setView('events');reset();}}>Upcoming events</button>}
          <button className="btn" aria-pressed={view === 'ready'} onClick={() => {setView('ready');reset();}}>Ready to call</button>
          <button className="btn" aria-pressed={view === 'queue'} onClick={() => {setView('queue');reset();}}>Research queue</button>
        </div>
        <label className="flex items-center gap-2 rounded-lg border border-[#34505c] px-3 py-2"><Search size={16} aria-hidden="true"/><input aria-label={view === 'events' ? 'Find an event' : 'Find a business'} placeholder={view === 'events' ? 'Find an event' : 'Find a business'} value={search} onChange={e => {setSearch(e.target.value);setPage(0);}}/></label>
      </div>
      {view === 'events' && metrics && <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <div className="muted text-xs leading-5">
          <p>{metrics.candidates} of {metrics.target} event candidates · Greater Boston · Run {metrics.as_of} · Events through {metrics.through}</p>
          <p>{metrics.listed_venues} listed venues · {metrics.listed_organizers} named organizers</p>
          <p>{Object.entries(metrics.by_source).map(([source, count]) => `${count} ${source}`).join(' · ')}</p>
          <p>{metrics.successful_fetches} of {metrics.public_fetches} public page reads succeeded · {metrics.paid_api_calls} paid API calls</p>
          <p>Research queue for organizer, published business phone, and promotion-gap verification.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button className="btn" onClick={() => download(current.eventIntake, 'event-intake.csv')}>Event candidates CSV</button>
          <button className="btn" onClick={() => download(current.eventInstructions, 'event-intake-instructions.txt')}>Event verification instructions</button>
        </div>
      </div>}
      {view === 'events' ? <div className="mt-4 overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="muted"><tr><th className="p-2">Event</th><th className="p-2">Date</th><th className="p-2">Venue</th><th className="p-2">Listed organizer</th><th className="p-2">Discovery</th></tr></thead>
          <tbody>{visible.map(row => <tr key={`${row.title}-${row.venue}`} className="border-t border-[#243745]">
            <td className="p-2 font-medium"><a className="text-cyan-300 underline" href={row.event_url} target="_blank" rel="noreferrer">{row.title}</a></td>
            <td className="whitespace-nowrap p-2">{row.date}</td>
            <td className="p-2">{row.venue}</td>
            <td className="p-2">{row.organizer || 'Needs verification'}</td>
            <td className="p-2"><a className="text-cyan-300 underline" href={row.discovery_url} target="_blank" rel="noreferrer">{row.source}</a></td>
          </tr>)}</tbody>
        </table>
        {!visible.length && <p className="muted p-3 text-sm">No matching event candidates.</p>}
      </div> : <div className="mt-4 overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="muted"><tr><th className="p-2">Business</th><th className="p-2">City</th><th className="p-2">{view === 'ready' ? 'Checked phone' : 'Lead ID'}</th><th className="p-2">Identity source</th>{view === 'ready' && <th className="p-2">Call script</th>}{view === 'queue' && offer === 'event_promotion' && <th className="p-2">Instagram research</th>}</tr></thead>
          <tbody>{visible.map(row => <tr key={row.lead_id} className="border-t border-[#243745]">
            <td className="p-2 font-medium">{row.business_name}</td><td className="p-2">{row.city}</td>
            <td className="p-2">{view === 'ready' ? row.phone : row.lead_id}</td><td className="p-2">{row.identity_url.startsWith('https://') || row.identity_url.startsWith('http://') ? <a className="text-cyan-300 underline" href={row.identity_url} target="_blank" rel="noreferrer">Business source</a> : 'Pending'}</td>
            {view === 'ready' && <td className="p-2">
              <details className="min-w-32"><summary className="cursor-pointer text-cyan-300">Open call script</summary>
                {row.public_owner_name && <p className="mt-2 text-xs">
                  {row.public_owner_name} · {row.public_owner_role} · <a href={row.public_owner_source} target="_blank" rel="noreferrer" className="underline">Owner source</a>
                </p>}
                {row.phone_checked_at_et && <p className="muted mt-1 text-xs">Phone evidence checked {row.phone_checked_at_et.slice(0,16).replace('T',' ')} ET</p>}
                <p className="mt-2 max-w-sm whitespace-pre-line text-xs leading-5">{row.full_call_script || row.opener}</p>
              </details>
            </td>}
            {view === 'queue' && offer === 'event_promotion' && <td className="p-2">
              {routes.get(row.lead_id)?.instagram_link_to_check ? <a className="text-cyan-300 underline" target="_blank" rel="noreferrer" href={routes.get(row.lead_id)!.instagram_link_to_check}>Check listed account</a>
              : routes.has(row.lead_id) ? <a className="text-cyan-300 underline" target="_blank" rel="noreferrer" href={routes.get(row.lead_id)!.exact_lookup_if_no_handle}>Find venue account</a> : 'Pending'}
            </td>}
          </tr>)}</tbody>
        </table>
        {!visible.length && <p className="muted p-3 text-sm">{search ? 'No matches.' : 'No verified leads for this offer yet. Open the research queue to see candidates.'}</p>}
      </div>}
      <div className="muted mt-4 flex flex-wrap items-center gap-3 text-xs">
        <span>{visible.length ? page * pageSize + 1 : 0}–{page * pageSize + visible.length} of {filtered.length}</span>
        <button className="btn" disabled={!page} onClick={() => setPage(page-1)}>Previous</button>
        <button className="btn" disabled={(page+1)*pageSize >= filtered.length} onClick={() => setPage(page+1)}>Next</button>
      </div>
    </section>
  </main>;
}
