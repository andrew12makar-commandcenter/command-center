import LeadGenerator from '@/components/lead-generator';
import {loadLeadGenerator} from '@/lib/lead-generator-data';

export const dynamic = 'force-dynamic';

export default async function Page() {
  return <LeadGenerator files={await loadLeadGenerator()}/>;
}
