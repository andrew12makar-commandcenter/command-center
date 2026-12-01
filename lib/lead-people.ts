// "Ask for" names on Lead Intake: the owner and anyone else a business lists publicly, so the
// caller can open with "Hi, is this Mike?". Names only ever come from a public page (the
// import's owner/contact columns, or people/lead-people.csv with a source link and the
// sentence the name appeared in). Nothing here guesses or invents a name.
import {parseCsv} from './csv.ts';

export type Person = {name: string; role: string; source: string};

export const PEOPLE_FILE = 'people/lead-people.csv';
export const PEOPLE_HEADER = ['offer', 'lead_id', 'name', 'role', 'source_url', 'evidence', 'checked_at'] as const;

const ROLE_TAIL = /[\s,–—-]+(owner|co-owner|founder|co-founder|president|ceo|proprietor|manager)\.?$/i;

export function cleanName(raw: string): string {
  return raw.replace(/\s+/g, ' ').trim().replace(ROLE_TAIL, '').replace(/[,.;:]+$/, '').trim();
}

// Owners and decision-makers first, then managers, then everyone else (stable within a rank).
const rank = (role: string) => /\b(owner|co-owner|founder|co-founder|president|ceo|proprietor|principal|partner)\b/i.test(role) ? 0
  : /\b(manager|director|coordinator|office)\b/i.test(role) ? 1 : 2;
export const byRank = (a: Person, b: Person) => rank(a.role) - rank(b.role);

const httpUrl = (u: string) => /^https?:\/\//i.test(u) ? u : '';

// people/lead-people.csv -> {"offer:lead_id": Person[]}
export function parsePeople(csvText: string): Record<string, Person[]> {
  const [header = [], ...rows] = csvText ? parseCsv(csvText) : [];
  const at = (name: string) => header.indexOf(name);
  const out: Record<string, Person[]> = {};
  for (const row of rows) {
    const name = cleanName(row[at('name')] ?? '');
    if (!name) continue;
    const key = `${row[at('offer')]}:${row[at('lead_id')]}`;
    (out[key] ??= []).push({name, role: (row[at('role')] ?? '').trim(), source: httpUrl(row[at('source_url')] ?? '')});
  }
  for (const list of Object.values(out)) list.sort(byRank);
  return out;
}

// The owner/contact already on the lead row first, then any extra listed people; no repeats.
export function peopleFor(row: Record<string, string>, extra: Person[] = []): Person[] {
  const listed: Person[] = [
    {name: cleanName(row.public_owner_name ?? ''), role: (row.public_owner_role ?? '').trim() || 'owner', source: httpUrl(row.public_owner_source ?? '')},
    {name: cleanName(row.contact_name ?? ''), role: (row.contact_role ?? '').trim(), source: httpUrl(row.contact_source_url ?? '')},
    ...extra,
  ];
  const seen = new Set<string>();
  return listed.filter(p => {
    const key = p.name.toLowerCase();
    if (!p.name || seen.has(key) || [...seen].some(s => s.startsWith(key + ' '))) return false;
    seen.add(key);
    return true;
  });
}
