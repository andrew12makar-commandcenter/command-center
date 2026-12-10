import Link from 'next/link';
import {Lock} from 'lucide-react';
import {getAccess} from '@/lib/workspace';
import {CALLER_HOME} from '@/lib/lead-intake-access';

export const dynamic = 'force-dynamic';
export const metadata = {title: 'No access · Command Center'};

export default async function NoAccessPage() {
  const access = await getAccess();
  return <main className="mx-auto max-w-xl rounded-3xl border border-[#2a4654] bg-[#0f1b24] p-7 sm:p-10">
    <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-[#2c4350] text-[#8fadb8]"><Lock size={20} aria-hidden="true"/></div>
    <h1 className="mt-5 text-2xl font-semibold tracking-tight">No access</h1>
    {access.kind === 'caller' ? <>
      <p className="muted mt-3 text-sm leading-6">Your login opens the Three-Way Scaled Business section only.</p>
      <Link href={CALLER_HOME} className="btn mt-6 inline-flex">Go to Lead Intake</Link>
    </> : access.kind === 'member' ? <>
      <p className="muted mt-3 text-sm leading-6">This page isn&apos;t available.</p>
      <Link href="/app" className="btn mt-6 inline-flex">Back to Command Center</Link>
    </> : <p className="muted mt-3 text-sm leading-6">This login doesn&apos;t have access to the Command Center yet, or its access was paused. Ask the owner to turn it on.</p>}
  </main>;
}
