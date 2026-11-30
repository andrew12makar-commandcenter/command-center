#!/usr/bin/env node
// Build the three offer candidate lists from open data (no API keys, no cost).
//
//   node --experimental-strip-types scripts/offer-candidates.mjs [--parquet <cached Overture places file>] [--out <dir>]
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
const BBOX={south:42.28,west:-71.27,north:42.42,east:-71.06}; // Greater Boston ring 1-2 envelope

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
 for(const host of ['https://overpass-api.de/api/interpreter','https://overpass.kumi.systems/api/interpreter','https://overpass-api.de/api/interpreter']){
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
try{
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

await mkdir(out,{recursive:true});
const checkedAt=new Date().toISOString().slice(0,10);
const csvCell=v=>{const s=String(v??'');return '"'+(/^[=+\-@\t\r]/.test(s)?"'"+s:s).replace(/"/g,'""')+'"';};
const summary={release,places:all.length,offerPool:pool.length,osmPhones:osm.size,licensedPremises:licenses.size,offers:{}};
for(const offer of Object.keys(OFFER_CATEGORIES)){
 const excluded={};const kept=[];
 const suspicious=suspiciousPhoneBlocks(pool.filter(p=>offerForCategory(p.category)===offer));
 for(const p of pool.filter(p=>offerForCategory(p.category)===offer)){
  const why=exclusionReason(p,counts,suspicious);
  if(why){excluded[why]=(excluded[why]??0)+1;continue;}
  kept.push(p);
 }
 const seen=new Set();
 const rows=kept.map(p=>buildCandidateRow(p,offer,{corroboration:{osm,licenses,licensesByName},counts,release,checkedAt,index:0}))
  .filter(r=>{const k=phoneDigits(r.phone);if(seen.has(k))return false;seen.add(k);return true;}) // one row per phone number
  .sort((a,b)=>candidatePriority(b)-candidatePriority(a));
 const ordered=interleave(rows);rows.splice(0,rows.length,...ordered);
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
