import LeadGenerator from '@/components/lead-generator';
import {loadLeadCallStatuses, loadLeadGenerator, loadLeadPeople} from '@/lib/lead-generator-data';

export const dynamic = 'force-dynamic';

export default async function Page() {
  const [files, calls, people] = await Promise.all([loadLeadGenerator(), loadLeadCallStatuses(), loadLeadPeople()]);
  return <LeadGenerator files={files} calls={calls.calls} saving={calls.saving} people={people}/>;
}
