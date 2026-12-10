#!/usr/bin/env node
// Build the three offer candidate lists from open data (no API keys, no cost).
//
//   node --experimental-strip-types scripts/offer-candidates.mjs [--parquet <cached Overture places file>] [--out <dir>] [--suppress <csv>] [--priority <csv>] [--no-web-check]
//
// --suppress: a CSV of businesses Andrew already works (any columns; a "phone" column and/or a
// "business_name"/"name" column, optionally "street"). Matching rows are left out.
// --priority: a CSV of business_name, street, offer (Andrew's own picks). Found rows go first in that offer's list.
//
// Run `npm run discover:overture -- --ring 2` first: it caches the Overture
// places for Greater Boston under .local-discovery/cache/. This script reads that
// cache, adds OpenStreetMap phone matches and City of Boston Licensing Board
// records, and writes one CSV per offer in the research-bot column format.
// Every row is a candidate to VERIFY, not a verified lead.
import {mkdir,writeFile,readdir} from 'node:fs/promises';
import {join,resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {DuckDBInstance} from '@duckdb/node-api';
import {OFFER_CATEGORIES,buildCandidateRow,candidatePriority,exclusionReason,interleave,locationCounts,suspiciousPhoneBlocks,offerForCategory,phoneDigits} from '../lib/offer-candidates.ts';
import {parseCsv,normalizedHeader} from '../lib/csv.ts';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const args=process.argv.slice(2);
const opt=k=>{const i=args.indexOf(k);return i>=0?args[i+1]:null;};
const cacheDir=join(root,'.local-discovery/cache');
const parquet=opt('--parquet')??join(cacheDir,(await readdir(cacheDir)).filter(f=>f.endsWith('.parquet')).sort().at(-1)??'');
const release=(parquet.match(/places-([\d.-]+?)-[0-9a-f]+\.parquet$/)||[])[1]??'unknown';
const stamp=new Date().toISOString().replace(/[:.]/g,'-');
const out=resolve(opt('--out')??join(root,'.local-discovery/offers',stamp));
const BBOX=args.includes('--greater-boston')
 ? {south:42.15,west:-71.49,north:42.55,east:-70.93}
 : {south:42.28,west:-71.27,north:42.42,east:-71.06};

const cats=Object.values(OFFER_CATEGORIES).flat();
const db=await DuckDBInstance.create(':memory:');const conn=await db.connect();
const sql=`SELECT id, names.primary AS name, taxonomy.primary AS category, phones, websites, socials,
 addresses[1].freeform AS street, addresses[1].locality AS city, addresses[1].postcode AS postcode, addresses[1].region AS region,
 bbox.ymin::DOUBLE AS lat, bbox.xmin::DOUBLE AS lon, confidence::DOUBLE AS confidence, operating_status,
 brand.names.primary AS brand, sources
 FROM read_parquet('${parquet.replace(/'/g,"''")}')
 WHERE names.primary IS NOT NULL`;
const all=(await conn.runAndReadAll(sql)).getRowObjectsJson().map(r=>({
 id:r.id,name:r.name,category:r.category??'',phones:r.phones,websites:r.websites,socials:r.socials,
 street:r.street,city:r.city,postcode:r.postcode,region:r.region,lat:Number(r.lat),lon:Number(r.lon),
 confidence:Number(r.confidence),operatingStatus:r.operating_status,brand:r.brand,
 datasets:(r.sources??[]).map(s=>({dataset:s.dataset,recordId:s.record_id})),
 updated:(r.sources??[]).map(s=>s.update_time).filter(Boolean).sort().at(-1)??null}));
const counts=locationCounts(all);
const pool=all.filter(p=>cats.includes(p.category)&&p.lat>=BBOX.south&&p.lat<=BBOX.north&&p.lon>=BBOX.west&&p.lon<=BBOX.east);
console.log(`Overture ${release}: ${all.length} places, ${pool.length} in offer categories`);

// OpenStreetMap phones (independent check). The public servers sometimes return 502,
// so try two mirrors with a retry each, and cache the last good answer.
const osm=new Map();
const osmCache=join(root,'.local-discovery/cache/osm-phones.json');
{
 const q=`[out:json][timeout:90];(nwr["phone"](${BBOX.south},${BBOX.west},${BBOX.north},${BBOX.east});nwr["contact:phone"](${BBOX.south},${BBOX.west},${BBOX.north},${BBOX.east}););out tags;`;
 let elements=null;
 for(const host of args.includes('--cached-only')?[]:['https://overpass-api.de/api/interpreter','https://overpass.kumi.systems/api/interpreter','https://overpass-api.de/api/interpreter']){
  try{
   const res=await fetch(host,{method:'POST',body:new URLSearchParams({data:q}),headers:{'user-agent':'command-center-offer-candidates/1.0'},signal:AbortSignal.timeout(150000)});
   if(!res.ok)throw Error('HTTP '+res.status);
   elements=(await res.json()).elements??[];
   await writeFile(osmCache,JSON.stringify(elements));break;
  }catch(e){console.log(`OpenStreetMap ${new URL(host).host} failed (${e.message}); trying next`);}
 }
 if(!elements){try{elements=JSON.parse(await (await import('node:fs/promises')).readFile(osmCache,'utf8'));console.log('OpenStreetMap: using cached copy');}catch{elements=[];console.log('OpenStreetMap unavailable and no cache; continuing without it');}}
 for(const e of elements)for(const p of String(e.tags.phone??e.tags['contact:phone']).split(';'))osm.set(phoneDigits(p),`${e.type}/${e.id}`);
 console.log(`OpenStreetMap: ${osm.size} phones`);
}

// City of Boston Licensing Board (government record for bars/venues).
const licenses=new Map();const licensesByName=new Map();
if(!args.includes('--cached-only'))try{
 const meta=await (await fetch('https://data.boston.gov/api/3/action/package_show?id=licensing-board-licenses',{signal:AbortSignal.timeout(30000)})).json();
 const url=meta.result.resources.find(r=>String(r.format).toLowerCase()==='csv').url;
 const rows=parseCsv(await (await fetch(url,{signal:AbortSignal.timeout(120000)})).text());
 const h=rows[0].map(normalizedHeader);const at=k=>h.indexOf(k);
 for(const r of rows.slice(1)){
  const rec={licenseNum:r[at('licensenum')],name:(r[at('dbaname')]||r[at('businessname')]||'').trim(),type:r[at('licensetype')],address:(r[at('address')]||'').trim()};
  for(const n of [r[at('dbaname')],r[at('businessname')]]){const k=String(n||'').toLowerCase().replace(/\b(inc|llc|corp|co|ltd)\b/g,'').replace(/[^a-z0-9]/g,'');if(k.length>=4)licensesByName.set(k,rec);}
  const d=phoneDigits(r[at('dayphone')]);if(d.length===10)licenses.set(d,rec);
 }
 console.log(`Boston Licensing Board: ${licenses.size} licensed premises with a phone`);
}catch(e){console.log('Boston licensing data unavailable, continuing without it: '+e.message);}

// Andrew's existing prospects: never hand them to a bot. Matched on phone digits, on the
// normalized name, or on street number + street name together with the first word of the name.
const nameKey=n=>String(n??'').toLowerCase().replace(/&/g,' and ').replace(/\b(the|inc|llc|co|corp|company|ltd|and)\b/g,'').replace(/[^a-z0-9]/g,'');
const streetKey=s=>{const m=String(s??'').toLowerCase().match(/^(\d+)[a-z]?\s+(?:[nsew]\.?\s+)?([a-z]+)/);return m?m[1]+' '+m[2]:'';};
const firstWord=n=>(String(n??'').toLowerCase().replace(/[^a-z0-9 ]/g,'').split(/\s+/).find(w=>w.length>2&&!['the','and'].includes(w))??'');
const sameBusiness=(p,e)=>(e.name&&nameKey(p.name)===nameKey(e.name))||
 (e.street&&streetKey(p.street)===streetKey(e.street)&&firstWord(e.name)&&String(p.name).toLowerCase().includes(firstWord(e.name)));
const readList=async f=>{const rows=parseCsv(await (await import('node:fs/promises')).readFile(resolve(f),'utf8'));const h=rows[0].map(normalizedHeader);
 const at=k=>h.findIndex(x=>k.includes(x));
 return rows.slice(1).filter(r=>r.some(c=>String(c).trim())).map(r=>({name:r[at(['businessname','name','business','company'])]??'',street:r[at(['street','address'])]??'',
  phone:phoneDigits(r[at(['phone'])]),offer:r[at(['offer'])]??''}));};
const suppressList=opt('--suppress')?await readList(opt('--suppress')):[];
if(suppressList.length)console.log(`Suppression list: ${suppressList.length} businesses`);
const suppressed=p=>suppressList.some(e=>(e.phone&&e.phone===phoneDigits(p.phones?.[0]))||sameBusiness(p,e));
// Andrew's own lead-generator picks that fit an offer: matched in the whole Overture pull
// (any category) and placed at the top of that offer's list.
const priorityList=opt('--priority')?await readList(opt('--priority')):[];
const priorityFound=[],priorityMissing=[];
for(const e of priorityList){
 const p=all.find(x=>x.lat>=BBOX.south-0.05&&x.lat<=BBOX.north+0.05&&x.lon>=BBOX.west-0.05&&x.lon<=BBOX.east+0.05&&sameBusiness(x,e));
 if(p)priorityFound.push({p,offer:e.offer,listed:e.name});else priorityMissing.push(e.name);
}
if(priorityList.length)console.log(`Priority list: ${priorityFound.length} of ${priorityList.length} found in open data; not found: ${priorityMissing.join('; ')||'none'}`);

// Check every website on record once before a bot spends lookups on it (v3 back-test: 40% of retention
// websites were dead, parked, a directory or a booking page). Skip with --no-web-check.
const BOOKING_HOST=/(^|\.)(booksy|fresha|vagaro|styleseat|glossgenius|schedulicity|acuityscheduling|heygoldie|mindbodyonline|joinblvd|setmore|picktime|square)\.(com|site|pet)$|(^|\.)square\.site$|(^|\.)moego\.pet$/i;
const DIRECTORY_HOST=/(^|\.)(locality\.com|hub\.biz|trustthisbiz\.com|onbizmap\.com|yelp\.com|groupon\.com|google\.[a-z.]+|mapquest\.com|manta\.com|chamberofcommerce\.com|birdeye\.com|nextdoor\.com)$/i;
const PARKED=/domain (is )?for sale|buy this domain|this domain (name )?(may be|is) for sale|parked free|hugedomains|sedo\.com|dan\.com|godaddy\.com\/forsale|future home of something quite cool|website coming soon|under construction/i;
async function checkWebsites(rows){
 const queue=rows.filter(r=>r.website);let done=0;const tally={};
 const note=(r,t)=>{r.notes=[r.notes,t].filter(Boolean).join('; ');};
 async function one(r){
  const url=r.website;let res,body='';
  try{res=await fetch(url,{redirect:'follow',signal:AbortSignal.timeout(12000),headers:{'user-agent':'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15'}});
   body=(await res.text()).slice(0,200000);}
  catch(e){
   // Only a missing domain or a refused connection means dead; a timeout or reset can be a slow or bot-shy site.
   const code=e?.cause?.code??e?.code??'';
   if(['ENOTFOUND','EAI_AGAIN','ECONNREFUSED','ERR_INVALID_URL'].includes(code)||/ENOTFOUND|ECONNREFUSED/.test(String(e?.cause?.message??''))){tally.dead=(tally.dead??0)+1;r.website='';note(r,`website ${url} did not resolve when this list was built`);}
   else{tally.unreachable=(tally.unreachable??0)+1;note(r,`website ${url} was slow or blocked when this list was built`);}
   return;}
  const host=new URL(res.url).hostname.replace(/^www\./,'');
  if(BOOKING_HOST.test(host)){tally.booking=(tally.booking??0)+1;r.website='';note(r,`website on record is a booking page: ${res.url}`);return;}
  if(DIRECTORY_HOST.test(host)){tally.directory=(tally.directory??0)+1;r.website='';note(r,`website on record is a directory page: ${res.url}`);return;}
  if(res.ok&&PARKED.test(body.slice(0,20000))&&body.length<60000){tally.parked=(tally.parked??0)+1;r.website='';note(r,`website ${url} is parked or for sale`);return;}
  const from=new URL(url).hostname.replace(/^www\./,'');
  if(host!==from){tally.redirect=(tally.redirect??0)+1;note(r,`website redirects to ${host}`);}
 }
 const workers=Array.from({length:24},async()=>{while(queue.length){await one(queue.shift());done++;}});
 await Promise.all(workers);
 return tally;
}

await mkdir(out,{recursive:true});
const checkedAt=new Date().toISOString().slice(0,10);
const csvCell=v=>{const s=String(v??'');return '"'+(/^[=+\-@\t\r]/.test(s)?"'"+s:s).replace(/"/g,'""')+'"';};
const summary={release,places:all.length,offerPool:pool.length,osmPhones:osm.size,licensedPremises:licenses.size,offers:{}};
for(const offer of Object.keys(OFFER_CATEGORIES)){
 if(!OFFER_CATEGORIES[offer].length)continue;
 const excluded={};const kept=[];
 const suspicious=suspiciousPhoneBlocks(pool.filter(p=>offerForCategory(p.category)===offer));
 for(const p of pool.filter(p=>offerForCategory(p.category)===offer)){
  const why=suppressed(p)?'suppressed':exclusionReason(p,counts,suspicious);
  if(why){excluded[why]=(excluded[why]??0)+1;continue;}
  kept.push(p);
 }
 const prio=[];
 for(const {p,offer:o,listed} of priorityFound.filter(x=>x.offer===offer)){
  const why=suppressed(p)?'suppressed':exclusionReason(p,counts,new Set());
  // Andrew already vetted these: keep them despite low data confidence, a brand tag or a shared name
  // (the bot still checks franchises). Closed, out-of-area, no phone and suppressed still drop them.
  if(why&&!['multi_location','low_confidence','brand','not_a_service_business'].includes(why)){console.log(`  priority ${listed}: left out (${why})`);continue;}
  const r=buildCandidateRow(p,offer,{corroboration:{osm,licenses,licensesByName},counts,release,checkedAt,index:0});
  r.notes=[`On Andrew's lead-generator list (${listed})`,why==='multi_location'?'same name has 2+ phones in the data: check locations':why==='brand'?'tagged with a brand in the data: check franchise':'',r.notes].filter(Boolean).join('; ');
  prio.push(r);
 }
 const prioIds=new Set(prio.map(r=>r.overture_id));
 const seen=new Set(prio.map(r=>phoneDigits(r.phone)));
 const rows=kept.filter(p=>!prioIds.has(p.id)).map(p=>buildCandidateRow(p,offer,{corroboration:{osm,licenses,licensesByName},counts,release,checkedAt,index:0}))
  .filter(r=>{const k=phoneDigits(r.phone);if(seen.has(k))return false;seen.add(k);return true;}) // one row per phone number
  .sort((a,b)=>candidatePriority(b)-candidatePriority(a));
 if(!args.includes('--no-web-check')){const t=await checkWebsites([...prio,...rows]);console.log(`${offer} website check: ${JSON.stringify(t)}`);}
 rows.sort((a,b)=>candidatePriority(b)-candidatePriority(a)); // re-sort: the website check cleared some websites
 const ordered=[...prio,...(offer==='event_promotion'?rows:interleave(rows))];rows.splice(0,rows.length,...ordered);
 rows.forEach((r,i)=>{r.lead_id=r.lead_id.replace(/-\d+$/,'-'+String(i+1).padStart(3,'0'));});
 const header=Object.keys(rows[0]??{});
 for(let part=0;part*500<rows.length;part++){
  const slice=rows.slice(part*500,(part+1)*500);
  await writeFile(join(out,`${offer}-candidates${rows.length>500?'-part-'+(part+1):''}.csv`),
   [header.map(csvCell).join(','),...slice.map(r=>header.map(k=>csvCell(r[k])).join(','))].join('\n')+'\n',{mode:0o600});
 }
 summary.offers[offer]={candidates:rows.length,noWebsite:rows.filter(r=>!r.website).length,
  twoSourcePhones:rows.filter(r=>r.phone_verification==='two_sources').length,excluded};
}
await writeFile(join(out,'summary.json'),JSON.stringify(summary,null,2)+'\n');
console.log(JSON.stringify(summary,null,2));
console.log('Written to '+out+'. These are candidates to verify, not verified leads.');
process.exit(0); // open keep-alive sockets from the website check would otherwise hold the process
