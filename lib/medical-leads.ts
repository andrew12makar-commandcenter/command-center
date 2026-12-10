// Medical Services call list. Rows are copied from the cleaned Greater Boston
// physician, med spa and cosmetic CSV. Phones are copied as written. Doctor
// names come from the practice name, or from a registry record already checked
// for that lead. Competitors in this pass are other leads in the same town and
// the same kind of practice. Nothing here invents a name, a phone or a price.
import {parseCsv} from './csv.ts';

export const MEDICAL_OFFER = 'medical_services';
export const MEDICAL_SOURCE_FILE = 'docs/medical-services/med-leads-cleaned.csv';
export const MEDICAL_IMPORT_FILE = 'docs/three-offer-leads/final/medical_services-import.csv';
export const MEDICAL_PERSONALIZATION_FILE = 'docs/medical-services/personalization.csv';

export const WEBSITE_STATUSES = ['none', 'dead', 'parked', 'directory_only', 'outdated'] as const;

export const websiteStatusLabel: Record<string, string> = {
  none: 'No website',
  dead: 'Site not loading',
  parked: 'Parked site',
  directory_only: 'Directory listing only',
  outdated: 'Outdated site',
};

const DEGREE = /^(md|m\.d\.?|do|d\.o\.?|dc|d\.c\.?|dmd|dds|d\.d\.s\.?|dpm|d\.p\.m\.?)$/i;
const DR = /^dr\.?$/i;
const SUFFIX = /^(llc|l\.l\.c\.?|inc|pc|p\.c\.?|pllc|llp|pa|p\.a\.?|facs|f\.a\.c\.s\.?|facog|mph|jr\.?|sr\.?|ii|iii|iv|dba)$/i;
const STOP = /^(clinic|clinics|office|center|centre|practice|associates?|chiropractic|chiropractor|health|wellness|medical|medicine|internal|family|surgical|surgery|plastic|podiatry|ophthalmology|comprehensive|spine|pain|institute|group|natural|women|caring|new|england|back|bay|advantage|of|the|for|&)$/i;

const nameToken = (token: string) => /^(?:[A-Z]\.|[A-Z][a-zA-Z''.-]*)$/.test(token);

function clearerDegree(token: string): boolean {
  return DEGREE.test(token) && (/[.]/.test(token) || token === token.toUpperCase() || token === token.toLowerCase());
}

// Title-case "Md" / "Do" / "Dc" counts unless a later token is already a clearer
// degree ("Hung Do, M.D." — Do is the surname, M.D. is the degree).
function isDegree(token: string, later: string[]): boolean {
  if (!DEGREE.test(token)) return false;
  if (clearerDegree(token)) return true;
  return !later.some(clearerDegree) && /^(Md|Do|Dc|Dmd|Dds|Dpm)$/.test(token);
}

