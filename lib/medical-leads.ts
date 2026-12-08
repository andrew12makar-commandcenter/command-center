// Medical Services call list. Rows are copied from the cleaned Greater Boston
// physician, med spa and cosmetic CSV. Phones are copied as written. A person
// is filled in only when that name is already in the business name next to a
// Dr / MD / DO / DC title. Nothing here invents a name, a phone or a price.
import {parseCsv} from './csv.ts';

export const MEDICAL_OFFER = 'medical_services';
export const MEDICAL_SOURCE_FILE = 'docs/medical-services/med-leads-cleaned.csv';
export const MEDICAL_IMPORT_FILE = 'docs/three-offer-leads/final/medical_services-import.csv';

export const WEBSITE_STATUSES = ['none', 'dead', 'parked', 'directory_only', 'outdated'] as const;

export const websiteStatusLabel: Record<string, string> = {
  none: 'No website',
  dead: 'Site not loading',
  parked: 'Parked site',
  directory_only: 'Directory listing only',
  outdated: 'Outdated site',
};

const SITE_SENTENCE: Record<string, string> = {
  none: "I couldn't find a website for the practice.",
  dead: "The website I found for the practice isn't loading.",
  parked: "The website I found looks parked, so patients aren't getting a working practice site.",
  directory_only: "What I found online is a directory listing, not the practice's own website.",
  outdated: "The practice website looks outdated and isn't set up well for phones.",
};

const DEGREE = /^(md|m\.d\.?|do|d\.o\.?|dc|d\.c\.?|dmd|dds|d\.d\.s\.?)$/i;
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
  return !later.some(clearerDegree) && /^(Md|Do|Dc|Dmd|Dds)$/.test(token);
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

export function medicalCallScript(input: {business: string; city: string; websiteStatus: string; askFor: string}): string {
  const place = input.city ? `${input.business} in ${input.city}` : input.business;
  const who = input.askFor
    ? `May I speak with ${input.askFor}, or with the owner or the practice manager?`
    : 'May I speak with the owner or the practice manager?';
  const site = SITE_SENTENCE[input.websiteStatus] ?? 'I was looking at how patients find the practice online.';
  return [
    `Open: Hi, this is Andrew. Is this ${place}? ${who}`,
    `Ask: I help local practices with their websites. ${site} I can put up a straightforward mobile-friendly site so patients can find you, book, and come back.`,
    'Close: Would ten minutes this week to look at an example be useful?',
    'If they already have it covered: Understood. Thanks for your time.',
    `Voicemail: Hi, this is Andrew calling for ${input.business}. I had a short question about the practice website. You can reach me at [your callback number].`,
  ].join('\n');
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

export function medicalImportRows(csvText: string): MedicalImportRow[] {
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
    const phone = get('phone');
    if (phone.replace(/\D/g, '').length < 10) throw new Error(`${leadId} has no usable phone in the source file.`);
    const business = get('business_name');
    const city = get('city');
    const websiteStatus = get('website_status');
    const names = namesInBusiness(business);
    const askFor = names.join(' and ');
    const script = medicalCallScript({business, city, websiteStatus, askFor});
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
      contact_role: askFor ? 'named in the practice name' : '',
      contact_source_url: '',
      public_owner_name: '',
      public_owner_role: '',
      public_owner_source: '',
      identity_url: '',
      phone_checked_at_et: '',
      opener: script.split('\n')[0] ?? '',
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

export function buildMedicalImportCsv(csvText: string): string {
  return renderMedicalImport(medicalImportRows(csvText));
}
