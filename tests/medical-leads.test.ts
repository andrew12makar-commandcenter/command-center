import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {CALL_LIST_OFFERS, OFFERS, offerOf} from '../lib/offer-leads.ts';
import {parseCsv} from '../lib/csv.ts';
import {normalizedHeader} from '../lib/csv.ts';
import {
  MEDICAL_IMPORT_FILE,
  MEDICAL_SOURCE_FILE,
  buildMedicalImportCsv,
  isChiropracticLead,
  medicalCallScript,
  medicalImportRows,
  namesInBusiness,
} from '../lib/medical-leads.ts';

const source = readFileSync(MEDICAL_SOURCE_FILE, 'utf8');
const rows = medicalImportRows(source);

test('the call list shows Medical Services and keeps Event Promotion archived', () => {
  assert.deepEqual(CALL_LIST_OFFERS, ['missed_call_recovery', 'customer_retention', 'medical_services']);
  assert.equal(OFFERS.includes('event_promotion'), true);
  assert.equal(offerOf({offer: 'event_promotion'}), 'event_promotion');
  assert.equal(offerOf({offer: 'medical_services'}), 'medical_services');
});

test('a name is copied only when the business name already states it', () => {
  assert.deepEqual(namesInBusiness('Godin & Hausmann Chiropractic'), []);
  assert.deepEqual(namesInBusiness('Back Bay Md Llc'), []);
  assert.deepEqual(namesInBusiness('Chiropractic Health - Dr. Diane Arrigo'), ['Dr. Diane Arrigo']);
  assert.deepEqual(namesInBusiness('Hung Do, M.D., P.C.'), ['Hung Do']);
  assert.deepEqual(namesInBusiness('Hung Do,M.D.,P.C.'), ['Hung Do']);
  assert.deepEqual(namesInBusiness('Olivia Lanna Md Ma'), ['Olivia Lanna']);
  assert.deepEqual(namesInBusiness('Becky Lansky Do'), ['Becky Lansky']);
  assert.deepEqual(namesInBusiness('Frank Twarog Md And Curtis Moody Md Llp'), ['Frank Twarog', 'Curtis Moody']);
  assert.deepEqual(namesInBusiness('Spine & Pain Institute Of New England, Tomoya Sakai, Md'), ['Tomoya Sakai']);
  assert.deepEqual(namesInBusiness('Dr Li\'s Clinic'), ['Dr. Li']);
  assert.deepEqual(namesInBusiness('New England Center for Plastic Surgery: Dr. Kenneth Marshall'), ['Dr. Kenneth Marshall']);
  for (const row of rows) {
    assert.equal(row.public_owner_name, '');
    if (!row.contact_name) continue;
    const folded = row.business_name.toLowerCase();
    for (const part of row.contact_name.replace(/^Dr\.\s+/i, '').split(/\s+\band\s+/i)) {
      for (const token of part.split(/\s+/)) {
        assert.equal(folded.includes(token.replace(/\.$/, '').toLowerCase()), true, `${row.lead_id} ${row.contact_name}`);
      }
    }
  }
});

test('the script follows the website status and does not invent a price', () => {
  const none = medicalCallScript({business: 'Example Practice', city: 'Milford', websiteStatus: 'none', askFor: ''});
  const old = medicalCallScript({business: 'Example Practice', city: 'Milford', websiteStatus: 'outdated', askFor: 'Dr. Ada Lovelace'});
  assert.match(none, /couldn't find a website/);
  assert.match(none, /owner or the practice manager/);
  assert.match(old, /outdated/);
  assert.match(old, /Dr\. Ada Lovelace/);
  assert.doesNotMatch(none, /\$\d/);
  assert.equal(rows.filter(row => row.website_status === 'none' && /couldn't find a website/.test(row.full_call_script)).length,
    rows.filter(row => row.website_status === 'none').length);
  assert.equal(rows.filter(row => row.website_status === 'outdated' && /outdated/.test(row.full_call_script)).length,
    rows.filter(row => row.website_status === 'outdated').length);
});

test('imports 632 leads, keeps chiropractic, and matches the committed call list', () => {
  assert.equal(rows.length, 632);
  assert.equal(new Set(rows.map(row => row.lead_id)).size, 632);
  assert.equal(rows.filter(row => row.is_chiropractic === 'yes').length, 115);
  assert.equal(isChiropracticLead('health', 'chiropractic'), true);
  const sourceRows = parseCsv(source);
  const header = sourceRows[0] ?? [];
  const phoneAt = header.indexOf('phone');
  const idAt = header.indexOf('lead_id');
  const byId = new Map(sourceRows.slice(1).map(row => [row[idAt], row[phoneAt]]));
  for (const row of rows) assert.equal(row.phone, byId.get(row.lead_id));
  assert.deepEqual(rows.map(row => row.grade).filter(grade => grade === 'A').length, 190);
  const rendered = buildMedicalImportCsv(source);
  assert.equal(rendered, buildMedicalImportCsv(source));
  assert.equal(readFileSync(MEDICAL_IMPORT_FILE, 'utf8'), rendered);
  const [importedHeader] = parseCsv(rendered);
  assert.equal(normalizedHeader(importedHeader?.[0] ?? ''), 'leadid');
});
