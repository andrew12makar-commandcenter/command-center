// Deterministic candidate lists for the three offers, built from open data
// instead of open-ended bot search, so research bots cannot invent businesses.
//
// Sources (all free, reuse allowed):
//  - Overture Maps Places (CDLA-Permissive-2.0): name, detailed category, address,
//    phone, website, socials, and which datasets back the record (Meta page,
//    BrightQuery registry data, Microsoft, Foursquare …).
//  - OpenStreetMap (ODbL) features with a phone tag: an independent phone check.
//  - City of Boston Licensing Board licenses: a government record for bars and
//    venues (license number, premises, day phone) used as corroboration.
// Needs that the data itself shows are written as `observed:` evidence with the
// record as the source; everything else is left for the verification pass.
import type {Offer} from './offer-leads.ts';

export const OFFER_CATEGORIES:Record<Offer,string[]>={
 missed_call_recovery:['plumbing','hvac_service','electrician','garage_door_service','key_and_locksmith','roofing',
  'appliance_repair_service','water_heater_installation_repair','carpet_cleaning','septic_services','handyman'],
 customer_retention:['pet_groomer','auto_detailing','car_wash','barber','hair_salon','nail_salon','eyelash_service',
  'eyebrow_service','waxing','massage_therapy','day_spa','tanning_salon','dog_trainer','pet_boarding','pet_sitting','dog_walker'],
 event_promotion:['bar','pub','irish_pub','gastropub','cocktail_bar','sports_bar','dive_bar','wine_bar','beer_bar','beer_garden',
  'lounge','music_venue','jazz_and_blues_venue','event_venue','nightlife_venue','dance_club','comedy_club','karaoke_venue',
  'brewery','distillery','winery','performing_arts_venue','theatre_venue','festival_venue','social_club'],
};
const REPEAT_INTERVAL:Record<string,string>={
 pet_groomer:'typically every 4-8 weeks',barber:'typically every 2-4 weeks',hair_salon:'typically every 4-8 weeks',
 nail_salon:'typically every 2-3 weeks',eyelash_service:'fills typically every 2-3 weeks',eyebrow_service:'typically every 3-5 weeks',
 waxing:'typically every 3-6 weeks',auto_detailing:'maintenance typically monthly to quarterly',car_wash:'often weekly to monthly',
 massage_therapy:'regulars often monthly',day_spa:'regulars often monthly',tanning_salon:'often weekly',dog_trainer:'weekly sessions',
 pet_boarding:'repeat stays and daycare',pet_sitting:'repeat bookings',dog_walker:'recurring weekly'};

export type OverturePlace={
 id:string;name:string;category:string;phones:string[]|null;websites:string[]|null;socials:string[]|null;
 street:string|null;city:string|null;postcode:string|null;region:string|null;lat:number;lon:number;
 confidence:number;operatingStatus:string|null;brand:string|null;datasets:{dataset:string;recordId:string|null}[];updated:string|null;
};
export type License={licenseNum:string;name:string;type:string;address?:string};
export type Corroboration={osm:Map<string,string>;licenses:Map<string,License>;licensesByName?:Map<string,License>};

export const phoneDigits=(p:string|null|undefined)=>{const d=String(p??'').replace(/\D/g,'');return d.length===11&&d.startsWith('1')?d.slice(1):d;};
export function formatPhone(p:string|null|undefined):string{
 const d=phoneDigits(p);
 return d.length===10?`(${d.slice(0,3)}) ${d.slice(3,6)}-${d.slice(6)}`:'';
}
const normName=(s:string)=>s.toLowerCase().replace(/[^a-z0-9]/g,'');
const SOCIAL=/facebook\.com|instagram\.com/i;

/** Locations per normalized name across the whole data pull (chains show up as >1). */
export function locationCounts(places:OverturePlace[]):Map<string,number>{
 const m=new Map<string,number>();
 for(const p of places){const k=normName(p.name);m.set(k,(m.get(k)??0)+1);}
 return m;
}
export function offerForCategory(category:string):Offer|null{
 for(const [offer,cats] of Object.entries(OFFER_CATEGORIES))if(cats.includes(category))return offer as Offer;
 return null;
}
export type ExclusionReason='brand'|'closed'|'multi_location'|'no_phone'|'low_confidence'|'not_a_service_business';
// Category noise seen in the data (e.g. a property manager tagged "electrician", an oil distributor tagged "hvac").
const NOT_SERVICE=/\b(propert(y|ies)|realty|real estate|management|supply|supplies|wholesale|distribut\w*|school|academy|university|college|institute|hospital|apartments?|condominium|oil co)\b/i;
export function exclusionReason(p:OverturePlace,counts:Map<string,number>):ExclusionReason|null{
 if(p.brand)return 'brand';
 if(p.operatingStatus&&p.operatingStatus!=='open')return 'closed';
 if((counts.get(normName(p.name))??0)>=3)return 'multi_location';
 if(formatPhone(p.phones?.[0])==='')return 'no_phone';
 if(p.confidence<0.75)return 'low_confidence';
 if(NOT_SERVICE.test(p.name))return 'not_a_service_business';
 return null;
}

