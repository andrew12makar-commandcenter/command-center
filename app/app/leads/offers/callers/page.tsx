import {requireWorkspace} from '@/lib/workspace';
import {isAdminRole} from '@/lib/lead-intake-access';
import {AddCallerForm, CallerRowActions} from '@/components/caller-access-controls';

export const dynamic = 'force-dynamic';
export const metadata = {title: 'Caller access · Command Center'};

const LOGIN_URL = 'https://command-center-rouge-nine.vercel.app/login';

export default async function CallerAccessPage() {
  const {supabase, role} = await requireWorkspace();
  if (!isAdminRole(role)) return <main className="max-w-xl"><h1 className="text-2xl font-semibold">Caller access</h1>
    <p className="muted mt-3 text-sm">Only an owner or admin can manage caller access.</p></main>;
  const {data, error} = await supabase.from('lead_intake_callers')
    .select('user_id,email,display_name,active,created_at').order('created_at');
  const callers = data ?? [];

  return <main className="max-w-4xl space-y-6">
    <header>
      <p className="kicker">Three-Way Scaled Business</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight">Caller access</h1>
      <p className="muted mt-3 max-w-2xl text-sm leading-6">A caller signs in with their own login and sees only this section: Lead Intake (call status and notes) and the Commonwealth Digital Demo. Every other section shows No access, and the database refuses the rest of your data to that login. Their notes show up in your Lead Intake, marked with their name.</p>
    </header>

    {error ? <p role="alert" className="rounded-xl border border-amber-400/40 px-4 py-3 text-sm text-amber-200">Caller access isn&apos;t switched on in the database yet (migration 0010 needs to be applied).</p> : <>
      <section className="panel space-y-4 p-5">
        <h2 className="text-lg font-semibold">Add a caller</h2>
        <ol className="muted list-decimal space-y-1 pl-5 text-sm leading-6">
          <li>Create their login in Supabase: Authentication → Users → Add user → Create new user, with their email and a password, and tick Auto Confirm User.</li>
          <li>Enter that email below.</li>
          <li>Send them the sign-in link, <span className="text-[#d3e3e8]">{LOGIN_URL}</span>, and the password. It works on any phone or computer.</li>
        </ol>
        <AddCallerForm/>
      </section>

      <section className="panel p-5">
        <h2 className="text-lg font-semibold">Callers</h2>
        {callers.length === 0 ? <p className="muted mt-3 text-sm">No callers yet.</p> :
        <ul className="mt-4 divide-y divide-[#233440]">
          {callers.map(c => <li key={c.user_id} className="flex flex-wrap items-center justify-between gap-3 py-3">
            <div>
              <p className="font-semibold">{c.display_name || c.email} <span className={`ml-2 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${c.active ? 'bg-emerald-500/15 text-emerald-300' : 'bg-amber-500/15 text-amber-200'}`}>{c.active ? 'Active' : 'Paused'}</span></p>
              <p className="muted text-xs">{c.email} · added {new Date(c.created_at).toLocaleDateString('en-US', {month: 'short', day: 'numeric', year: 'numeric', timeZone: 'America/New_York'})}</p>
            </div>
            <CallerRowActions userId={c.user_id} name={c.display_name || c.email} active={c.active}/>
          </li>)}
        </ul>}
        <p className="muted mt-4 text-xs leading-5">Pause turns access off and back on later. Remove takes the caller off the list. Either way that login stops opening Lead Intake on its next page load. To delete the login itself, use Supabase → Authentication → Users.</p>
      </section>
    </>}
  </main>;
}
