'use server';

import {revalidatePath} from 'next/cache';
import {unstable_rethrow} from 'next/navigation';
import {requireWorkspace, validUuid} from '@/lib/workspace';
import {isAdminRole} from '@/lib/lead-intake-access';

export type CallerFormState = {ok: boolean; message: string};

async function requireAdmin() {
  const ws = await requireWorkspace(true);
  if (!isAdminRole(ws.role)) throw new Error('Only an owner or admin can change caller access.');
  return ws;
}

export async function addCaller(_prev: CallerFormState, form: FormData): Promise<CallerFormState> {
  try {
    const {supabase} = await requireAdmin();
    const email = String(form.get('email') ?? '').trim().toLowerCase().slice(0, 320);
    const name = String(form.get('name') ?? '').trim().slice(0, 80);
    const {error} = await supabase.rpc('grant_lead_intake_access', {p_email: email, p_name: name});
    if (error) return {ok: false, message: error.message || 'Could not add that caller.'};
    revalidatePath('/app/leads/offers/callers');
    return {ok: true, message: `${name || email} can now open Lead Intake.`};
  } catch (error) {
    unstable_rethrow(error);
    return {ok: false, message: error instanceof Error ? error.message : 'Could not add that caller.'};
  }
}

export async function setCallerActive(userId: string, active: boolean): Promise<CallerFormState> {
  try {
    if (!validUuid(userId)) return {ok: false, message: 'Unknown caller.'};
    const {supabase, organizationId} = await requireAdmin();
    const {error} = await supabase.from('lead_intake_callers')
      .update({active, updated_at: new Date().toISOString()})
      .eq('organization_id', organizationId).eq('user_id', userId);
    if (error) return {ok: false, message: 'Could not change access.'};
    revalidatePath('/app/leads/offers/callers');
    return {ok: true, message: active ? 'Access turned back on.' : 'Access paused.'};
  } catch (error) {
    unstable_rethrow(error);
    return {ok: false, message: error instanceof Error ? error.message : 'Could not change access.'};
  }
}

export async function removeCaller(userId: string): Promise<CallerFormState> {
  try {
    if (!validUuid(userId)) return {ok: false, message: 'Unknown caller.'};
    const {supabase, organizationId} = await requireAdmin();
    const {error} = await supabase.from('lead_intake_callers').delete()
      .eq('organization_id', organizationId).eq('user_id', userId);
    if (error) return {ok: false, message: 'Could not remove that caller.'};
    revalidatePath('/app/leads/offers/callers');
    return {ok: true, message: 'Caller removed.'};
  } catch (error) {
    unstable_rethrow(error);
    return {ok: false, message: error instanceof Error ? error.message : 'Could not remove that caller.'};
  }
}
