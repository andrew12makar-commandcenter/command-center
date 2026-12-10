// Call lists (Missed-Call Recovery, Customer Retention, Medical Services).
// Event Promotion remains a known offer so archived rows and saved call notes
// still validate. It is not on the Lead Intake cards. See archive/event-promotion/README.md.
// Rows arrive through the existing CSV import; every CSV column is kept in raw_data
// under its normalized header (lowercase, letters and digits only), so
// "need_1_quote" is stored as "need1quote".
// Deterministic and evidence-only: the research bot's own tier and score are
// recorded but never trusted. A need counts only with a quote and a source URL.
// Event-promotion rows are held automatically once the event date has passed.

/** Cards and pages a caller sees. Event Promotion is archived, not listed. */
export const CALL_LIST_OFFERS=['missed_call_recovery','customer_retention','medical_services'] as const;
export type CallListOffer=typeof CALL_LIST_OFFERS[number];
export const ARCHIVED_OFFERS=['event_promotion'] as const;
export const OFFERS=[...CALL_LIST_OFFERS,...ARCHIVED_OFFERS] as const;
export type Offer=typeof OFFERS[number];
export const offerLabels:Record<Offer,string>={
 missed_call_recovery:'Missed-Call Recovery',customer_retention:'Customer Retention',medical_services:'Medical Services',event_promotion:'Event Promotion'};
export const offerPricing:Record<Offer,string>={
 missed_call_recovery:'$750 new line · $500 configure existing system · phone/text costs quoted separately',
 customer_retention:'$500 build from existing tool · $750 build from scratch',
 medical_services:'Mobile-friendly practice site. No price is printed on this list — confirm it before you quote.',
 event_promotion:'$1,000 one event page · ads, ticket fees and updates extra'};
export type Tier='A'|'B'|'review';
export type OfferRow={
 offer:Offer;rejected:string|null;leadId:string|null;tier:Tier;botTier:string|null;botScore:number|null;
 needs:{label:string;quote:string;url:string}[];phoneVerified:boolean;
 phone:string|null;phoneSourceUrl:string|null;callWindowEt:string|null;timezone:string|null;
 opener:string|null;ownerQuestion:string|null;
 event:{name:string|null;date:string|null;weekday:string|null;daysUntil:number|null;expired:boolean;tooSoon:boolean;ticketUrl:string|null}|null;
 bookingTool:string|null;pricePath:string|null;existingTools:string|null;
 problems:string[];
};

type Raw=Record<string,unknown>|null|undefined;
const EMPTY=/^(|unknown|unverified|none_found|n\/a|na|none)$/i;
function val(raw:Raw,key:string):string|null{
 const v=raw?.[key];
 if(typeof v!=='string')return null;
 const t=v.trim();
 return EMPTY.test(t)?null:t;
}
function httpUrl(v:string|null):string|null{
 if(!v)return null;
 try{const u=new URL(v);return ['http:','https:'].includes(u.protocol)?u.toString():null;}catch{return null;}
}
/** The offer a staged row was researched for, from its CSV "offer" column. */
export function offerOf(raw:Raw):Offer|null{
 const v=(val(raw,'offer')||'').toLowerCase().replace(/[^a-z_]/g,'');
 return (OFFERS as readonly string[]).includes(v)?v as Offer:null;
}
// Values the prompts use as fake examples. Seeing them means a bot copied the template.
const EXAMPLE=/\.test\b|\(\d{3}\)\s*555-01\d\d|\b555-01\d\d\b|example\.(com|org)/i;
/** How a verification bot confirmed an open-data business online in its own run. */
export const IDENTITY_CHECKS=['website_match','booking_profile_match','phone_search_match','facebook_phone_match','directory_match','instagram_profile_match'];
/** Confirmations that show the business exists but not that the business itself publishes the details: Tier B at most. */
const THIRD_PARTY_IDENTITY=['directory_match','phone_search_match'];
const WEEKDAYS=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];

function isoDay(v:string|null):Date|null{
 if(!v||!/^\d{4}-\d{2}-\d{2}$/.test(v))return null;
 const d=new Date(v+'T00:00:00Z');
 return Number.isNaN(d.getTime())||d.toISOString().slice(0,10)!==v?null:d;
}
/** Calendar date in America/New_York, where Andrew works. */
export function easternToday(now:Date):Date{
 const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit'}).format(now);
 return new Date(parts+'T00:00:00Z');
}

