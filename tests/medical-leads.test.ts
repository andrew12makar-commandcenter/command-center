import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {CALL_LIST_OFFERS, OFFERS, offerOf} from '../lib/offer-leads.ts';
import {parseCsv} from '../lib/csv.ts';
import {normalizedHeader} from '../lib/csv.ts';
import {
  MEDICAL_IMPORT_FILE,
  MEDICAL_PERSONALIZATION_FILE,
  MEDICAL_SOURCE_FILE,
  buildMedicalImportCsv,
  doctorFromBusinessName,
  isChiropracticLead,
  isNonPhysicianLead,
  medicalCallScript,
  medicalImportRows,
  namesInBusiness,
  parsePersonalization,
  personalizationRows,
  renderPersonalization,
  spokenClinicName,
} from '../lib/medical-leads.ts';

const source = readFileSync(MEDICAL_SOURCE_FILE, 'utf8');
const personalizationText = readFileSync(MEDICAL_PERSONALIZATION_FILE, 'utf8');
const personalization = parsePersonalization(personalizationText);
const rows = medicalImportRows(source, personalizationText);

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
    if (row.contact_role === 'NPI registry' || row.contact_role === 'practice website') {
      assert.match(row.contact_name, /^Dr\. /);
      assert.match(row.contact_source_url, /^https?:\/\//);
      continue;
    }
    assert.equal(row.contact_role, 'named in the practice name');
    const folded = row.business_name.toLowerCase();
    for (const part of row.contact_name.replace(/^Dr\.\s+/i, '').split(/\s+\band\s+/i)) {
      for (const token of part.split(/\s+/)) {
        assert.equal(folded.includes(token.replace(/\.$/, '').toLowerCase()), true, `${row.lead_id} ${row.contact_name}`);
      }
    }
  }
});

const CHAN = 'Our network includes Dr. Alahmad and Dr. Vinent Hu from Harvard T.H. Chan School of Public Health and we\'re the official referral partner of Commonwealth Outreach Mentorship Program.';

