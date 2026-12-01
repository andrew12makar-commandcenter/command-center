'use server';

import {unstable_rethrow} from 'next/navigation';
import {requireLeadIntake} from '@/lib/workspace';
import {validateCallStatus} from '@/lib/lead-call-status';

export type SaveCallResult={ok:true;updatedAt:string}|{ok:false;error:string};

export async function saveLeadCallStatus(input:{offer:string;leadId:string;status:string;notes:string}):Promise<SaveCallResult>{
  try{
    const row=validateCallStatus(input);
    const {supabase,user,organizationId}=await requireLeadIntake(true);
    const updatedAt=new Date().toISOString();
    const {error}=await supabase.from('offer_lead_call_status').upsert({
      organization_id:organizationId,offer:row.offer,lead_id:row.leadId,status:row.status,notes:row.notes,
      updated_by:user.id,updated_at:updatedAt,
    },{onConflict:'organization_id,offer,lead_id'});
    if(error) return {ok:false,error:'Could not save. Check that the call-status database update is applied.'};
    return {ok:true,updatedAt};
  }catch(error){
    unstable_rethrow(error);
    return {ok:false,error:error instanceof Error?error.message:'Could not save.'};
  }
}

export type CallHistoryEntry={status:string;notes:string;action:string;by:string;at:string};
export type CallHistoryResult={ok:true;entries:CallHistoryEntry[]}|{ok:false;error:string};

// Every saved version of one lead's status and notes, newest first (migration 0011).
export async function loadLeadCallHistory(input:{offer:string;leadId:string}):Promise<CallHistoryResult>{
  try{
    const row=validateCallStatus({...input,status:'not_called',notes:''});
    const {supabase,user,organizationId}=await requireLeadIntake();
    const {data,error}=await supabase.from('offer_lead_call_status_history')
      .select('status,notes,action,changed_by,changed_at')
      .eq('organization_id',organizationId).eq('offer',row.offer).eq('lead_id',row.leadId)
      .order('changed_at',{ascending:false}).limit(100);
    if(error) return {ok:false,error:'History isn’t available yet.'};
    const {data:callers}=await supabase.from('lead_intake_callers').select('user_id,display_name,email');
    const names=new Map((callers??[]).map(c=>[c.user_id as string,(c.display_name as string)||(c.email as string)]));
    const who=(id:string|null)=>!id?'unknown':id===user.id?'you':names.get(id)??'the team';
    return {ok:true,entries:(data??[]).map(h=>({status:h.status as string,notes:(h.notes as string)??'',action:h.action as string,by:who(h.changed_by as string|null),at:h.changed_at as string}))};
  }catch(error){
    unstable_rethrow(error);
    return {ok:false,error:error instanceof Error?error.message:'Could not load history.'};
  }
}
