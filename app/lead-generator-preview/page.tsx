import {headers} from 'next/headers';
import {notFound} from 'next/navigation';
import LeadGenerator from '@/components/lead-generator';
import {loadLeadGenerator} from '@/lib/lead-generator-data';

export const dynamic = 'force-dynamic';

export default async function Page() {
  if (process.env.NODE_ENV !== 'development' || process.env.COMMAND_CENTER_LOCAL_PREVIEW !== '1') notFound();
  const host = (await headers()).get('host') ?? '';
  if (!/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host)) notFound();
  return <div className="shell min-h-screen px-5 py-8 sm:px-10">
    <p className="mx-auto mb-5 max-w-6xl text-xs text-amber-200">Local preview · recorded evidence batch</p>
    <LeadGenerator files={await loadLeadGenerator()}/>
  </div>;
}
