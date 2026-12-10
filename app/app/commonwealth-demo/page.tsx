import Link from 'next/link';
import {ArrowLeft,ArrowUpRight} from 'lucide-react';

// The Commonwealth Digital sales demo (Retain + Connect) lives in its own static
// project and preview (GitLab commonwealth-digital-demos). This tab shows the whole
// page inside the Command Center, with a way back. Mock data only: the demo has no
// network access (CSP connect-src 'none') and sends nothing.
export const metadata={title:'Commonwealth Digital Demo · Command Center'};
const DEMO_URL='https://commonwealth-digital-demos.andrew12makar.workers.dev/';

export default function CommonwealthDemoPage(){
 return <main className="-mx-5 -my-7 flex min-h-[calc(100vh-2rem)] flex-col lg:-mx-12 lg:-my-9">
  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#243745] bg-[#0b141d] px-5 py-3 lg:px-8">
   <Link href="/app" className="inline-flex items-center gap-2 rounded-xl border border-cyan-300/40 bg-cyan-300/10 px-4 py-2.5 text-sm font-semibold text-cyan-100 hover:bg-cyan-300/20">
    <ArrowLeft size={16}/> Back to Command Center
   </Link>
   <p className="text-sm font-semibold text-[#d3e3e8]">Commonwealth Digital Demo <span className="muted font-normal">· simulated data, nothing is sent</span></p>
   <a href={DEMO_URL} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-sm text-cyan-300 underline">
    Open full screen <ArrowUpRight size={15}/>
   </a>
  </div>
  <iframe
   src={DEMO_URL}
   title="Commonwealth Digital Demo"
   className="w-full flex-1 border-0 bg-white"
   style={{minHeight:'calc(100vh - 4.5rem)'}}
   sandbox="allow-scripts allow-same-origin allow-popups allow-top-navigation-by-user-activation"
   referrerPolicy="no-referrer"
  />
 </main>;
}