test('the script uses Andrew\'s template, fills the blanks, and does not invent a price', () => {
  assert.deepEqual(spokenClinicName('Milford-Franklin Eye Center, LLC'), 'Milford-Franklin Eye Center');
  assert.deepEqual(spokenClinicName('Hung Do, M.D., P.C.'), 'Hung Do, M.D.');
  assert.deepEqual(spokenClinicName('Melissa Clough, M.d., P.c. Dba Caring For Women'), 'Caring For Women');
  assert.deepEqual(doctorFromBusinessName('Chiropractic Health - Dr. Diane Arrigo'), {last: 'Arrigo', full: 'Dr. Diane Arrigo'});
  assert.deepEqual(doctorFromBusinessName('Hung Do, M.D., P.C.'), {last: 'Do', full: 'Dr. Hung Do'});
  assert.deepEqual(doctorFromBusinessName('Kennedy Michael G Md'), {last: 'Kennedy', full: 'Dr. Michael Kennedy'});
  assert.deepEqual(doctorFromBusinessName('Yoo, Jeongho DC'), {last: 'Yoo', full: 'Dr. Jeongho Yoo'});
  assert.deepEqual(doctorFromBusinessName('Dallos George MD'), {last: 'Dallos', full: 'Dr. George Dallos'});
  assert.deepEqual(doctorFromBusinessName('Robert Taylor MD'), {last: 'Taylor', full: 'Dr. Robert Taylor'});
  assert.deepEqual(doctorFromBusinessName('Kenneth Lavin, Dpm'), {last: 'Lavin', full: 'Dr. Kenneth Lavin'});
  assert.deepEqual(doctorFromBusinessName('Lawton Kenneth, Dpm'), {last: 'Lawton', full: 'Dr. Kenneth Lawton'});
  assert.equal(doctorFromBusinessName('Godin & Hausmann Chiropractic'), null);
  assert.equal(isNonPhysicianLead('medical_spa', 'med_spa'), true);
  assert.equal(isNonPhysicianLead('chiropractic', 'physician_practice'), false);
  const sample = medicalCallScript({clinicName: 'Example Practice', greeting: 'Hi Dr. Lovelace,', competitorName: 'Nearby Clinic'});
  assert.match(sample, /Subject Line: Quick question about Example Practice's patient volume/);
  assert.match(sample, /Hi Dr\. Lovelace, my name is Andrew Makar I was the Office Manager/);
  assert.match(sample, /like Nearby Clinic,/);
  assert.match(sample, /fit for Example Practice\./);
  assert.match(sample, /Greed \(ROI\):\n\nClosing:/);
  assert.ok(sample.includes(CHAN));
  assert.equal(sample.includes('Tchan'), false);
  assert.equal(sample.includes(', ,'), false);
  assert.equal(sample.includes('sit on the sidelines'), false);
  assert.doesNotMatch(sample, /\$\d/);
  const generic = medicalCallScript({clinicName: 'Example Practice', greeting: 'Hi there,', competitorName: ''});
  assert.match(generic, /other practices nearby/);
  assert.equal(generic.includes('practices nearby, like'), false);
  for (const row of rows) {
    const personal = personalization.get(row.lead_id);
    assert.ok(personal, row.lead_id);
    assert.ok(row.full_call_script.includes(`Subject Line: Quick question about ${personal!.clinic_name}'s patient volume`), row.lead_id);
    assert.ok(row.full_call_script.includes(CHAN), row.lead_id);
    assert.equal(row.full_call_script.includes('Tchan'), false, row.lead_id);
    assert.equal(row.full_call_script.includes('sit on the sidelines'), false, row.lead_id);
    assert.match(row.full_call_script, /Greed \(ROI\):\n\nClosing:/);
    assert.doesNotMatch(row.full_call_script, /\$\d/);
    assert.equal(row.full_call_script.includes('couldn\'t find a website'), false);
    if (personal!.name_found === 'yes') {
      assert.ok(row.full_call_script.includes(`"Hi Dr. ${personal!.doctor_last_name}, my name is Andrew Makar I was`), row.lead_id);
    } else if (isNonPhysicianLead(row.category, row.segment)) {
      assert.ok(row.full_call_script.includes('"Hi there, my name is Andrew Makar I was'), row.lead_id);
    } else {
      assert.ok(row.full_call_script.includes('"Hi, Doctor, my name is Andrew Makar I was'), row.lead_id);
    }
    if (personal!.competitor_named === 'yes') {
      assert.notEqual(personal!.competitor.toLowerCase(), personal!.clinic_name.toLowerCase());
      assert.ok(row.full_call_script.includes(`like ${personal!.competitor},`), row.lead_id);
      assert.ok(personal!.competitor_source.startsWith('lead list MED-') || personal!.competitor_source.startsWith('NPI '), row.lead_id);
    } else {
      assert.ok(row.full_call_script.includes('other practices nearby'), row.lead_id);
    }
    assert.ok(row.full_call_script.includes(`fit for ${personal!.clinic_name}.`), row.lead_id);
  }
  assert.equal(personalization.get('MED-0027')?.doctor_last_name, 'Arrigo');
  assert.equal(personalization.get('MED-0001')?.doctor_last_name, 'Hausmann');
  assert.equal(personalization.get('MED-0001')?.name_source, 'npi');
  assert.equal(personalization.get('MED-0006')?.doctor_last_name, 'Seitz');
  assert.equal(rows.find(row => row.lead_id === 'MED-0006')?.contact_name, 'Dr. Kenneth Seitz');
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
  assert.equal(personalizationRows(source).length, 632);
  assert.equal(renderPersonalization(personalizationRows(source)).length > 0, true);
  const rendered = buildMedicalImportCsv(source, personalizationText);
  assert.equal(rendered, buildMedicalImportCsv(source, personalizationText));
  assert.equal(readFileSync(MEDICAL_IMPORT_FILE, 'utf8'), rendered);
  const [importedHeader] = parseCsv(rendered);
  assert.equal(normalizedHeader(importedHeader?.[0] ?? ''), 'leadid');
});
