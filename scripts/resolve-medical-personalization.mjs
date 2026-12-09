#!/usr/bin/env node
// Fill doctor names and nearby competitors for the Medical Services list.
// Reads the cleaned source, queries the public NPI registry (and a practice
// site only when it loads), and rewrites docs/medical-services/personalization.csv.
// Does not contact a business, write a database, or open the other offer files.
//
//   node --experimental-strip-types scripts/resolve-medical-personalization.mjs
//
// The importer does not run this. It only reads the CSV, so a later import
// stays deterministic.

import {readFile, writeFile} from 'node:fs/promises';
import {dirname, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {parseCsv} from '../lib/csv.ts';
import {
  MEDICAL_SOURCE_FILE,
  MEDICAL_PERSONALIZATION_FILE,
  doctorFromBusinessName,
  isNonPhysicianLead,
  personalizationRows,
  practiceFamily,
  renderPersonalization,
  spokenClinicName,
} from '../lib/medical-leads.ts';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const cachePath = '/tmp/medical-npi-cache.json';
const NPI = 'https://npiregistry.cms.hhs.gov/api/';
const CONCURRENCY = 6;

const TAXONOMY = {
  chiropractic: ['Chiropractor'],
  med_spa: ['Plastic Surgery', 'Dermatology'],
  plastic_surgery: ['Plastic Surgery'],
  podiatry: ['Podiatrist'],
  eye: ['Ophthalmology'],
  dermatology: ['Dermatology'],
  obgyn: ['Obstetrics & Gynecology'],
  orthopedics: ['Orthopaedic Surgery'],
  pediatrics: ['Pediatrics'],
  psychiatry: ['Psychiatry'],
  urology: ['Urology'],
  cardiology: ['Cardiovascular Disease'],
  gastroenterology: ['Gastroenterology'],
  neurology: ['Neurology'],
  endocrinology: ['Endocrinology'],
  allergy: ['Allergy & Immunology'],
  ent: ['Otolaryngology'],
  family_medicine: ['Family Medicine'],
  internal_medicine: ['Internal Medicine'],
  pain: ['Pain Medicine'],
  sports_medicine: ['Sports Medicine'],
  surgery: ['Surgery'],
  health_care: ['Internal Medicine', 'Family Medicine'],
  doctors_office: ['Internal Medicine', 'Family Medicine', 'General Practice'],
};

const GENERIC = new Set(['family', 'medical', 'health', 'healthcare', 'center', 'centre', 'clinic', 'clinics', 'associates', 'associate', 'practice', 'practices', 'group', 'boston', 'england', 'greater', 'wellness', 'care', 'services', 'service', 'surgery', 'surgical', 'plastic', 'cosmetic', 'dermatology', 'skin', 'laser', 'chiropractic', 'chiropractor', 'podiatry', 'podiatric', 'eye', 'eyes', 'dental', 'adult', 'adults', 'primary', 'internal', 'medicine', 'orthopedic', 'orthopaedic', 'orthopedics', 'orthopaedics', 'pain', 'spine', 'women', 'woman', 'caring', 'children', 'child', 'pediatric', 'pediatrics', 'sports', 'beauty', 'salon', 'hair', 'removal', 'body', 'weight', 'loss', 'office', 'offices', 'new', 'the', 'and', 'for', 'doctor', 'doctors', 'physician', 'physicians', 'specialists', 'specialist', 'comprehensive', 'natural', 'advantage', 'specific', 'county', 'regional', 'community', 'advanced', 'premier', 'total', 'complete', 'professional', 'healing', 'therapy', 'north', 'south', 'east', 'west', 'main', 'street', 'suite', 'floor', 'allergy', 'asthma', 'nutrition', 'solutions', 'psychiatric', 'psychological', 'psychiatry', 'acupuncture', 'specialty', 'assessment', 'treatment', 'optimal', 'integrated', 'structural', 'neighborhood', 'rehabilitation', 'rehab', 'vision', 'throat', 'surgery', 'mental', 'commonwealth', 'direct', 'behavioral', 'counseling', 'emotional', 'matters']);
const DOCTOR = /^(md|m\.?d\.?|do|d\.?o\.?|dc|d\.?c\.?|dpm|d\.?p\.?m\.?|dds|d\.?d\.?s\.?|dmd|d\.?m\.?d\.?|od|o\.?d\.?|mbbs)$/i;
const DIRECTORY = /(facebook|instagram|yelp|healthgrades|zocdoc|vitals|webmd|sharecare|mapquest|yellowpages|linkedin|doximity|npidb|npino|ratemds|medicare\.gov|npiregistry)/i;

const cache = new Map();
try {
  const saved = JSON.parse(await readFile(cachePath, 'utf8'));
  for (const [key, value] of Object.entries(saved)) cache.set(key, value);
} catch { /* first run */ }

let requests = 0;
async function npi(params) {
  const url = `${NPI}?${new URLSearchParams({version: '2.1', limit: '200', ...params})}`;
  if (cache.has(url)) return cache.get(url);
  let wait = 400;
  for (let attempt = 0; attempt < 4; attempt++) {
    const response = await fetch(url, {headers: {'user-agent': 'command-center-medical-research/1.0'}, signal: AbortSignal.timeout(30000)});
    if (response.status === 429 || response.status >= 500) {
      await new Promise(resolveWait => setTimeout(resolveWait, wait));
      wait *= 2;
      continue;
    }
    const body = await response.json();
    if (typeof body.result_count === 'number') {
      if (body.result_count >= 200) console.warn(`NPI result capped at ${body.result_count}: ${url}`);
      cache.set(url, body);
      requests++;
      if (requests % 40 === 0) await writeFile(cachePath, JSON.stringify(Object.fromEntries(cache)));
      return body;
    }
    return body;
  }
  return {result_count: 0, results: []};
}

async function pool(items, limit, worker) {
  const queue = [...items];
  await Promise.all(Array.from({length: Math.min(limit, queue.length)}, async () => {
    while (queue.length) await worker(queue.shift());
  }));
}

function phone10(value) {
  const digits = String(value ?? '').replace(/\D/g, '');
  if (digits.length === 11 && digits.startsWith('1')) return digits.slice(1);
  return digits.length >= 10 ? digits.slice(-10) : '';
}

function zip5(value) {
  const match = String(value ?? '').match(/\d{5}/);
  return match ? match[0] : '';
}

function streetParts(value) {
  let text = String(value ?? '').toUpperCase().replace(/[.#,]/g, ' ');
  const number = (text.match(/\b(\d+)\b/) ?? [])[1] ?? '';
  text = text
    .replace(/\bSTREET\b/g, 'ST').replace(/\bAVENUE\b/g, 'AVE').replace(/\bROAD\b/g, 'RD')
    .replace(/\bDRIVE\b/g, 'DR').replace(/\bLANE\b/g, 'LN').replace(/\bBOULEVARD\b/g, 'BLVD')
    .replace(/\bPLACE\b/g, 'PL').replace(/\bCOURT\b/g, 'CT').replace(/\bSUITE\b/g, 'STE')
    .replace(/\bFLOOR\b/g, 'FL').replace(/\bAPARTMENT\b/g, 'APT');
  const words = text.split(/\s+/).filter(word => word.length > 2 && !['STE', 'APT', 'FL', 'UNIT', 'FLOOR'].includes(word) && !/^\d+$/.test(word));
  return {number, words};
}

function cap(word) {
  if (!word) return '';
  if (/^mc[a-z]/i.test(word) && word.length > 3) return `Mc${word[2].toUpperCase()}${word.slice(3).toLowerCase()}`;
  if (word.includes("'")) return word.split("'").map(part => part ? part[0].toUpperCase() + part.slice(1).toLowerCase() : part).join("'");
  return word[0].toUpperCase() + word.slice(1).toLowerCase();
}

function titlePhrase(value) {
  return String(value ?? '').split(/(\s+|-)/).map(part => {
    if (!/[A-Za-z]/.test(part)) return part;
    if (part.includes('&')) return part.toUpperCase();
    if (part === part.toUpperCase() && part.replace(/[^A-Z]/g, '').length <= 2) return part;
    return cap(part.toLowerCase());
  }).join('').replace(/\s+/g, ' ').trim();
}

function isDoctor(credential) {
  return String(credential ?? '').split(/[,/]/).some(part => DOCTOR.test(part.trim().replace(/\.$/, '')));
}

function tokensOf(value, cities) {
  return String(value ?? '').toLowerCase().replace(/[^a-z0-9\s-]/g, ' ').split(/[\s-]+/)
    .filter(token => token.length >= 5 && !GENERIC.has(token) && !cities.has(token));
}

function recordName(record) {
  const basic = record.basic ?? {};
  return basic.organization_name || [basic.first_name, basic.last_name].filter(Boolean).join(' ');
}

function recordPhones(record) {
  const phones = new Set();
  for (const address of record.addresses ?? []) {
    const phone = phone10(address.telephone_number);
    if (phone) phones.add(phone);
  }
  const official = phone10(record.basic?.authorized_official_telephone_number);
  if (official) phones.add(official);
  return phones;
}

function locations(record) {
  return (record.addresses ?? []).filter(address => address.address_purpose === 'LOCATION' || address.address_purpose === 'MAILING');
}

function familyOfRecord(record) {
  const text = (record.taxonomies ?? []).map(item => `${item.desc ?? ''} ${item.code ?? ''}`).join(' | ');
  if (/dentist|dental/i.test(text)) return 'dental';
  if (/chiropractor/i.test(text)) return 'chiropractic';
  if (/podiat/i.test(text)) return 'podiatry';
  if (/ophthal|optomet/i.test(text)) return 'eye';
  if (/dermat/i.test(text)) return 'dermatology';
  if (/obstetric|gynecol/i.test(text)) return 'obgyn';
  if (/orthop/i.test(text)) return 'orthopedics';
  if (/pediatric/i.test(text)) return 'pediatrics';
  if (/psychiat/i.test(text)) return 'psychiatry';
  if (/urolog/i.test(text)) return 'urology';
  if (/cardio/i.test(text)) return 'cardiology';
  if (/gastro/i.test(text)) return 'gastroenterology';
  if (/neuro/i.test(text)) return 'neurology';
  if (/endocrin/i.test(text)) return 'endocrinology';
  if (/allerg|immunolog/i.test(text)) return 'allergy';
  if (/otolaryng|otolog/i.test(text)) return 'ent';
  if (/family medicine|general practice/i.test(text)) return 'family_medicine';
  if (/internal medicine/i.test(text)) return 'internal_medicine';
  if (/pain medicine|pain management/i.test(text)) return 'pain';
  if (/sports medicine/i.test(text)) return 'sports_medicine';
  if (/plastic/i.test(text)) return 'plastic_surgery';
  if (/surgery/i.test(text)) return 'surgery';
  return practiceFamily(text, '', '');
}

function doctorFromRecord(record) {
  const basic = record.basic ?? {};
  if (record.enumeration_type === 'NPI-1' && isDoctor(basic.credential)) {
    const last = titlePhrase(basic.last_name);
    const first = titlePhrase(basic.first_name);
    if (last.length < 2) return null;
    return {last, full: `Dr. ${[first, last].filter(Boolean).join(' ')}`, npi: record.number, kind: 'individual'};
  }
  if (record.enumeration_type === 'NPI-2' && isDoctor(basic.authorized_official_credential)) {
    const last = titlePhrase(basic.authorized_official_last_name);
    const first = titlePhrase(basic.authorized_official_first_name);
    if (last.length < 2) return null;
    return {last, full: `Dr. ${[first, last].filter(Boolean).join(' ')}`, npi: record.number, kind: 'authorized official'};
  }
  return null;
}

function active(record) {
  return record?.basic?.status === 'A' && !record.basic.deactivation_date;
}

const source = await readFile(resolve(root, MEDICAL_SOURCE_FILE), 'utf8');
const [header = [], ...records] = parseCsv(source);
const at = name => header.indexOf(name);
const leads = records.map(record => {
  const get = name => (record[at(name)] ?? '').trim();
  return {
    leadId: get('lead_id'),
    business: get('business_name'),
    clinic: spokenClinicName(get('business_name')),
    category: get('category'),
    segment: get('segment'),
    notes: get('notes'),
    city: get('city'),
    cityKey: get('city').toLowerCase(),
    state: get('state') || 'MA',
    zip: zip5(get('postcode')),
    street: streetParts(get('street')),
    phone: phone10(get('phone')),
    website: get('website'),
    websiteStatus: get('website_status'),
    npis: [...get('source_ids').matchAll(/NPI:(\d{10})/g)].map(match => match[1]),
    family: practiceFamily(get('category'), get('segment'), get('notes')),
  };
});
const cities = new Set(leads.map(lead => lead.cityKey));
const leadPhones = new Set(leads.map(lead => lead.phone).filter(Boolean));
const leadNames = new Set(leads.map(lead => lead.clinic.toLowerCase().replace(/[^a-z0-9]/g, '')));

function score(lead, record) {
  if (!active(record)) return {score: 0, reasons: []};
  let points = 0;
  const reasons = [];
  const phones = recordPhones(record);
  const phoneHit = lead.phone && phones.has(lead.phone);
  if (phoneHit) { points += 6; reasons.push('phone'); }
  const locs = locations(record);
  const addressHit = locs.some(address => {
    const street = streetParts(address.address_1);
    const sameNumber = lead.street.number && street.number === lead.street.number;
    const sameWord = lead.street.words.some(word => street.words.includes(word));
    const samePlace = (address.city ?? '').toLowerCase() === lead.cityKey || zip5(address.postal_code) === lead.zip;
    return sameNumber && sameWord && samePlace;
  });
  if (addressHit) { points += 5; reasons.push('address'); }
  const overlap = tokensOf(lead.business, cities).filter(token => tokensOf(recordName(record), cities).includes(token));
  const nameHit = overlap.length >= 2 || overlap.some(token => token.length >= 6);
  if (nameHit) { points += overlap.length >= 2 ? 6 : 4; reasons.push(`name:${overlap.join('+')}`); }
  if (lead.npis.includes(record.number)) { points += 3; reasons.push('source-npi'); }
  const cityHit = locs.some(address => (address.city ?? '').toLowerCase() === lead.cityKey);
  if (cityHit) points += 1;
  // Address alone is not enough: several of these buildings house more than one practice.
  const linked = lead.npis.includes(record.number);
  const strong = (phoneHit && (addressHit || nameHit || linked))
    || (addressHit && (nameHit || linked || phoneHit))
    || (nameHit && (phoneHit || addressHit || cityHit))
    || (linked && (phoneHit || addressHit || nameHit));
  return {score: strong ? points : 0, reasons};
}

const groups = new Map();
for (const lead of leads) {
  const key = `${lead.zip}|${lead.family}`;
  if (!groups.has(key)) groups.set(key, {zip: lead.zip, family: lead.family, state: lead.state});
}
const queries = [];
for (const group of groups.values()) {
  if (!group.zip) continue;
  for (const taxonomy of TAXONOMY[group.family] ?? []) queries.push({postal_code: group.zip, taxonomy_description: taxonomy, state: group.state});
}
const medSpaCities = [...new Set(leads.filter(lead => lead.family === 'med_spa').map(lead => lead.city))];
for (const city of medSpaCities) {
  for (const word of ['Spa', 'Aesthetic', 'Medspa', 'Laser']) queries.push({organization_name: `*${word}*`, city, state: 'MA', enumeration_type: 'NPI-2'});
}
console.log(`NPI queries queued: ${queries.length}`);
const found = [];
await pool(queries, CONCURRENCY, async params => {
  const body = await npi(params);
  for (const record of body.results ?? []) if (active(record)) found.push(record);
});

const byNumber = new Map();
for (const record of found) byNumber.set(record.number, record);
const missingNpis = [...new Set(leads.flatMap(lead => lead.npis))].filter(number => !byNumber.has(number));
await pool(missingNpis, CONCURRENCY, async number => {
  const body = await npi({number});
  for (const record of body.results ?? []) if (active(record)) byNumber.set(record.number, record);
});

const orgQueries = [];
for (const lead of leads) {
  const token = tokensOf(lead.business, cities).sort((a, b) => b.length - a.length)[0];
  if (token) orgQueries.push({lead, token});
}
await pool(orgQueries, CONCURRENCY, async ({token}) => {
  const body = await npi({organization_name: `*${token}*`, state: 'MA', enumeration_type: 'NPI-2'});
  for (const record of body.results ?? []) {
    if (active(record) && recordName(record).toLowerCase().includes(token.toLowerCase())) byNumber.set(record.number, record);
  }
});
await writeFile(cachePath, JSON.stringify(Object.fromEntries(cache)));
const registry = [...byNumber.values()];
console.log(`Registry records kept: ${registry.length}`);

function bestRecord(lead) {
  let best = null;
  for (const record of registry) {
    const rated = score(lead, record);
    if (!rated.score) continue;
    const family = familyOfRecord(record);
    const familyOk = !family || family === lead.family || lead.family === 'health_care' || lead.family === 'doctors_office' || family === 'health_care';
    if (!familyOk && rated.reasons.every(reason => !reason.startsWith('phone') && reason !== 'address' && reason !== 'source-npi')) continue;
    if (!best || rated.score > best.rated.score) best = {record, rated};
  }
  return best;
}

function individualAt(lead, org) {
  const phones = recordPhones(org);
  const streets = locations(org).map(address => streetParts(address.address_1));
  const people = registry.filter(record => record.enumeration_type === 'NPI-1' && isDoctor(record.basic?.credential) && (
    [...recordPhones(record)].some(phone => phones.has(phone))
    || locations(record).some(address => {
      const street = streetParts(address.address_1);
      return streets.some(orgStreet => orgStreet.number && orgStreet.number === street.number && orgStreet.words.some(word => street.words.includes(word)));
    })
  ));
  const officialLast = (org.basic?.authorized_official_last_name ?? '').toLowerCase();
  const officialFirst = (org.basic?.authorized_official_first_name ?? '').toLowerCase();
  people.sort((a, b) => {
    const nameA = tokensOf(lead.business, cities).includes((a.basic.last_name ?? '').toLowerCase()) ? 0 : 1;
    const nameB = tokensOf(lead.business, cities).includes((b.basic.last_name ?? '').toLowerCase()) ? 0 : 1;
    if (nameA !== nameB) return nameA - nameB;
    const authA = (a.basic.last_name ?? '').toLowerCase() === officialLast && (a.basic.first_name ?? '').toLowerCase() === officialFirst ? 0 : 1;
    const authB = (b.basic.last_name ?? '').toLowerCase() === officialLast && (b.basic.first_name ?? '').toLowerCase() === officialFirst ? 0 : 1;
    if (authA !== authB) return authA - authB;
    return String(a.basic.enumeration_date ?? '').localeCompare(String(b.basic.enumeration_date ?? '')) || a.number.localeCompare(b.number);
  });
  const person = people[0] ? doctorFromRecord(people[0]) : null;
  const official = doctorFromRecord(org);
  const title = org.basic?.authorized_official_title_or_position ?? '';
  if (official && /owner|president|physician|doctor|partner/i.test(title)) {
    const first = titlePhrase(org.basic?.authorized_official_first_name ?? '').toLowerCase();
    if (!person || !person.full.toLowerCase().includes(first)) return official;
  }
  return person;
}

const baseline = new Map(personalizationRows(source).map(row => [row.lead_id, row]));
const rows = [];
const stats = {business: 0, npi: 0, website: 0, none: 0, external: 0, list: 0, generic: 0};

for (const lead of leads) {
  const base = baseline.get(lead.leadId);
  const named = doctorFromBusinessName(lead.business);
  let doctor = named ? {last: named.last, full: named.full, source: 'business_name', url: '', detail: 'named in the practice name'} : null;
  const match = bestRecord(lead);
  if (match) {
    const orgDoctor = match.record.enumeration_type === 'NPI-2' ? individualAt(lead, match.record) ?? doctorFromRecord(match.record) : doctorFromRecord(match.record);
    if (!doctor && orgDoctor) {
      doctor = {
        last: orgDoctor.last,
        full: orgDoctor.full,
        source: 'npi',
        url: `https://npiregistry.cms.hhs.gov/api/?version=2.1&number=${orgDoctor.npi}`,
        detail: `NPI ${orgDoctor.npi} ${orgDoctor.full.replace(/^Dr\. /, '')} (${orgDoctor.kind}). ${match.rated.reasons.join(', ')}. ${recordName(match.record)}.`,
      };
    }
  }
  if (!doctor && base?.name_source === 'npi' && base.doctor_last_name) {
    doctor = {last: base.doctor_last_name, full: base.doctor_full_name, source: 'npi', url: base.name_source_url, detail: base.name_source_detail};
  }
  rows.push({lead, doctor, match});
}

const stillMissing = rows.filter(row => !row.doctor && /^https?:\/\//i.test(row.lead.website) && !DIRECTORY.test(row.lead.website) && row.lead.websiteStatus !== 'none' && row.lead.websiteStatus !== 'directory_only');
console.log(`Practice sites to read: ${stillMissing.length}`);
await pool(stillMissing, 4, async row => {
  try {
    const response = await fetch(row.lead.website, {headers: {'user-agent': 'command-center-medical-research/1.0'}, redirect: 'follow', signal: AbortSignal.timeout(8000)});
    if (!response.ok) return;
    const html = (await response.text()).slice(0, 400_000);
    if (/domain (is )?for sale|buy this domain|sedoparking|hugedomains|parked free/i.test(html)) return;
    const digits = html.replace(/\D/g, '');
    const confirms = (row.lead.phone && digits.includes(row.lead.phone.slice(-7)))
      || (row.lead.street.number && new RegExp(`\\b${row.lead.street.number}\\b`).test(html))
      || tokensOf(row.lead.business, cities).some(token => html.toLowerCase().includes(token));
    if (!confirms) return;
    const foundName = html.match(/\bDr\.?\s+([A-Z][a-z'’-]{2,20})\s+([A-Z][a-z'’-]{2,30})\b/);
    if (!foundName) return;
    const last = foundName[2];
    if (last.length < 3 || /^(as|at|in|of|on|to|by|or|an|the|and|for|md|do|dc)$/i.test(last)) return;
    row.doctor = {
      last,
      full: `Dr. ${foundName[1]} ${last}`,
      source: 'website',
      url: response.url || row.lead.website,
      detail: `Practice website shows Dr. ${foundName[1]} ${last}.`,
    };
  } catch { /* site did not load */ }
});

function sameFamily(record, family) {
  const recordFamily = familyOfRecord(record);
  if (family === 'med_spa') {
    return /spa|aesthetic|medspa|laser|cosmetic|dermatolog/i.test(recordName(record)) || recordFamily === 'plastic_surgery' || recordFamily === 'dermatology';
  }
  return recordFamily === family;
}

function competitorFor(lead, matchedNumber) {
  const external = registry.filter(record => {
    if (!active(record) || record.enumeration_type !== 'NPI-2') return false;
    if (record.number === matchedNumber) return false;
    if (recordPhones(record).has(lead.phone)) return false;
    const sameDoor = locations(record).some(address => {
      const street = streetParts(address.address_1);
      return lead.street.number && street.number === lead.street.number && lead.street.words.some(word => street.words.includes(word));
    });
    if (sameDoor) return false;
    if (!sameFamily(record, lead.family)) return false;
    const name = spokenClinicName(titlePhrase(recordName(record)));
    const folded = name.toLowerCase().replace(/[^a-z0-9]/g, '');
    if (!folded || leadNames.has(folded) || folded === lead.clinic.toLowerCase().replace(/[^a-z0-9]/g, '')) return false;
    return locations(record).some(address => (address.city ?? '').toLowerCase() === lead.cityKey && (address.state ?? '') === 'MA');
  });
  external.sort((a, b) => {
    const siteA = (a.endpoints ?? []).some(item => /^https?:\/\//i.test(item.endpoint ?? '') && !/fhir|direct/i.test(item.endpoint ?? '')) ? 0 : 1;
    const siteB = (b.endpoints ?? []).some(item => /^https?:\/\//i.test(item.endpoint ?? '') && !/fhir|direct/i.test(item.endpoint ?? '')) ? 0 : 1;
    if (siteA !== siteB) return siteA - siteB;
    return recordName(a).localeCompare(recordName(b));
  });
  const chosen = external[0];
  if (chosen) {
    const site = (chosen.endpoints ?? []).find(item => /^https?:\/\//i.test(item.endpoint ?? '') && !/fhir|direct/i.test(item.endpoint ?? ''));
    return {
      competitor: spokenClinicName(titlePhrase(recordName(chosen))),
      competitor_source: `NPI ${chosen.number} https://npiregistry.cms.hhs.gov/api/?version=2.1&number=${chosen.number}${site ? ` ${site.endpoint}` : ''}`,
      competitor_named: 'yes',
    };
  }
  return null;
}

const personalization = rows.map(({lead, doctor, match}) => {
  const base = baseline.get(lead.leadId);
  const chosen = doctor ?? {last: '', full: '', source: 'none', url: '', detail: ''};
  const external = competitorFor(lead, match?.record?.number ?? '');
  const competitor = external ?? (base.competitor_named === 'yes'
    ? {competitor: base.competitor, competitor_source: base.competitor_source, competitor_named: 'yes'}
    : {competitor: '', competitor_source: '', competitor_named: 'no'});
  if (chosen.source === 'business_name') stats.business++;
  else if (chosen.source === 'npi') stats.npi++;
  else if (chosen.source === 'website') stats.website++;
  else stats.none++;
  if (external) stats.external++;
  else if (competitor.competitor_named === 'yes') stats.list++;
  else stats.generic++;
  return {
    lead_id: lead.leadId,
    clinic_name: lead.clinic,
    doctor_last_name: chosen.last,
    doctor_full_name: chosen.full,
    name_found: chosen.last ? 'yes' : 'no',
    name_source: chosen.source,
    name_source_url: chosen.url,
    name_source_detail: chosen.detail,
    competitor: competitor.competitor,
    competitor_source: competitor.competitor_source,
    competitor_named: competitor.competitor_named,
  };
});

await writeFile(resolve(root, MEDICAL_PERSONALIZATION_FILE), renderPersonalization(personalization));
console.log(JSON.stringify(stats));
console.log(`Non-physician fallbacks: ${rows.filter(row => !row.doctor && isNonPhysicianLead(row.lead.category, row.lead.segment)).length}`);
