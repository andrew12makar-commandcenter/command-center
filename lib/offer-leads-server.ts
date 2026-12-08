import 'server-only';
import {requireWorkspace} from '@/lib/workspace';
import {collectAllPages} from '@/lib/lead-identity';
import {evaluateOfferRow,compareOfferRows,offerOf,OFFERS,type Offer,type OfferRow} from '@/lib/offer-leads';

export type OfferListItem={
 id:string;name:string|null;city:string|null;triage:string;disqualificationReason:string|null;
 raw:Record<string,unknown>;row:OfferRow;
};
type Staged={id:string;name:string|null;city:string|null;raw_data:Record<string,unknown>|null;
 triage_status:string|null;disqualification_reason:string|null};

/** Pending staged rows researched for one offer, evaluated and in call order. */
export async function loadOfferRows(offer:Offer,now=new Date()){
 const {supabase,organizationId}=await requireWorkspace();
 const rows=await collectAllPages<Staged>(async (from,to)=>{
  const {data,error}=await supabase.from('lead_import_rows')
   .select('id,name,city,raw_data,triage_status,disqualification_reason')
   .eq('organization_id',organizationId).eq('review_status','pending')
   .order('created_at',{ascending:false}).order('id',{ascending:true}).range(from,to);
  return {data:data as Staged[]|null,error};
 });
 const counts:Record<Offer,number>=Object.fromEntries(OFFERS.map(offer=>[offer,0])) as Record<Offer,number>;
 const items:OfferListItem[]=[];
 for(const r of rows){
  const o=offerOf(r.raw_data);
  if(o)counts[o]++;
  if(o!==offer)continue;
  const row=evaluateOfferRow(r.raw_data,now);
  if(row)items.push({id:r.id,name:r.name,city:r.city,triage:r.triage_status||'review_needed',
   disqualificationReason:r.disqualification_reason,raw:r.raw_data||{},row});
 }
 items.sort((a,b)=>compareOfferRows(a.row,b.row));
 return {items,counts};
}
