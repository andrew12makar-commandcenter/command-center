'use server';
import { redirect } from 'next/navigation';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { CALLER_HOME, callerMayOpen } from '@/lib/lead-intake-access';

function safeNextPath(value: FormDataEntryValue | null) {
  const path = String(value ?? '');
  return path.startsWith('/') && !path.startsWith('//') && !path.includes('\\') ? path : '/app';
}

export async function signIn(formData: FormData) {
  const email = String(formData.get('email') || '');
  const password = String(formData.get('password') || '');
  const next = safeNextPath(formData.get('next'));
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error || !data.user) redirect(`/login?error=credentials&next=${encodeURIComponent(next)}`);
  // Lead Intake callers aren't workspace members: send them straight to Lead Intake (the
  // Operating home and other member pages aren't theirs).
  const { data: membership } = await supabase.from('organization_members')
    .select('role').eq('user_id', data.user.id).limit(1).maybeSingle();
  redirect(membership || callerMayOpen(next.split('?')[0]) ? next : CALLER_HOME);
}

export async function signOut() {
  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut();
  redirect('/login');
}
