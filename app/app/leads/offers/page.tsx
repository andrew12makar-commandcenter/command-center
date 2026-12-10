import Link from 'next/link';
import {triageStagedRow} from '../actions';
import {CALL_LIST_OFFERS,offerLabels,offerPricing,type CallListOffer} from '@/lib/offer-leads';
import {loadOfferRows,type OfferListItem} from '@/lib/offer-leads-server';

type Params={offer?:string;show?:string;err?:string};
const safeUrl=(v:string|null)=>{try{const u=new URL(v||'');return ['http:','https:'].includes(u.protocol)?u.toString():null;}catch{return null;}};

function Row({x,here}:{x:OfferListItem;here:string}){
 const r=x.row;
 const hidden=<><input type="hidden" name="row_id" value={x.id}/><input type="hidden" name="return_to" value={here}/></>;
 const tierClass=r.tier==='A'?'border-emerald-600 text-emerald-200':r.tier==='B'?'border-cyan-700 text-cyan-200':'border-amber-700 text-amber-200';
 return <article id={'row-'+x.id} className="panel scroll-mt-6 p-4">
  <div className="flex flex-wrap items-start justify-between gap-3">
   <div className="min-w-0">
    <h3 className="text-base font-semibold">{x.name||'Missing name'} <span className="muted text-xs">{r.leadId}</span></h3>
    <p className="muted text-xs">{[x.city,typeof x.raw.state==='string'?x.raw.state:null].filter(Boolean).join(', ')} · {r.timezone||'time zone unknown'} · call {r.callWindowEt||'window unknown'} ET</p>
   </div>
   <div className="flex items-center gap-2 text-xs">
    <span className={'rounded-full border px-2 py-0.5 font-semibold '+tierClass}>{r.tier==='review'?'Needs review':'Tier '+r.tier}</span>
    {r.botScore!==null&&<span className="muted">bot score {r.botScore}/10</span>}
    {x.triage!=='review_needed'&&<span className="rounded-full border border-[#34505c] px-2 text-[#b8cbd3]">{x.triage}</span>}
   </div>
  </div>
  <p className="mt-2 text-sm">{r.phone&&r.phoneVerified?<a className="font-semibold text-cyan-300 underline" href={'tel:'+r.phone.replace(/[^\d+]/g,'')}>{r.phone}</a>:<span className="text-amber-200">{r.phone?r.phone+' (unverified)':'No phone'}</span>}
   {r.phoneSourceUrl&&<> · <a className="text-xs text-cyan-300 underline" href={r.phoneSourceUrl} target="_blank" rel="noopener noreferrer">phone source ↗</a></>}</p>
  {(()=>{const t=(k:string)=>typeof x.raw[k]==='string'?String(x.raw[k]).trim():'';
   const level=t('phoneverification'),gov=t('governmentrecord'),fb=safeUrl(t('facebook')),corr=t('phonecorroboration');
   return (level||gov||fb)?<p className="muted mt-1 text-xs">{level&&<>Phone check: {level==='first_party_page'?'seen on the business\'s own page':level==='two_sources'?'two independent sources':'one open-data record (confirm on the call)'}{corr&&<> ({corr})</>}</>}
    {gov&&<> · Government record: {gov}</>}{fb&&<> · <a className="text-cyan-300 underline" href={fb} target="_blank" rel="noopener noreferrer">Facebook ↗</a></>}</p>:null;})()}
  {r.event&&<p className="mt-1 text-sm"><strong>{r.event.name||'Event'}</strong> · {r.event.weekday} {r.event.date} · {r.event.daysUntil===null?'date unknown':r.event.daysUntil<0?'past':r.event.daysUntil+' days away'}
   {safeUrl(r.event.ticketUrl)&&<> · <a className="text-cyan-300 underline" href={r.event.ticketUrl!} target="_blank" rel="noopener noreferrer">tickets ↗</a></>}</p>}
  {(r.bookingTool||r.pricePath||r.existingTools)&&<p className="muted mt-1 text-xs">{r.bookingTool&&<>Booking tool: {r.bookingTool} · </>}{r.pricePath&&<>Price path: {r.pricePath} · </>}{r.existingTools&&<>Tools seen: {r.existingTools}</>}</p>}
  <ul className="mt-2 space-y-1 text-xs">{r.needs.map((n,i)=><li key={i}><strong>{n.label}:</strong> “{n.quote}” <a className="text-cyan-300 underline" href={n.url} target="_blank" rel="noopener noreferrer">source ↗</a></li>)}
   {r.needs.length===0&&<li className="text-amber-200">No need is backed by a quote and source.</li>}</ul>
  {typeof x.raw.fullcallscript === 'string' && x.raw.fullcallscript && <details className="mt-3 rounded-lg border border-[#2b4350] p-3 text-sm">
    <summary className="cursor-pointer font-semibold text-cyan-300">Full call script</summary>
    {typeof x.raw.publicownername === 'string' && x.raw.publicownername && <p className="mt-2 text-xs">{x.raw.publicownername}{safeUrl(typeof x.raw.publicownersource === 'string' ? x.raw.publicownersource : null) && <> · <a className="underline" href={String(x.raw.publicownersource)} target="_blank" rel="noreferrer">Owner source</a></>}</p>}
    <p className="mt-2 whitespace-pre-line">{x.raw.fullcallscript}</p>
  </details>}
  {r.opener&&<p className="mt-2 rounded-lg border border-[#2b4350] p-2 text-sm"><span className="muted text-xs">Opener: </span>{r.opener}</p>}
  {r.ownerQuestion&&<p className="mt-1 text-xs"><span className="muted">Ask: </span>{r.ownerQuestion}</p>}
  {r.problems.length>0&&<ul role="note" className="mt-2 list-disc rounded-lg border border-amber-700/50 bg-amber-950/20 p-2 pl-6 text-xs text-amber-100">{r.problems.map((p,i)=><li key={i}>{p}</li>)}</ul>}
  {x.disqualificationReason&&<p className="muted mt-1 text-xs">Reason: {x.disqualificationReason}</p>}
  <div className="mt-3 flex flex-wrap items-center gap-3 text-xs">
   {x.triage!=='shortlisted'&&x.triage!=='disqualified'&&<form action={triageStagedRow}>{hidden}<button className="btn !px-3 !py-1.5 text-xs" name="triage" value="shortlist">Shortlist</button></form>}
   {x.triage!=='held'&&x.triage!=='disqualified'&&<form action={triageStagedRow}>{hidden}<button className="text-[#a8bfcb] underline" name="triage" value="hold">Hold</button></form>}
   {x.triage!=='disqualified'&&<form action={triageStagedRow}>{hidden}<input type="hidden" name="disqualification_reason" value="Do not contact: marked from the offer call list"/>
    <button className="text-rose-300 underline" name="triage" value="disqualify">Do not contact</button></form>}
   {x.triage!=='review_needed'&&<form action={triageStagedRow}>{hidden}<button className="text-cyan-300 underline" name="triage" value="restore">Restore</button></form>}
   <Link className="text-cyan-300 underline" href={'/app/leads/import?status=all#row-'+x.id}>Open in review queue (import to CRM after a conversation)</Link>
  </div>
 </article>;
}