export function evaluateOfferRow(raw:Raw,now:Date=new Date()):OfferRow|null{
 const offer=offerOf(raw);
 if(!offer)return null;
 const problems:string[]=[];
 const needs:OfferRow['needs']=[];
 for(const n of ['1','2']){
  const label=val(raw,'need'+n),quote=val(raw,'need'+n+'quote'),url=httpUrl(val(raw,'need'+n+'url'));
  if(label&&quote&&url)needs.push({label,quote:quote.slice(0,300),url});
  else if(label&&(!quote||!url))problems.push('Need '+n+' ("'+label.slice(0,60)+'") has no '+(!quote?'quote':'source URL')+', so it does not count.');
  if(quote&&quote.split(/\s+/).length>40)problems.push('Need '+n+' quote is over 40 words; a quote should be short and exact.');
 }
 const phone=val(raw,'phone'),phoneSourceUrl=httpUrl(val(raw,'phonesourceurl'));
 const tenDigits=Boolean(phone&&phone.replace(/\D/g,'').length>=10);
 // Levels: first_party_page (phone seen on the business's own page), two_sources
 // (open-data record plus an independent match such as OpenStreetMap or a city license),
 // dataset_only (one open-data record). Only the first two can make Tier A.
 const level=(val(raw,'phoneverification')||'').toLowerCase();
 const phoneVerified=tenDigits&&(Boolean(phoneSourceUrl)||level==='two_sources'||level==='first_party_page');
 const phoneDialable=tenDigits&&(phoneVerified||level==='dataset_only');
 if(phone&&!phoneSourceUrl&&!level)problems.push('Phone has no source page, so it is not verified.');
 if(level==='dataset_only'&&!phoneSourceUrl)problems.push('Phone comes from one open-data record only; confirm it on the call.');
 if(val(raw,'phoneconflict')==='yes')problems.push('Sources disagree on the phone number; confirm before dialing.');
 const allText=Object.values(raw||{}).filter((v):v is string=>typeof v==='string').join(' ');
 if(EXAMPLE.test(allText))problems.push('Contains the prompt\'s fake example values (.test domain or 555-01xx number). Treat the whole row as unreliable.');

 let event:OfferRow['event']=null;
 if(offer==='event_promotion'){
  const date=val(raw,'eventdate'),weekday=val(raw,'eventweekday');
  const d=isoDay(date);
  const today=easternToday(now);
  const daysUntil=d?Math.round((d.getTime()-today.getTime())/86400000):null;
  if(!d)problems.push('Event date is missing or not YYYY-MM-DD.');
  if(d&&weekday&&WEEKDAYS[d.getUTCDay()].toLowerCase()!==weekday.toLowerCase())
   problems.push('Weekday "'+weekday+'" does not match '+date+' (a '+WEEKDAYS[d.getUTCDay()]+'). The year may be wrong.');
  const claimed=Number(val(raw,'daysuntil'));
  if(daysUntil!==null&&Number.isFinite(claimed)&&Math.abs(claimed-daysUntil)>1)
   problems.push('Bot said '+claimed+' days until the event; it is '+daysUntil+'.');
  const expired=daysUntil!==null&&daysUntil<0;
  if(expired)problems.push('Event date has passed. Held automatically.');
  event={name:val(raw,'eventname'),date,weekday,daysUntil,expired,tooSoon:daysUntil!==null&&daysUntil>=0&&daysUntil<14,
   ticketUrl:httpUrl(val(raw,'ticketurl'))};
 }

 // Evidence the open-data generator wrote ("data: …") is a lead, not a confirmation:
 // Tier A needs both needs confirmed in the verification run (a quote or "observed:").
 const dataOnly=needs.filter(n=>/^data:/i.test(n.quote)).length;
 if(dataOnly)problems.push(dataOnly+' need(s) still rest on open data only, not on a page checked in verification.');
 const eventOk=!event||(!event.expired&&event.daysUntil!==null&&event.daysUntil>=14&&!problems.some(p=>p.startsWith('Weekday')));
 const copied=problems.some(p=>p.startsWith('Contains the prompt'));
 const reachable=phoneDialable||(offer==='event_promotion'&&Boolean(val(raw,'email')));
 const rejected=val(raw,'rejectreason');
 // Rows from the open-data candidate lists must pass the verification pass first.
 const fromOpenData=val(raw,'sourcetype')==='overture';
 const notKept=fromOpenData&&val(raw,'verifystatus')!=='kept'&&!rejected;
 if(notKept)problems.push('Candidate from open data that has not been verified yet. Run the verification bot first.');
 // A kept open-data row must name the online confirmation the bot found in its run (v2 kept rows on data alone).
 const identity=(val(raw,'identitycheck')||'').toLowerCase();
 const unconfirmed=fromOpenData&&!notKept&&!rejected&&!(IDENTITY_CHECKS.includes(identity)&&httpUrl(val(raw,'identityurl')));
 if(unconfirmed)problems.push('Kept without an online confirmation (identity_check and identity_url). Treat as unverified.');
 const unverifiedCandidate=notKept||unconfirmed;
 if(rejected)problems.push('Rejected in verification: '+rejected+'.');
 // Tier B needs at least one need confirmed in verification: generator "data:" needs alone don't count.
 const confirmedNeeds=needs.length-dataOnly;
 if(needs.length&&!confirmedNeeds)problems.push('Every need rests on open data only; nothing was confirmed on a page.');
 const thirdParty=fromOpenData&&THIRD_PARTY_IDENTITY.includes(identity);
 const prepared = val(raw,'notes')?.includes('[three-offer-v5]')
  || needs.some(n=>['Phone follow-up discovery signal','Repeat-visit discovery signal','Confirmed upcoming paid event'].includes(n.label));
 const pendingMorningCheck = prepared && (val(raw,'morningcheck')!=='PASS' || val(raw,'nextaction')!=='call' || (offer==='event_promotion'&&!eventOk));
 if(pendingMorningCheck)problems.push('Keep this lead out of the call sheet until it passes the morning check.');
 const eventDiscovery = offer === 'event_promotion' && needs.some(n => ['Downloadable registration form','Sponsor or vendor details by request','Event details pending'].includes(n.label));
 const tier:Tier=copied||rejected||unverifiedCandidate||pendingMorningCheck||(event?.expired)?'review':
  needs.length>=2&&dataOnly===0&&phoneVerified&&eventOk&&!thirdParty&&!eventDiscovery?'A':
  confirmedNeeds>=1&&reachable&&(!event||!event.expired)?'B':'review';
 const botTier=val(raw,'tier');
 if(botTier&&['A','B'].includes(botTier.toUpperCase())&&botTier.toUpperCase()!==tier)
  problems.push('Bot claimed Tier '+botTier.toUpperCase()+'; the evidence supports '+(tier==='review'?'review only':'Tier '+tier)+'.');
 const botScore=Number(val(raw,'score'));
 return {offer,rejected,leadId:val(raw,'leadid'),tier,botTier,botScore:Number.isFinite(botScore)?botScore:null,
  needs,phoneVerified,phone,phoneSourceUrl,callWindowEt:val(raw,'bestcallwindowet'),timezone:val(raw,'timezone'),
  opener:val(raw,'opener'),ownerQuestion:val(raw,'ownerquestion'),event,
  bookingTool:val(raw,'bookingtool'),pricePath:val(raw,'pricepath'),existingTools:val(raw,'existingtoolsseen'),problems};
}

