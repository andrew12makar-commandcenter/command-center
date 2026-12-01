// Lead Intake call tracking: one status (and optional notes) per offer lead.
// Every lead starts at "I didn't call yet"; notes unlock once the status changes.
import {OFFERS,type Offer} from './offer-leads.ts';

export const CALL_STATUSES=[
 ['not_called',"I didn't call yet"],
 ['no_answer','No answer'],
 ['left_voicemail','Left voicemail'],
 ['call_back','Call back later'],
 ['interested','Interested'],
 ['demo_booked','Demo booked'],
 ['not_interested','Not interested'],
 ['wrong_number','Wrong number / closed'],
 ['do_not_call','Do not call'],
] as const;
export type CallStatus=typeof CALL_STATUSES[number][0];
export const DEFAULT_CALL_STATUS:CallStatus='not_called';
export const NOTES_MAX=2000;
export type CallRecord={status:CallStatus;notes:string;updatedAt:string|null;by?:string|null};

export const callKey=(offer:string,leadId:string)=>`${offer}:${leadId}`;
export const notesUnlocked=(status:CallStatus)=>status!==DEFAULT_CALL_STATUS;

export function validateCallStatus(input:{offer:unknown;leadId:unknown;status:unknown;notes:unknown}):
 {offer:Offer;leadId:string;status:CallStatus;notes:string}{
 const offer=String(input.offer??'') as Offer;
 if(!OFFERS.includes(offer)) throw new Error('Unknown offer.');
 const leadId=String(input.leadId??'').trim();
 if(!/^[A-Z]{2,6}-\d{1,6}$/.test(leadId)) throw new Error('Unknown lead.');
 const status=String(input.status??'') as CallStatus;
 if(!CALL_STATUSES.some(([value])=>value===status)) throw new Error('Pick a call status from the list.');
 const notes=String(input.notes??'').replace(/\r\n/g,'\n').trim();
 if(notes.length>NOTES_MAX) throw new Error(`Notes can be at most ${NOTES_MAX} characters.`);
 return {offer,leadId,status,notes};
}
