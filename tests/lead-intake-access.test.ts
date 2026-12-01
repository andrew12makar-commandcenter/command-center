import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {CALLER_HOME, NO_ACCESS_PATH, callerMayOpen, isAdminRole, sectionOpenTo} from '../lib/lead-intake-access.ts';

test('callers open only the Three-Way Scaled Business pages', () => {
  for (const path of [CALLER_HOME, CALLER_HOME + '/', '/app/leads/offers/call-sheet', '/app/commonwealth-demo', NO_ACCESS_PATH])
    assert.equal(callerMayOpen(path), true, path);
  for (const path of ['/app', '/app/leads', '/app/leads/offers', '/app/leads/offers/callers', '/app/leads/shortlist',
    '/app/discovery', '/app/demos', '/app/client-sites', '/app/roadmap', '/app/project-status', '/app/intelligence',
    '/app/leads/offers/generator/../../../leads', '/app/leads/offers/generatorx', '/app/commonwealth-demo-old'])
    assert.equal(callerMayOpen(path), false, path);
});

test('sidebar sections: members see all, callers only Three-Way, others none', () => {
  assert.equal(sectionOpenTo('member', 'Lead Engine'), true);
  assert.equal(sectionOpenTo('caller', 'Three-Way Scaled Business'), true);
  for (const s of ['Jarvis COO', 'Lead Engine', 'Client Delivery', 'Build & Systems']) {
    assert.equal(sectionOpenTo('caller', s), false, s);
    assert.equal(sectionOpenTo('none', s), false, s);
  }
  assert.equal(sectionOpenTo('none', 'Three-Way Scaled Business'), false);
  assert.equal(isAdminRole('owner'), true);
  assert.equal(isAdminRole('admin'), true);
  assert.equal(isAdminRole('editor'), false);
  assert.equal(isAdminRole(null), false);
});

test('migration 0010 keeps callers out of member tables and limits them to call status', () => {
  const sql = readFileSync(new URL('../supabase/migrations/0010_lead_intake_callers.sql', import.meta.url), 'utf8');
  assert.doesNotMatch(sql, /insert into public\.organization_members/i, 'callers must never become members');
  assert.match(sql, /enable row level security/);
  const callerPolicies = [...sql.matchAll(/create policy "Callers [^"]+" on public\.(\w+)/g)].map(m => m[1]);
  assert.deepEqual([...new Set(callerPolicies)].sort(), ['lead_intake_callers', 'offer_lead_call_status']);
  // Every caller policy on call status requires active access.
  for (const block of sql.split('create policy').filter(b => /"Callers \w+ lead call status"/.test(b)))
    assert.match(block, /and active\)/);
  assert.match(sql, /security definer set search_path=''/);
  assert.match(sql, /revoke all on function public\.grant_lead_intake_access\(text,text\) from public, anon/);
});

test('migration 0011 keeps an append-only history of every call status change', () => {
  const sql = readFileSync(new URL('../supabase/migrations/0011_offer_lead_call_status_history.sql', import.meta.url), 'utf8');
  assert.match(sql, /after insert or update or delete on public\.offer_lead_call_status/);
  assert.match(sql, /grant select on public\.offer_lead_call_status_history to authenticated;/);
  assert.doesNotMatch(sql, /grant[^;]*(insert|update|delete)[^;]*offer_lead_call_status_history/i, 'app users must never change history');
  assert.doesNotMatch(sql, /create policy[^;]*offer_lead_call_status_history[^;]*for (insert|update|delete|all)/i);
  assert.match(sql, /security definer set search_path=''/);
  assert.match(sql, /'snapshot'/, 'existing notes are copied in when history starts');
});
