import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {CALL_STATUSES,DEFAULT_CALL_STATUS,NOTES_MAX,callKey,notesUnlocked,validateCallStatus} from '../lib/lead-call-status.ts';

test('every lead starts at "I didn\'t call yet" and notes stay locked there', () => {
  assert.equal(DEFAULT_CALL_STATUS, 'not_called');
  assert.equal(CALL_STATUSES[0][1], "I didn't call yet");
  assert.equal(notesUnlocked('not_called'), false);
  for (const [value] of CALL_STATUSES.slice(1)) assert.equal(notesUnlocked(value), true);
});

test('validateCallStatus accepts a real lead and trims notes', () => {
  assert.deepEqual(validateCallStatus({offer:'missed_call_recovery',leadId:'PHN-018',status:'call_back',notes:'  Ask for Joe after 2pm \r\n'}),
    {offer:'missed_call_recovery',leadId:'PHN-018',status:'call_back',notes:'Ask for Joe after 2pm'});
  assert.equal(callKey('customer_retention','RET-013'), 'customer_retention:RET-013');
});

test('validateCallStatus rejects unknown offers, leads, statuses and long notes', () => {
  const ok = {offer:'customer_retention',leadId:'RET-013',status:'interested',notes:''};
  assert.throws(() => validateCallStatus({...ok, offer:'website_design'}), /offer/);
  assert.throws(() => validateCallStatus({...ok, leadId:"RET-1'; drop table"}), /lead/);
  assert.throws(() => validateCallStatus({...ok, status:'maybe'}), /status/);
  assert.throws(() => validateCallStatus({...ok, notes:'x'.repeat(NOTES_MAX + 1)}), /2000/);
});

test('migration 0009 allows exactly the statuses the page offers', () => {
  const sql = readFileSync(new URL('../supabase/migrations/0009_offer_lead_call_status.sql', import.meta.url), 'utf8');
  const listed = sql.match(/status in \(([^)]*)\)/)![1].match(/'([a-z_]+)'/g)!.map(s => s.slice(1, -1));
  assert.deepEqual(listed, CALL_STATUSES.map(([value]) => value));
  assert.match(sql, /char_length\(notes\) <= 2000/);
});
