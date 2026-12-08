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
import {classifyWebPresence} from './web-presence.ts';

export const OFFER_CATEGORIES:Record<Offer,string[]>={
 missed_call_recovery:['plumbing','hvac_service','electrician','garage_door_service','key_and_locksmith','roofing',
  'appliance_repair_service','water_heater_installation_repair','carpet_cleaning','septic_services','handyman'],
 customer_retention:['pet_groomer','auto_detailing','car_wash','barber','hair_salon','nail_salon','eyelash_service',
  'eyebrow_service','waxing','massage_therapy','day_spa','tanning_salon'],
 event_promotion:['bar','pub','irish_pub','gastropub','cocktail_bar','sports_bar','dive_bar','wine_bar','beer_bar','beer_garden',
  'lounge','music_venue','jazz_and_blues_venue','event_venue','nightlife_venue','dance_club','comedy_club','karaoke_venue',
  'brewery','distillery','winery','performing_arts_venue','theatre_venue','festival_venue'],
 // Medical Services is a curated call list, not an open-data category pull.
 medical_services:[],
};
const REPEAT_INTERVAL:Record<string,string>={
 pet_groomer:'typically every 4-8 weeks',barber:'typically every 2-4 weeks',hair_salon:'typically every 4-8 weeks',
 nail_salon:'typically every 2-3 weeks',eyelash_service:'fills typically every 2-3 weeks',eyebrow_service:'typically every 3-5 weeks',
 waxing:'typically every 3-6 weeks',auto_detailing:'maintenance typically monthly to quarterly',car_wash:'often weekly to monthly',
 massage_therapy:'regulars often monthly',day_spa:'regulars often monthly',tanning_salon:'often weekly'};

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
// Overture sometimes stores Boston neighborhood abbreviations ("JAM", "DOR") as the town.
const ZIP_TOWN:Record<string,string>={'02134':'Allston','02163':'Allston','02135':'Brighton','02445':'Brookline','02446':'Brookline','02447':'Brookline',
 '02130':'Jamaica Plain','02121':'Dorchester','02122':'Dorchester','02124':'Dorchester','02125':'Dorchester','02119':'Roxbury','02120':'Roxbury',
 '02118':'Boston','02115':'Boston','02116':'Boston','02215':'Boston','02472':'Watertown','02453':'Waltham','02451':'Waltham','02452':'Waltham'};
// "Boston" alone makes a name search compete with the whole city; neighborhoods search far better.
const BOSTON_NEIGHBORHOOD:Record<string,string>={'02134':'Allston','02163':'Allston','02135':'Brighton','02129':'Charlestown','02131':'Roslindale',
 '02130':'Jamaica Plain','02136':'Hyde Park','02132':'West Roxbury','02127':'South Boston','02128':'East Boston','02126':'Mattapan',
 '02121':'Dorchester','02122':'Dorchester','02124':'Dorchester','02125':'Dorchester','02119':'Roxbury','02120':'Roxbury'};
export function townOf(city:string|null,postcode:string|null):string{
 const c=(city??'').trim(),zip=(postcode??'').slice(0,5);
 if(/^boston$/i.test(c)&&BOSTON_NEIGHBORHOOD[zip])return BOSTON_NEIGHBORHOOD[zip];
 if(c&&!/^[A-Z]{2,4}$/.test(c))return c;
 return ZIP_TOWN[zip]??'';
}
const normName=(s:string)=>s.toLowerCase().replace(/[^a-z0-9]/g,'');
const SOCIAL=/facebook\.com|instagram\.com/i;
// Hosts seen in Overture's website field that are searches, directories or listings, not the business's own site.
const NOT_OWN_SITE=/(^|\.)(google\.[a-z.]+|hub\.biz|trustthisbiz\.com|onbizmap\.com|groupon\.com|yelp\.com|mapquest\.com|yellowpages\.com|manta\.com|bizapedia\.com|chamberofcommerce\.com|nextdoor\.com|business\.site|linktr\.ee)$/i;
const ownSite=(u:string)=>{try{return !NOT_OWN_SITE.test(new URL(u).hostname);}catch{return false;}};

/** Locations per normalized name across the whole data pull: distinct phone numbers under one name (chains show up as >1). */
export function locationCounts(places:OverturePlace[]):Map<string,number>{
 const phones=new Map<string,Set<string>>();
 for(const p of places){const k=normName(p.name);if(!phones.has(k))phones.set(k,new Set());phones.get(k)!.add(phoneDigits(p.phones?.[0])||p.id);}
 return new Map([...phones].map(([k,v])=>[k,v.size]));
}
/** Phone blocks (first 8 digits = a 100-number block) shared by 3+ different business names at different
 * street addresses, counted within one offer's categories. Seen in the data as near-sequential numbers on
 * look-alike trade listings. Institutions sharing a switchboard are excluded by counting per offer only. */
