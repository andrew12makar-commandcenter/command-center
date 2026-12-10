import { createServerClient, type CookieMethodsServer } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import { hasSupabaseConfig } from './lib/supabase/config';
import { CALLER_HOME, NO_ACCESS_PATH, callerMayOpen } from './lib/lead-intake-access';

export async function proxy(request: NextRequest) {
  if (!hasSupabaseConfig()) return NextResponse.next({ request });
  let response = NextResponse.next({ request });
  const adapter: CookieMethodsServer = {
    getAll() { return request.cookies.getAll(); },
    setAll(toSet) {
      toSet.forEach(({ name, value }) => request.cookies.set(name, value));
      response = NextResponse.next({ request });
      toSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
    },
  };
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    { cookies: adapter }
  );
  const { data: { user } } = await supabase.auth.getUser();
  const path = request.nextUrl.pathname;
  const appPath = path === '/app' || path.startsWith('/app/');
  // Signed in but not a workspace member (for example a Lead Intake caller): only the
  // Three-Way Scaled Business pages open; everything else shows the No access page.
  // The pages and the database check again on their own.
  if (user && appPath) {
    const { data: membership } = await supabase.from('organization_members')
      .select('role').eq('user_id', user.id).limit(1).maybeSingle();
    if (!membership && !callerMayOpen(path)) {
      const target = request.nextUrl.clone();
      target.search = '';
      let next: NextResponse;
      if (path === '/app' || path === '/app/') { target.pathname = CALLER_HOME; next = NextResponse.redirect(target); }
      else { target.pathname = NO_ACCESS_PATH; next = NextResponse.rewrite(target); }
      response.cookies.getAll().forEach((cookie) => next.cookies.set(cookie));
      return next;
    }
  }
  if (!user && appPath) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = '/login';
    loginUrl.search = '';
    loginUrl.searchParams.set('next', `${request.nextUrl.pathname}${request.nextUrl.search}`);
    const redirectResponse = NextResponse.redirect(loginUrl);
    response.cookies.getAll().forEach((cookie) => redirectResponse.cookies.set(cookie));
    return redirectResponse;
  }
  return response;
}
export const config = { matcher: ['/app/:path*', '/login'] };