const tierRank:Record<Tier,number>={A:0,B:1,review:2};
/** Call order: tier, then earliest call window (ET), then bot score, then soonest event. */
export function compareOfferRows(a:OfferRow,b:OfferRow):number{
 const start=(r:OfferRow)=>{const m=r.callWindowEt?.match(/^(\d{1,2}):(\d{2})/);return m?Number(m[1])*60+Number(m[2]):24*60;};
 return tierRank[a.tier]-tierRank[b.tier]||start(a)-start(b)||(b.botScore??0)-(a.botScore??0)||
  (a.event?.daysUntil??9999)-(b.event?.daysUntil??9999);
}

const CALL_SHEET_HEADER=['call_order','lead_id','offer','tier','business_name','city','state','timezone','call_window_et','phone','phone_check','phone_source_url','contact_name','opener','owner_question','price_to_quote','event_date','days_until','problems','attempt_1_time','attempt_1_result','attempt_2_time','attempt_2_result','status','conversation_notes','demo_slot','quote_sent','deposit_received','do_not_contact','next_step','phone_checked_at_et','public_owner_name','public_owner_role','public_owner_source','full_call_script'];
function csvCell(v:unknown):string{
 const s=v==null?'':String(v);
 // Neutralize spreadsheet formulas in researched text.
 const safe=/^[=+\-@\t\r]/.test(s)?"'"+s:s;
 return '"'+safe.replace(/"/g,'""')+'"';
}
export function callSheetCsv(rows:{name:string|null;city:string|null;raw:Raw;row:OfferRow}[]):string{
 const lines=[CALL_SHEET_HEADER.map(csvCell).join(',')];
 rows.forEach((x,i)=>{
  const r=x.row;
  lines.push([i+1,r.leadId,r.offer,r.tier,x.name,x.city,val(x.raw,'state'),r.timezone,r.callWindowEt,r.phone,val(x.raw,'phoneverification'),r.phoneSourceUrl,
   val(x.raw,'contactname'),r.opener,r.ownerQuestion,offerPricing[r.offer],r.event?.date,r.event?.daysUntil,r.problems.join(' | '),
   '','','','','ready_to_call','','','','','no','',val(x.raw,'phonecheckedatet'),val(x.raw,'publicownername'),
   val(x.raw,'publicownerrole'),val(x.raw,'publicownersource'),val(x.raw,'fullcallscript')].map(csvCell).join(','));
 });
 return lines.join('\n')+'\n';
}