function tokenize(clause: string): string[] {
  return clause.replace(/['’]s\b/g, '').split(/[\s,]+/).map(part => part.trim()).filter(Boolean);
}

function personFromClause(clause: string): string | null {
  const tokens = tokenize(clause);
  const credAt = tokens.findIndex((token, index) => DR.test(token) || isDegree(token, tokens.slice(index + 1)));
  if (credAt < 0) return null;
  const hadDr = tokens.some(token => DR.test(token));
  const before: string[] = [];
  for (let i = credAt - 1; i >= 0; i--) {
    const token = tokens[i]!;
    if (SUFFIX.test(token) || DR.test(token) || isDegree(token, tokens.slice(i + 1))) continue;
    if (STOP.test(token.replace(/\.$/, '')) || !nameToken(token)) break;
    before.push(token);
  }
  before.reverse();
  const after: string[] = [];
  if (DR.test(tokens[credAt]!)) {
    for (let i = credAt + 1; i < tokens.length; i++) {
      const token = tokens[i]!;
      if (isDegree(token, tokens.slice(i + 1)) || SUFFIX.test(token) || STOP.test(token.replace(/\.$/, ''))) break;
      if (!nameToken(token)) break;
      after.push(token);
    }
  }
  const parts = [...before, ...after];
  if (!parts.length || (parts.length < 2 && !hadDr)) return null;
  return `${hadDr ? 'Dr. ' : ''}${parts.join(' ')}`;
}

/** People already written in the business name. Empty when the name does not say who. */
export function namesInBusiness(businessName: string): string[] {
  const text = businessName.replace(/\s+/g, ' ').trim();
  const found: string[] = [];
  for (const clause of text.split(/\s+\band\b\s+|\s+[-–—:|]\s+/i)) {
    const person = personFromClause(clause);
    if (!person) continue;
    const folded = text.toLowerCase();
    const present = person.replace(/^Dr\.\s+/i, '').split(/\s+/).every(part => folded.includes(part.replace(/\.$/, '').toLowerCase()));
    if (present) found.push(person);
  }
  return [...new Set(found)];
}

export function isChiropracticLead(category: string, notes: string): boolean {
  return category.trim().toLowerCase() === 'chiropractic' || /chiropractic/i.test(notes);
}

const LEGAL_SUFFIX = /^(llc|l\.l\.c\.?|inc|incorporated|pc|p\.c\.?|pllc|p\.l\.l\.c\.?|llp|l\.l\.p\.?|pa|p\.a\.?|corp|corporation|ltd|limited|co|company)$/i;
const INITIAL = /^[A-Za-z]\.?$/;
const GENERATION = /^(jr|sr|ii|iii|iv|v)$/i;
// Second word of an unpunctuated "LAST FIRST" registry name in this file.
const INVERTED_GIVEN = new Set(['george', 'kenneth', 'paul', 'tammy']);

/** Clinic name as it should be said. Drops legal suffixes. A DBA uses the trade name. */
export function spokenClinicName(businessName: string): string {
  let text = businessName.replace(/\s+/g, ' ').trim();
  const dba = text.split(/\s+dba\s+/i);
  if (dba.length > 1) text = dba[dba.length - 1]!.trim();
  const tokens = text.split(/\s+/).filter(token => !LEGAL_SUFFIX.test(token.replace(/[.,:;]+$/g, '')));
  text = tokens.join(' ').replace(/\s+,/g, ',').replace(/,\s*,/g, ', ').replace(/[,\s]+$/g, '').replace(/\s{2,}/g, ' ').trim();
  return text || businessName.replace(/\s+/g, ' ').trim();
}

export function isNonPhysicianLead(category: string, segment: string): boolean {
  if (segment.trim().toLowerCase() === 'cosmetic_practice') return false;
  if (segment.trim().toLowerCase() === 'med_spa') return true;
  return /^(medical_spa|laser_hair_removal|spa|beauty_salon|skin_care_and_makeup|hair_removal|day_spa|tattoo_removal|body_contouring|weight_loss_center)$/i.test(category.trim());
}

export function practiceFamily(category: string, segment: string, notes: string): string {
  if (isChiropracticLead(category, notes)) return 'chiropractic';
  const cat = category.trim().toLowerCase();
  if (segment.trim().toLowerCase() === 'med_spa' || /^(medical_spa|laser_hair_removal|spa|beauty_salon|skin_care_and_makeup|hair_removal|day_spa|tattoo_removal|body_contouring|weight_loss_center)$/.test(cat)) return 'med_spa';
  if (/plastic|cosmetic/.test(cat) || segment.trim().toLowerCase() === 'cosmetic_practice') return 'plastic_surgery';
  if (/podiat/.test(cat)) return 'podiatry';
  if (/ophthal|optom|retina|lasik|refractive/.test(cat)) return 'eye';
  if (/dermat/.test(cat)) return 'dermatology';
  if (/obstetric|gynecol/.test(cat)) return 'obgyn';
  if (/ortho/.test(cat)) return 'orthopedics';
  if (/pediatric|paediatric/.test(cat)) return 'pediatrics';
  if (/psych/.test(cat)) return 'psychiatry';
  if (/urolog/.test(cat)) return 'urology';
  if (/cardio/.test(cat)) return 'cardiology';
  if (/gastro/.test(cat)) return 'gastroenterology';
  if (/neuro/.test(cat)) return 'neurology';
  if (/endocrin/.test(cat)) return 'endocrinology';
  if (/allerg|immunolog/.test(cat)) return 'allergy';
  if (/\bent\b|otolar|ear_nose/.test(cat)) return 'ent';
  if (/family|general practice/.test(cat)) return 'family_medicine';
  if (/internal/.test(cat)) return 'internal_medicine';
  if (/pain|spine/.test(cat)) return 'pain';
  if (/sport/.test(cat)) return 'sports_medicine';
  if (/surg/.test(cat)) return 'surgery';
  return cat.replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, ' ').replace(/\s+/g, ' ').trim() || 'health_care';
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function commaBeforeDegree(businessName: string): boolean {
  return /,\s*(m\.?d\.?|d\.?o\.?|d\.?c\.?|d\.?m\.?d\.?|d\.?d\.?s\.?|d\.?p\.?m\.?)\b/i.test(businessName);
}

/** Last name of a doctor already written in the business name. Null when the name does not say who. */
export function doctorFromBusinessName(businessName: string): {last: string; full: string} | null {
  const [person] = namesInBusiness(businessName);
  if (!person) return null;
  const hadDr = /^Dr\.\s/i.test(person);
  const tokens = person.replace(/^Dr\.\s+/i, '').split(/\s+/).filter(Boolean);
  while (tokens.length && GENERATION.test(tokens[tokens.length - 1]!.replace(/\./g, ''))) tokens.pop();
  if (!tokens.length) return null;
  let last = tokens[tokens.length - 1]!;
  let given = tokens.slice(0, -1);
  if (tokens.length >= 2 && new RegExp(`\\b${escapeRegExp(tokens[0]!)}\\s*,\\s*${escapeRegExp(tokens[1]!)}\\b`, 'i').test(businessName)) {
    last = tokens[0]!;
    given = tokens.slice(1);
  } else if (tokens.length >= 3 && INITIAL.test(tokens[tokens.length - 1]!)) {
    last = tokens[0]!;
    given = tokens.slice(1, -1);
  } else if (hadDr || given.some(token => INITIAL.test(token)) || commaBeforeDegree(businessName)) {
    last = tokens[tokens.length - 1]!;
    given = tokens.slice(0, -1);
  } else if (tokens.length === 2 && !hadDr && INVERTED_GIVEN.has(tokens[1]!.toLowerCase()) && !INVERTED_GIVEN.has(tokens[0]!.toLowerCase())) {
    last = tokens[0]!;
    given = tokens.slice(1);
  }
  if (!hadDr && tokens.length === 2 && INVERTED_GIVEN.has(last.toLowerCase()) && !INVERTED_GIVEN.has(tokens[0]!.toLowerCase())) {
    given = [last];
    last = tokens[0]!;
  }
  last = last.replace(/\.$/, '');
  if (last.length < 2) return null;
  const full = `Dr. ${[...given, last].join(' ').replace(/\s+/g, ' ').trim()}`;
  return {last, full};
}

// Registry matches already checked against the practice name, phone or address.
// Phase 1 only. Later lookups belong in the personalization file, not new guesses.
const LOOKED_UP_DOCTORS: Record<string, {last: string; full: string; url: string; detail: string}> = {
  'MED-0001': {
    last: 'Hausmann',
    full: 'Dr. Mark Hausmann',
    url: 'https://npiregistry.cms.hhs.gov/api/?version=2.1&number=1255411377',
    detail: 'NPI-1 1255411377 Mark Thomas Hausmann, D.C., president of GODIN & HAUSMANN CHIROPRACTIC, PC (NPI-2 1649350802). Registry location is 90 Mendon St, Bellingham, not this lead\'s Milford address.',
  },
  'MED-0002': {
    last: 'Wilson',
    full: 'Dr. Joseph Wilson',
    url: 'https://npiregistry.cms.hhs.gov/api/?version=2.1&number=1962492090',
    detail: 'NPI-2 1962492090 Greater Milford Ear Nose and Throat. Authorized official Joseph Neil Wilson, MD, President. Phone matches this lead. Registry street is 42 Cape Rd, not 308 S Main St.',
  },
  'MED-0003': {
    last: 'Jons',
    full: 'Dr. Dirk Jons',
    url: 'https://npiregistry.cms.hhs.gov/api/?version=2.1&number=1750684031',
    detail: 'NPI-2 1750684031 Johns Chiropractic, LLC at 291 Main St, Milford. Phone matches. Authorized official Dirk Jons, D.C., Owner. The registry spells the surname Jons and the organization Johns.',
  },
  'MED-0006': {
    last: 'Seitz',
    full: 'Dr. Kenneth Seitz',
    url: 'https://npiregistry.cms.hhs.gov/api/?version=2.1&number=1447277009',
    detail: 'NPI-1 1447277009 Kenneth William Seitz, D.C., at 171 Main St, Milford. Phone matches Seitz Specific Chiropractic (NPI-2 1861066284).',
  },
};

export function medicalGreeting(lastName: string, nonPhysician: boolean): string {
  if (lastName) return `Hi Dr. ${lastName},`;
  return nonPhysician ? 'Hi there,' : 'Hi, Doctor,';
}

export function competitorClosing(clinicName: string, competitorName: string): string {
  if (competitorName) {
    return `And no pressure at all if the timing isn't right. We're also talking with a few practices nearby, like ${competitorName}, so I just didn't want you to miss out on a spot if this sounds like a fit for ${clinicName}.`;
  }
  return `And no pressure at all if the timing isn't right. We're also talking with a few other practices nearby, so I just didn't want you to miss out on a spot if this sounds like a fit for ${clinicName}.`;
}

export function medicalCallScript(input: {clinicName: string; greeting: string; competitorName: string}): string {
  const close = competitorClosing(input.clinicName, input.competitorName);
  return [
    `Subject Line: Quick question about ${input.clinicName}'s patient volume`,
    '',
    'Opening (Personal Story):',
    `"${input.greeting} my name is Andrew Makar I was the Office Manager at Clifton Cosmetic Center in Clifton, NJ until last month when I officially moved to Brighton as I will be matriculating in medical school starting July (Boston University Chobanian & Avedisian School of Medicine). During my exit interview, my father told me something that's been eating away at him."`,
    '',
    '[Pause for effect]',
    '',
    '"He said his patients are getting harder to book. Average wait time has gone from 2 weeks to 3 months. And he\'s been getting cold calls from patients who booked with him, asking for lower rates."',
    '',
    'Position (Elegant Solution):',
    '"That\'s why we exist. We\'re a group of medical students working under a nonprofit called campus2care, Brighton\'s leading platform for top medical practices. Here\'s what happens when you partner with us:"',
    '- You get access to our talent pipeline: Access to 300+ medical students working under their nonprofit — you can recruit top talent before they even graduate',
    '- Mentorship network: 100+ established doctors serving as personal mentors and business advisors for your practice',
    '- Operations platform: Full-stack tools including CRM, phone automation, social media lead generation, and website templates — the boring stuff you don\'t want to handle',
    '- Pipeline development: Annual events where you can speak to undergraduates and build your referral network before they graduate',
    '',
    'Authority (Social Proof):',
    '"Our network includes Dr. Alahmad and Dr. Vinent Hu from Harvard T.H. Chan School of Public Health and we\'re the official referral partner of Commonwealth Outreach Mentorship Program."',
    '',
    'Scarcity + Urgency (FOMO):',
    '"We\'re onboarding 12 new practices this quarter. We\'ve already committed 8 of our 12 slots. If you\'re not in the waitlist by Friday, you\'ll be competing with practices that already have our full attention."',
    '',
    'Greed (ROI):',
    '',
    'Closing:',
    '"Here\'s what I recommend: Let\'s set up a zoom meeting for Friday Morning outlining next steps for implementation and the paperwork and red tape we have to cut through, and we\'ll aim to start the warm-up campaign Monday."',
    '',
    `"${close}"`,
  ].join('\n');
}

export const PERSONALIZATION_COLUMNS = [
  'lead_id', 'clinic_name', 'doctor_last_name', 'doctor_full_name', 'name_found', 'name_source',
  'name_source_url', 'name_source_detail', 'competitor', 'competitor_source', 'competitor_named',
] as const;

export type PersonalizationRow = Record<(typeof PERSONALIZATION_COLUMNS)[number], string>;

function zip5(postcode: string): number {
  const match = postcode.match(/\d{5}/);
  return match ? Number(match[0]) : -1;
}

function streetNumber(street: string): number {
  const match = street.match(/^\s*(\d+)/);
  return match ? Number(match[1]) : -1;
}

/** Doctors named in the practice, the few registry matches already checked, and a same-town same-category lead as the competitor. */
export function personalizationRows(csvText: string): PersonalizationRow[] {
  const [header = [], ...records] = parseCsv(csvText);
  const at = (name: string) => header.indexOf(name);
  const leads = records.map(record => {
    const get = (name: string) => (record[at(name)] ?? '').trim();
    const business = get('business_name');
    return {
      leadId: get('lead_id'),
      business,
      clinicName: spokenClinicName(business),
      city: get('city').toLowerCase(),
      family: practiceFamily(get('category'), get('segment'), get('notes')),
      zip: zip5(get('postcode')),
      streetNo: streetNumber(get('street')),
    };
  });
  return leads.map(lead => {
    const named = doctorFromBusinessName(lead.business);
    const lookedUp = named ? undefined : LOOKED_UP_DOCTORS[lead.leadId];
    const last = named?.last ?? lookedUp?.last ?? '';
    const others = leads.filter(other => other.leadId !== lead.leadId && other.city === lead.city && other.family === lead.family && other.clinicName.toLowerCase() !== lead.clinicName.toLowerCase());
    others.sort((a, b) => {
      const zipA = lead.zip >= 0 && a.zip >= 0 ? Math.abs(lead.zip - a.zip) : 99;
      const zipB = lead.zip >= 0 && b.zip >= 0 ? Math.abs(lead.zip - b.zip) : 99;
      if (zipA !== zipB) return zipA - zipB;
      const streetA = lead.streetNo >= 0 && a.streetNo >= 0 ? Math.abs(lead.streetNo - a.streetNo) : 99999;
      const streetB = lead.streetNo >= 0 && b.streetNo >= 0 ? Math.abs(lead.streetNo - b.streetNo) : 99999;
      if (streetA !== streetB) return streetA - streetB;
      return a.leadId < b.leadId ? -1 : 1;
    });
    const competitor = others[0];
    const row: PersonalizationRow = {
      lead_id: lead.leadId,
      clinic_name: lead.clinicName,
      doctor_last_name: last,
      doctor_full_name: named?.full ?? lookedUp?.full ?? '',
      name_found: last ? 'yes' : 'no',
      name_source: named ? 'business_name' : lookedUp ? 'npi' : 'none',
      name_source_url: lookedUp?.url ?? '',
      name_source_detail: named ? 'named in the practice name' : lookedUp?.detail ?? '',
      competitor: competitor?.clinicName ?? '',
      competitor_source: competitor ? `lead list ${competitor.leadId}` : '',
      competitor_named: competitor ? 'yes' : 'no',
    };
    return row;
  });
}

export function renderPersonalization(rows: PersonalizationRow[]): string {
  const lines = [PERSONALIZATION_COLUMNS.map(cell).join(',')];
  for (const row of rows) lines.push(PERSONALIZATION_COLUMNS.map(column => cell(row[column])).join(','));
  return `${lines.join('\n')}\n`;
}

export function parsePersonalization(text: string): Map<string, PersonalizationRow> {
  const [header = [], ...records] = parseCsv(text);
  const at = (name: string) => header.indexOf(name);
  for (const name of PERSONALIZATION_COLUMNS) if (at(name) < 0) throw new Error(`Personalization CSV is missing ${name}.`);
  const out = new Map<string, PersonalizationRow>();
  for (const record of records) {
    const row = Object.fromEntries(PERSONALIZATION_COLUMNS.map(name => [name, (record[at(name)] ?? '').trim()])) as PersonalizationRow;
    if (!row.lead_id) continue;
    if (out.has(row.lead_id)) throw new Error(`Duplicate personalization for ${row.lead_id}.`);
    out.set(row.lead_id, row);
  }
  return out;
}

export const MEDICAL_IMPORT_COLUMNS = [
  'lead_id', 'offer', 'grade', 'business_name', 'category', 'segment', 'street', 'city', 'state', 'postcode',
  'phone', 'phone_source', 'phone_conflict', 'alt_phone', 'website', 'website_status', 'website_signals',
  'contact_name', 'contact_role', 'contact_source_url',
  'public_owner_name', 'public_owner_role', 'public_owner_source',
  'identity_url', 'phone_checked_at_et', 'opener', 'full_call_script',
  'notes', 'is_chiropractic', 'source', 'checked_at',
] as const;

function cell(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
}

export type MedicalImportRow = Record<(typeof MEDICAL_IMPORT_COLUMNS)[number], string>;

export function medicalImportRows(csvText: string, personalizationText: string): MedicalImportRow[] {
  const personalization = parsePersonalization(personalizationText);
  const [header = [], ...records] = parseCsv(csvText);
  const at = (name: string) => header.indexOf(name);
  const need = ['lead_id', 'grade', 'business_name', 'category', 'segment', 'phone', 'website_status', 'notes'];
  for (const name of need) if (at(name) < 0) throw new Error(`Medical leads CSV is missing ${name}.`);
  const seen = new Set<string>();
  return records.map(record => {
    const get = (name: string) => (record[at(name)] ?? '').trim();
    const leadId = get('lead_id');
    if (!/^MED-\d{4}$/.test(leadId)) throw new Error(`Unexpected medical lead id ${leadId || '(blank)'}.`);
    if (seen.has(leadId)) throw new Error(`Duplicate medical lead id ${leadId}.`);
    seen.add(leadId);
    const personal = personalization.get(leadId);
    if (!personal) throw new Error(`Missing personalization for ${leadId}.`);
    const phone = get('phone');
    if (phone.replace(/\D/g, '').length < 10) throw new Error(`${leadId} has no usable phone in the source file.`);
    const business = get('business_name');
    const city = get('city');
    const websiteStatus = get('website_status');
    const clinicName = personal.clinic_name || spokenClinicName(business);
    const greeting = medicalGreeting(personal.doctor_last_name, isNonPhysicianLead(get('category'), get('segment')));
    const competitorName = personal.competitor_named === 'yes' ? personal.competitor : '';
    const script = medicalCallScript({clinicName, greeting, competitorName});
    const names = namesInBusiness(business);
    let askFor = names.join(' and ');
    let contactRole = askFor ? 'named in the practice name' : '';
    let contactSource = '';
    if (!askFor && personal.name_found === 'yes' && personal.doctor_full_name) {
      askFor = personal.doctor_full_name;
      contactRole = personal.name_source === 'website' ? 'practice website' : 'NPI registry';
      contactSource = personal.name_source_url;
    }
    const opener = (script.split('\n').find(line => line.startsWith('"Hi ')) ?? '').replace(/^"|"$/g, '');
    const row: MedicalImportRow = {
      lead_id: leadId,
      offer: MEDICAL_OFFER,
      grade: get('grade'),
      business_name: business,
      category: get('category'),
      segment: get('segment'),
      street: get('street'),
      city,
      state: get('state'),
      postcode: get('postcode'),
      phone,
      phone_source: get('phone_source'),
      phone_conflict: get('phone_conflict'),
      alt_phone: get('alt_phone'),
      website: get('website'),
      website_status: websiteStatus,
      website_signals: get('website_signals'),
      contact_name: askFor,
      contact_role: contactRole,
      contact_source_url: contactSource,
      public_owner_name: '',
      public_owner_role: '',
      public_owner_source: '',
      identity_url: '',
      phone_checked_at_et: '',
      opener,
      full_call_script: script,
      notes: get('notes'),
      is_chiropractic: isChiropracticLead(get('category'), get('notes')) ? 'yes' : 'no',
      source: get('source'),
      checked_at: get('checked_at'),
    };
    return row;
  });
}

export function renderMedicalImport(rows: MedicalImportRow[]): string {
  const lines = [MEDICAL_IMPORT_COLUMNS.map(cell).join(',')];
  for (const row of rows) lines.push(MEDICAL_IMPORT_COLUMNS.map(column => cell(row[column])).join(','));
  return `${lines.join('\n')}\n`;
}

export function buildMedicalImportCsv(csvText: string, personalizationText: string): string {
  return renderMedicalImport(medicalImportRows(csvText, personalizationText));
}
