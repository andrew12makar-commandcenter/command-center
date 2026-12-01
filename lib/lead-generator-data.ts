import 'server-only';
import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {unstable_rethrow} from 'next/navigation';
import {OFFERS} from './offer-leads';
import {callKey,type CallRecord,type CallStatus} from './lead-call-status';
import {requireLeadIntake} from './workspace';
import {PEOPLE_FILE} from './lead-people';

export async function loadLeadGenerator() {
  const root = join(process.cwd(), 'docs/three-offer-leads/final');
  const read = (path: string) => readFile(join(root, path), 'utf8');
  // Event Promotion has no phone-verified rows yet; its 200 discovered events
  // (event-intake.csv) are shown so the researched list is never hidden.
  return Promise.all(OFFERS.map(async offer => ({
    offer,
    ready: await read(`${offer}-import.csv`),
    discovered: offer === 'event_promotion' ? await read('event-intake.csv').catch(() => '') : '',
  })));
}

// Publicly listed owner/staff names for the "Ask for" column (missing file = no extra names).
export async function loadLeadPeople() {
  return readFile(join(process.cwd(), 'docs/three-offer-leads/final', PEOPLE_FILE), 'utf8').catch(() => '');
}

// Saved call statuses for the signed-in workspace. If the table isn't there yet (migration 0009
// not applied) or Supabase isn't configured, the lists still load and saving is reported as off.
export async function loadLeadCallStatuses(): Promise<{saving: boolean; calls: Record<string, CallRecord>}> {
  try {
    const {supabase, user, organizationId} = await requireLeadIntake();
    const {data, error} = await supabase.from('offer_lead_call_status')
      .select('offer,lead_id,status,notes,updated_at,updated_by').eq('organization_id', organizationId);
    if (error) return {saving: false, calls: {}};
    // Who saved each row: "you", a caller's name (owners and admins can read the caller list;
    // a caller only sees her own row), or "the team" for anyone else.
    const {data: callers} = await supabase.from('lead_intake_callers').select('user_id,display_name,email');
    const names = new Map((callers ?? []).map(c => [c.user_id as string, (c.display_name as string) || (c.email as string)]));
    const who = (id: string | null) => !id ? null : id === user.id ? 'you' : names.get(id) ?? 'the team';
    return {saving: true, calls: Object.fromEntries((data ?? []).map(row => [callKey(row.offer, row.lead_id),
      {status: row.status as CallStatus, notes: row.notes ?? '', updatedAt: row.updated_at, by: who(row.updated_by)}]))};
  } catch (error) {
    unstable_rethrow(error);
    return {saving: false, calls: {}};
  }
}
