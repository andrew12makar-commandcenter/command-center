import LeadGenerator from '@/components/lead-generator';
import {loadLeadCallStatuses, loadLeadGenerator} from '@/lib/lead-generator-data';

export const dynamic = 'force-dynamic';

export default async function Page() {
  const [files, calls] = await Promise.all([loadLeadGenerator(), loadLeadCallStatuses()]);
  return <LeadGenerator files={files} calls={calls.calls} saving={calls.saving}/>;
}
