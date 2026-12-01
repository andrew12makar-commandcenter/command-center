import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {cleanName, parsePeople, peopleFor, PEOPLE_HEADER} from '../lib/lead-people.ts';
import {parseCsv} from '../lib/csv.ts';

test('cleanName drops a role stuck on the end of a name', () => {
  assert.equal(cleanName('David Murphy President'), 'David Murphy');
  assert.equal(cleanName(' Errin  Ferreira, owner '), 'Errin Ferreira');
  assert.equal(cleanName('Christine'), 'Christine');
});

test('peopleFor lists the owner, the contact and extra names once each', () => {
  const row = {public_owner_name: 'Benjamin Aguirre', public_owner_role: 'owner', public_owner_source: 'https://example.com/about',
    contact_name: 'Benjamin Aguirre', contact_role: 'owner', contact_source_url: ''};
  const extra = [{name: 'Benjamin', role: 'owner', source: ''}, {name: 'Maria Lopez', role: 'office manager', source: 'https://example.com/team'}];
  assert.deepEqual(peopleFor(row, extra).map(p => p.name), ['Benjamin Aguirre', 'Maria Lopez']);
  assert.deepEqual(peopleFor({}), []);
});

test('parsePeople keys names by offer and lead and ignores non-http sources', () => {
  const csv = 'offer,lead_id,name,role,source_url,evidence,checked_at\nmissed_call_recovery,PHN-1,Mike Smith,owner,javascript:x,"Mike Smith, owner",2026-12-01\n';
  assert.deepEqual(parsePeople(csv), {'missed_call_recovery:PHN-1': [{name: 'Mike Smith', role: 'owner', source: ''}]});
  assert.deepEqual(parsePeople(''), {});
});

test('owners sort ahead of staff', () => {
  const csv = 'offer,lead_id,name,role,source_url,evidence,checked_at\nx,A-1,Amy Stylist,stylist,,e,d\nx,A-1,Bo Boss,owner,,e,d\nx,A-1,Cy Desk,office manager,,e,d\n';
  assert.deepEqual(parsePeople(csv)['x:A-1'].map(p => p.name), ['Bo Boss', 'Cy Desk', 'Amy Stylist']);
});

test('the people file has the expected header and every name appears in its evidence', () => {
  const [header, ...rows] = parseCsv(readFileSync(new URL('../docs/three-offer-leads/final/people/lead-people.csv', import.meta.url), 'utf8'));
  assert.deepEqual(header, [...PEOPLE_HEADER]);
  for (const r of rows) {
    assert.ok(/^https?:\/\//.test(r[4]), `${r[1]} needs a source link`);
    assert.ok(r[5].toLowerCase().includes(r[2].toLowerCase()), `${r[1]}: "${r[2]}" must appear in its evidence`);
  }
});
