import 'server-only';
import { redirect } from 'next/navigation';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { NO_ACCESS_PATH, type AccessKind } from '@/lib/lead-intake-access';

type Supabase = Awaited<ReturnType<typeof createSupabaseServerClient>>;

async function signedIn() {
  const supabase = await createSupabaseServerClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) redirect('/login');
  return { supabase, user };
}

async function findMembership(supabase: Supabase, userId: string) {
  const { data, error } = await supabase.from('organization_members')
    .select('organization_id,role').eq('user_id', userId).limit(1).maybeSingle();
  return error || !data ? null : { organizationId: data.organization_id as string, role: data.role as string };
}

// An active Lead Intake caller row (migration 0010). Missing table or paused access = null.
async function findCaller(supabase: Supabase, userId: string) {
  const { data, error } = await supabase.from('lead_intake_callers')
    .select('organization_id,display_name').eq('user_id', userId).eq('active', true).limit(1).maybeSingle();
  return error || !data ? null : { organizationId: data.organization_id as string, name: (data.display_name as string) || '' };
}

// Full workspace members only. Callers and other logins are sent to the No access page.
export async function requireWorkspace(write = false) {
  const { supabase, user } = await signedIn();
  const membership = await findMembership(supabase, user.id);
  if (!membership) redirect(NO_ACCESS_PATH);
  if (write && !['owner','admin','editor'].includes(membership.role))
    throw new Error('This account has read-only access.');
  return { supabase, user, organizationId: membership.organizationId, role: membership.role };
}

// Lead Intake (call status and notes): full members, or an active caller.
export async function requireLeadIntake(write = false) {
  const { supabase, user } = await signedIn();
  const membership = await findMembership(supabase, user.id);
  if (membership) {
    if (write && !['owner','admin','editor'].includes(membership.role))
      throw new Error('This account has read-only access.');
    return { supabase, user, organizationId: membership.organizationId, kind: 'member' as const };
  }
  const caller = await findCaller(supabase, user.id);
  if (!caller) redirect(NO_ACCESS_PATH);
  return { supabase, user, organizationId: caller.organizationId, kind: 'caller' as const };
}

// What the signed-in person may see, for the layout and navigation.
export async function getAccess(): Promise<{ kind: AccessKind; role: string | null; email: string }> {
  const { supabase, user } = await signedIn();
  const membership = await findMembership(supabase, user.id);
  if (membership) return { kind: 'member', role: membership.role, email: user.email ?? '' };
  const caller = await findCaller(supabase, user.id);
  return { kind: caller ? 'caller' : 'none', role: null, email: user.email ?? '' };
}

export function shortText(value: FormDataEntryValue | null, max = 180): string {
  return String(value ?? '').trim().slice(0,max);
}

export function webUrl(value: FormDataEntryValue | null): string | null {
  const raw = shortText(value, 1024);
  if (!raw) return null;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') throw Error();
    return parsed.href;
  } catch {
    throw new Error('Enter a valid http:// or https:// address.');
  }
}

export function validUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}