export type CandidateRow=Record<string,string>;
const DEFAULT_WINDOW:Record<Offer,string>={missed_call_recovery:'08:00-11:30',customer_retention:'09:30-12:00',event_promotion:'12:00-16:00'};
const OWNER_QUESTION:Record<Offer,string>={
 missed_call_recovery:'Who answers the phone when everyone is on a job?',
 customer_retention:'Where do your client records live right now?',
 event_promotion:'Who handles promotion for your events?'};

export function buildCandidateRow(p:OverturePlace,offer:Offer,ctx:{corroboration:Corroboration;counts:Map<string,number>;release:string;checkedAt:string;index:number}):CandidateRow{
 const record=`https://overturemaps-us-west-2.s3.us-west-2.amazonaws.com/release/${ctx.release}/theme=places/type=place/#id=${p.id}`;
 const phone=formatPhone(p.phones?.[0]);
 const digits=phoneDigits(phone);
 const website=(p.websites??[]).find(u=>!SOCIAL.test(u))??'';
 const socials=[...(p.socials??[]),...(p.websites??[]).filter(u=>SOCIAL.test(u))];
 const meta=p.datasets.find(d=>d.dataset==='meta'&&d.recordId);
 const facebook=socials.find(u=>/facebook\.com/i.test(u))??(meta?`https://www.facebook.com/${meta.recordId}`:'');
 const datasets=[...new Set(p.datasets.map(d=>d.dataset).filter(d=>!/^Overture/.test(d)))];
 const corroboration:string[]=[`overture(${datasets.join('+')||'overture'})`];
 const osm=ctx.corroboration.osm.get(digits);if(osm)corroboration.push('osm:'+osm);
 const lic=ctx.corroboration.licenses.get(digits);if(lic)corroboration.push('boston_license:'+lic.licenseNum);
 const nameKey=p.name.toLowerCase().replace(/\b(inc|llc|corp|co|ltd)\b/g,'').replace(/[^a-z0-9]/g,'');
 const licByName=lic??ctx.corroboration.licensesByName?.get(nameKey);
 const independent=corroboration.length;
 const row:CandidateRow={
  lead_id:{missed_call_recovery:'PHN',customer_retention:'RET',event_promotion:'EVT'}[offer]+'-'+String(ctx.index).padStart(3,'0'),
  offer,tier:'',score:'',business_name:p.name,category:p.category,street:p.street??'',city:p.city??'',
  state:(p.region??'').replace(/^US-/,''),postcode:(p.postcode??'').slice(0,5),timezone:'America/New_York',
  best_call_window_et:DEFAULT_WINDOW[offer],phone,phone_source_url:'',
  phone_corroboration:corroboration.join('; '),phone_verification:independent>=2?'two_sources':'dataset_only',
  website,facebook,overture_id:p.id,overture_confidence:p.confidence.toFixed(2),overture_updated:(p.updated??'').slice(0,10),
  location_count:String(ctx.counts.get(normName(p.name))??1),
  need_1:'',need_1_quote:'',need_1_url:'',need_2:'',need_2_quote:'',need_2_url:'',
  opener:'',owner_question:OWNER_QUESTION[offer],next_action:'verify',source_url:record,source_type:'overture',
  checked_at:ctx.checkedAt,
  government_record:licByName?`City of Boston Licensing Board ${licByName.licenseNum} · ${licByName.type} · ${licByName.name}${licByName.address?' · '+licByName.address:''}`:'',
  notes:lic?'Boston license day phone matches the listed phone':licByName?'Boston license matched by name only; its phone differs or is missing':''};
 const single=(ctx.counts.get(normName(p.name))??1)===1;
 if(offer==='missed_call_recovery'){
  if(!website){Object.assign(row,{need_1:'Calls are the main way in',need_1_quote:'observed: no website on record; the listed phone is the only contact route',need_1_url:record});}
  if(single)Object.assign(row,{need_2:'Independent, single location',need_2_quote:'observed: no brand or chain on record; one location in Greater Boston data',need_2_url:record});
 }
 if(offer==='customer_retention'){
  Object.assign(row,{need_1:'Repeat-visit business',need_1_quote:`observed: category ${p.category.replace(/_/g,' ')} (${REPEAT_INTERVAL[p.category]??'repeat visits'})`,need_1_url:record,
   repeat_interval:REPEAT_INTERVAL[p.category]??'',booking_tool:website?'':'none_found',price_path:website?'':'750_from_scratch'});
  if(!website)Object.assign(row,{need_2:'No online booking or signup',need_2_quote:'observed: no website on record, so no online booking or email/SMS signup',need_2_url:record});
 }
 if(offer==='event_promotion'){
  Object.assign(row,{event_name:'',event_date:'',event_weekday:'',event_time:'',days_until:'',event_url:'',ticket_url:'',ticket_price:'',sponsors_named:'',recurring:''});
 }
 return row;
}

/** Call priority before verification: no website first (Andrew's main targets), then corroborated phones, then data confidence. */
export function candidatePriority(r:CandidateRow):number{
 return (r.website?0:100)+(r.phone_verification==='two_sources'?20:0)+(r.facebook?5:0)+Math.round(Number(r.overture_confidence||0)*10);
}