export default async function OffersPage({searchParams}:{searchParams:Promise<Params>}){
 const p=await searchParams;
 const offer:CallListOffer=(CALL_LIST_OFFERS as readonly string[]).includes(p.offer||'')?p.offer as CallListOffer:'missed_call_recovery';
 const show=p.show==='all'?'all':'live';
 const {items,counts}=await loadOfferRows(offer);
 const here='/app/leads/offers?offer='+offer+(show==='all'?'&show=all':'');
 const closed=(x:OfferListItem)=>['held','disqualified'].includes(x.triage);
 const callable=items.filter(x=>x.row.tier!=='review'&&!closed(x));
 const review=items.filter(x=>x.row.tier==='review'&&!x.row.event?.expired&&!closed(x));
 const expired=items.filter(x=>x.row.event?.expired&&!closed(x));
 const done=items.filter(closed);
 const tierCount=(t:string)=>items.filter(x=>x.row.tier===t&&!closed(x)).length;
 return <main className="max-w-6xl">
  <p className="kicker">Call lists</p>
  <h1 className="mt-3 text-4xl font-semibold">{offerLabels[offer]}</h1>
  <p className="muted mt-2 text-sm">{offerPricing[offer]}</p>
  <Link className="mt-3 inline-block text-sm text-cyan-300 underline" href="/app/leads/offers/generator">Open lead call lists</Link>
  <nav className="mt-5 flex flex-wrap gap-2" aria-label="Offers">{CALL_LIST_OFFERS.map(o=>
   <Link key={o} href={'/app/leads/offers?offer='+o} aria-current={o===offer?'page':undefined}
    className={'rounded-full border px-3 py-1.5 text-sm '+(o===offer?'border-cyan-400 text-cyan-200':'border-[#34505c] text-[#b8cbd3]')}>{offerLabels[o]} ({counts[o]})</Link>)}</nav>
  {p.err&&<p role="alert" className="mt-4 rounded-lg border border-rose-700/60 bg-rose-950/30 p-2 text-sm text-rose-100">{p.err}</p>}
  <section className="panel mt-5 flex flex-wrap items-center justify-between gap-3 p-4 text-sm">
   <span>Tier A <strong>{tierCount('A')}</strong> · Tier B <strong>{tierCount('B')}</strong> · needs review <strong>{review.length}</strong>{(offer as string)==='event_promotion'&&<> · past events <strong>{expired.length}</strong></>} · held or do-not-contact <strong>{done.length}</strong></span>
   <span className="flex gap-3"><a className="btn !px-3 !py-1.5 text-xs" href={'/app/leads/offers/call-sheet?offer='+offer}>Download call sheet (CSV)</a>
    <Link className="text-cyan-300 underline" href="/app/leads/import">Import a bot file</Link></span>
  </section>
  <p className="muted mt-3 text-xs">Rows come from the review queue: import each research bot&apos;s CSV there (campaign target “General research”). The tier here is recomputed from the row&apos;s evidence: a need counts only with an exact quote and a source link, and a phone only with the page it was found on. The bot&apos;s own tier and score are shown but not trusted.</p>
  {offer==='medical_services'&&<p className="mt-3 rounded-lg border border-[#2b4350] p-3 text-sm">Medical Services leads are the repo call list, not this import queue. Open lead call lists to phone them. Saving a call note needs migration 0012 applied in Supabase. Event Promotion is archived and is not a tab here.</p>}
  <h2 className="mt-6 text-lg font-semibold">Ready to call ({callable.length})</h2>
  <div className="mt-3 space-y-3">{callable.map(x=><Row key={x.id} x={x} here={here}/>)}{callable.length===0&&<p className="muted text-sm">No callable rows yet.</p>}</div>
  {review.length>0&&<><h2 className="mt-8 text-lg font-semibold">Needs review ({review.length})</h2>
   <p className="muted text-xs">Not enough verified evidence to call yet, or the row looks copied from the prompt examples.</p>
   <div className="mt-3 space-y-3">{review.map(x=><Row key={x.id} x={x} here={here}/>)}</div></>}
  {expired.length>0&&<><h2 className="mt-8 text-lg font-semibold">Past events ({expired.length})</h2>
   <p className="muted text-xs">Kept out of the call list automatically. Hold or remove them.</p>
   <div className="mt-3 space-y-3">{expired.map(x=><Row key={x.id} x={x} here={here}/>)}</div></>}
  {done.length>0&&(show==='all'?<><h2 className="mt-8 text-lg font-semibold">Held or do not contact ({done.length})</h2>
   <div className="mt-3 space-y-3">{done.map(x=><Row key={x.id} x={x} here={here}/>)}</div></>:
   <p className="mt-8 text-sm"><Link className="text-cyan-300 underline" href={'/app/leads/offers?offer='+offer+'&show=all'}>Show {done.length} held or do-not-contact rows</Link></p>)}
 </main>;
}