export function suspiciousPhoneBlocks(places:OverturePlace[]):Set<string>{
 const seen=new Map<string,Map<string,string>>();
 for(const p of places){
  const d=phoneDigits(p.phones?.[0]);if(d.length!==10)continue;
  const b=d.slice(0,8);if(!seen.has(b))seen.set(b,new Map());
  seen.get(b)!.set(normName(p.name),normName(p.street??'')||p.id);
 }
 return new Set([...seen].filter(([,names])=>names.size>=3&&new Set(names.values()).size>=3).map(([b])=>b));
}

export function offerForCategory(category:string):Offer|null{
 for(const [offer,cats] of Object.entries(OFFER_CATEGORIES))if(cats.includes(category))return offer as Offer;
 return null;
}
export type ExclusionReason='suspicious_listing'|'brand'|'closed'|'multi_location'|'no_phone'|'low_confidence'|'not_a_service_business'|'out_of_area';
// Massachusetts area codes. A listing with an out-of-state number is either mislocated or not a local storefront.
export const MA_AREA_CODES=['617','857','781','339','508','774','978','351','413'];
// Category noise seen in the data (e.g. a property manager tagged "electrician", an oil distributor tagged "hvac").
const NOT_SERVICE=/\b(propert(y|ies)|realty|real estate|management|supply|supplies|wholesale|distribut\w*|school|academy|university|college|institute|hospital|apartments?|condominium|oil co|fuel|hardware|manufactur\w*|painting|painters?)\b/i;
// Franchise networks Overture often leaves without a brand tag (seen in the v3 back-test: Mr. Handyman).
const FRANCHISE=/\b(mr\.? (handyman|rooter|electric|appliance|sparky)|roto-?rooter|pop-?a-?lock|benjamin franklin plumbing|one hour (heating|air)|ars rescue|precision (garage )?door|aire serv|mosquito joe|molly maid|servpro|stanley steemer|chem-?dry|sport clips|great clips|supercuts|fantastic sams|european wax|hand ?& ?stone|massage envy|elements massage|the joint|drybar|hair cuttery|regis|smartstyle|bubbles salon|portrait innovations|dogtopia|petsmart|petco|scenthound|zoom room|camp bow wow)\b/i;
export function exclusionReason(p:OverturePlace,counts:Map<string,number>,suspicious:Set<string>=new Set()):ExclusionReason|null{
 if(p.brand||FRANCHISE.test(p.name))return 'brand';
 if(suspicious.has(phoneDigits(p.phones?.[0]).slice(0,8)))return 'suspicious_listing';
 if(p.operatingStatus&&p.operatingStatus!=='open')return 'closed';
 if((counts.get(normName(p.name))??0)>=2)return 'multi_location';
 if(formatPhone(p.phones?.[0])==='')return 'no_phone';
 if(p.region&&p.region!=='US-MA')return 'out_of_area';
 if(!MA_AREA_CODES.includes(phoneDigits(p.phones?.[0]).slice(0,3)))return 'out_of_area';
 if(p.confidence<0.75)return 'low_confidence';
 if(NOT_SERVICE.test(p.name))return 'not_a_service_business';
 // University venues and venue operators (v3 events back-test): not buyers of a one-event page.
 if((p.websites??[]).some(u=>/\.edu(\/|$)/i.test(u))||/\b(conservatory|entertainment group|hospitality|restaurant group)\b/i.test(p.name))return 'not_a_service_business';
 return null;
}

export type CandidateRow=Record<string,string>;
const DEFAULT_WINDOW:Record<Offer,string>={missed_call_recovery:'08:00-11:30',customer_retention:'09:30-12:00',event_promotion:'12:00-16:00',medical_services:''};
const OWNER_QUESTION:Record<Offer,string>={
 missed_call_recovery:'Who answers the phone when everyone is on a job?',
 customer_retention:'Where do your client records live right now?',
 event_promotion:'Who handles promotion for your events?',
 medical_services:'May I speak with the owner or the practice manager?'};

