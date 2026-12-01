import {NextResponse} from 'next/server';
import {OFFERS,callSheetCsv,type Offer} from '@/lib/offer-leads';
import {loadOfferRows} from '@/lib/offer-leads-server';

// Tier A and B rows still in play (not held or disqualified), in call order.
export async function GET(request:Request){
 const param=new URL(request.url).searchParams.get('offer')||'';
 if(!(OFFERS as readonly string[]).includes(param))return new NextResponse('Unknown offer.',{status:400});
 const offer=param as Offer;
 const {items}=await loadOfferRows(offer);
 const live=items.filter(x=>x.row.tier!=='review'&&!['held','disqualified'].includes(x.triage));
 const csv=callSheetCsv(live.map(x=>({name:x.name,city:x.city,raw:x.raw,row:x.row})));
 const day=new Date().toISOString().slice(0,10);
 return new NextResponse(csv,{headers:{
  'content-type':'text/csv; charset=utf-8',
  'content-disposition':`attachment; filename="call-sheet-${offer}-${day}.csv"`,
  'cache-control':'no-store'}});
}