export function buildCandidateRow(p:OverturePlace,offer:Offer,ctx:{corroboration:Corroboration;counts:Map<string,number>;release:string;checkedAt:string;index:number}):CandidateRow{
 const zipFixed=(p.postcode??'').replace(/^(\d{4})(?=$|-)/,'0$1');
 const record=`https://overturemaps-us-west-2.s3.us-west-2.amazonaws.com/release/${ctx.release}/theme=places/type=place/#id=${p.id}`;
 const phone=formatPhone(p.phones?.[0]);
 const digits=phoneDigits(phone);
 // Only a business's own site counts; directories, review sites and ordering pages don't.
 const website=(p.websites??[]).find(u=>!SOCIAL.test(u)&&ownSite(u)&&classifyWebPresence(u).kind==='website')??'';
 const socials=[...(p.socials??[]),...(p.websites??[]).filter(u=>SOCIAL.test(u))];
 const meta=p.datasets.find(d=>d.dataset==='meta'&&d.recordId);
 // Only a named page (facebook.com/<name>): numeric page IDs always hit the login wall (v3 back-test: 6 of 6).
 const facebook=socials.find(u=>/facebook\.com\/(?!profile\.php|\d+\/?$|pages\/)[A-Za-z][\w.-]*\/?$/i.test(u))??'';
 void meta;
 const datasets=[...new Set(p.datasets.map(d=>d.dataset).filter(d=>!/^Overture/.test(d)))];
 const corroboration:string[]=[`overture(${datasets.join('+')||'overture'})`];
 const osm=ctx.corroboration.osm.get(digits);if(osm)corroboration.push('osm:'+osm);
 const lic=ctx.corroboration.licenses.get(digits);if(lic)corroboration.push('boston_license:'+lic.licenseNum);
 const nameKey=p.name.toLowerCase().replace(/\b(inc|llc|corp|co|ltd)\b/g,'').replace(/[^a-z0-9]/g,'');
 const licByName=lic??ctx.corroboration.licensesByName?.get(nameKey);
 const independent=corroboration.length;
 const row:CandidateRow={
  lead_id:{missed_call_recovery:'PHN',customer_retention:'RET',event_promotion:'EVT',medical_services:'MED'}[offer]+'-'+String(ctx.index).padStart(3,'0'),
  offer,tier:'',score:'',business_name:p.name,category:p.category,street:(p.street??'').replace(/\s+(#|ste\.?|suite|unit)\s*[\w-]+$/i,'').replace(/\s{2,}/g,' ').trim(),city:townOf(p.city,zipFixed),
  state:(p.region??'').replace(/^US-/,''),postcode:(p.postcode??'').replace(/^(\d{4})(?=$|-)/,'0$1').slice(0,5),timezone:'America/New_York',
  best_call_window_et:DEFAULT_WINDOW[offer],phone,phone_source_url:'',
  phone_corroboration:corroboration.join('; '),phone_verification:independent>=2?'two_sources':'dataset_only',
  website,facebook,overture_id:p.id,overture_confidence:p.confidence.toFixed(2),overture_updated:(p.updated??'').slice(0,10),
  location_count:String(ctx.counts.get(normName(p.name))??1),
  need_1:'',need_1_quote:'',need_1_url:'',need_2:'',need_2_quote:'',need_2_url:'',
  phone_conflict:'',contact_name:'',contact_role:'',contact_source_url:'',tue_hours_local:'',existing_tools_seen:'',
  booking_tool:'',booking_url:'',price_path:'',repeat_interval:'',identity_check:'',identity_url:'',
  opener:'',owner_question:OWNER_QUESTION[offer],next_action:'verify',verify_status:'',reject_reason:'',pages_opened:'',verified_at:'',source_url:record,source_type:'overture',
  checked_at:ctx.checkedAt,
  government_record:licByName?`City of Boston Licensing Board ${licByName.licenseNum} · ${licByName.type} · ${licByName.name}${licByName.address?' · '+licByName.address:''}`:'',
  notes:lic?'Boston license day phone matches the listed phone':licByName?'Boston license matched by name only; its phone differs or is missing':''};
 const single=(ctx.counts.get(normName(p.name))??1)===1;
 if(offer==='missed_call_recovery'){
  if(!website){Object.assign(row,{need_1:'Calls are the main way in',need_1_quote:'data: no website on record; the listed phone is the only contact route',need_1_url:record});}
  if(single)Object.assign(row,{need_2:'Independent, single location',need_2_quote:'data: no brand or chain on record; one location in Greater Boston data',need_2_url:record});
 }
 if(offer==='customer_retention'){
  Object.assign(row,{need_1:'Repeat-visit business',need_1_quote:`data: category ${p.category.replace(/_/g,' ')} (${REPEAT_INTERVAL[p.category]??'repeat visits'})`,need_1_url:record,
   repeat_interval:''}); // filled only from the business's own page
 }
 if(offer==='event_promotion'){
  Object.assign(row,{event_name:'',event_date:'',event_weekday:'',event_time:'',days_until:'',event_url:'',ticket_url:'',ticket_price:'',sponsors_named:'',recurring:''});
 }
 return row;
}

/** Alternate no-website and website rows (each group in priority order) so a run works both paths. */
export function interleave(rows:CandidateRow[]):CandidateRow[]{
 const a=rows.filter(r=>!r.website),b=rows.filter(r=>r.website),out:CandidateRow[]=[];
 for(let i=0;i<Math.max(a.length,b.length);i++){if(a[i])out.push(a[i]);if(b[i])out.push(b[i]);}
 return out;
}
/** Call priority before verification: no website first (Andrew's main targets), then corroborated phones, then data confidence. */
// Events: venues with their own site and event-led categories first (no-website venues almost never confirm an event).
const EVENT_LED=['music_venue','jazz_and_blues_venue','comedy_club','theatre_venue','performing_arts_venue','event_venue','nightlife_venue','dance_club','karaoke_venue','brewery','distillery','winery','festival_venue'];
export function candidatePriority(r:CandidateRow):number{
 if(r.offer==='event_promotion')return (r.website?100:0)+(EVENT_LED.includes(r.category)?40:0)+(r.phone_verification==='two_sources'?20:0)+Math.round(Number(r.overture_confidence||0)*10);
 return (r.website?0:100)+(r.phone_verification==='two_sources'?20:0)+(r.facebook?5:0)+Math.round(Number(r.overture_confidence||0)*10);
}
