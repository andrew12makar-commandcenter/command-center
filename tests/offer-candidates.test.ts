import test from 'node:test';
import assert from 'node:assert/strict';
import {buildCandidateRow,exclusionReason,locationCounts,formatPhone,offerForCategory,candidatePriority,type OverturePlace} from '../lib/offer-candidates.ts';
import {evaluateOfferRow} from '../lib/offer-leads.ts';
import {normalizedHeader} from '../lib/csv.ts';

const place=(o:Partial<OverturePlace>={}):OverturePlace=>({id:'abc-123',name:'Auburndale Plumbing & Heating',category:'plumbing',
 phones:['+16173323235'],websites:null,socials:null,street:'1 Main St',city:'Newton',postcode:'02466-1234',region:'US-MA',
 lat:42.3,lon:-71.2,confidence:0.95,operatingStatus:'open',brand:null,datasets:[{dataset:'meta',recordId:'999'},{dataset:'Overture',recordId:null}],
 updated:'2026-11-11T00:00:00Z',...o});
const ctx=(extra={})=>({corroboration:{osm:new Map<string,string>(),licenses:new Map()},counts:locationCounts([place()]),release:'2026-11-18.0',checkedAt:'2026-11-30',index:1,...extra});
const asRaw=(r:Record<string,string>)=>Object.fromEntries(Object.entries(r).map(([k,v])=>[normalizedHeader(k),v]));

test('maps detailed categories to offers', () => {
 assert.equal(offerForCategory('pet_groomer'),'customer_retention');
 assert.equal(offerForCategory('hvac_service'),'missed_call_recovery');
 assert.equal(offerForCategory('music_venue'),'event_promotion');
 assert.equal(offerForCategory('restaurant'),null);
});

test('excludes brands, closed places, chains and category noise', () => {
 const c=locationCounts([place(),place({id:'2'}),place({id:'3'})]);
 assert.equal(exclusionReason(place(),c),'multi_location');
 assert.equal(exclusionReason(place({brand:'Roto-Rooter'}),new Map()),'brand');
 assert.equal(exclusionReason(place({operatingStatus:'temporarily_closed'}),new Map()),'closed');
 assert.equal(exclusionReason(place({name:'Medford Properties',category:'electrician'}),new Map()),'not_a_service_business');
 assert.equal(exclusionReason(place(),locationCounts([place()])),null);
});

test('a no-website trade gets both data needs, a Facebook page from the Meta record, and is dialable', () => {
 const r=buildCandidateRow(place(),'missed_call_recovery',ctx());
 assert.equal(r.phone,'(617) 332-3235');
 assert.equal(r.facebook,'https://www.facebook.com/999');
 assert.match(r.need_1_quote,/^observed: no website/);
 assert.match(r.need_2_quote,/one location/);
 assert.equal(r.phone_verification,'dataset_only');
 assert.equal(evaluateOfferRow(asRaw(r),new Date('2026-12-01T14:00:00Z'))!.tier,'B');
});

test('an OpenStreetMap phone match counts as a second source and allows Tier A', () => {
 const r=buildCandidateRow(place(),'missed_call_recovery',ctx({corroboration:{osm:new Map([['6173323235','node/42']]),licenses:new Map()}}));
 assert.equal(r.phone_verification,'two_sources');
 assert.match(r.phone_corroboration,/osm:node\/42/);
 assert.equal(evaluateOfferRow(asRaw(r),new Date('2026-12-01T14:00:00Z'))!.tier,'A');
});

test('a website row leaves the call-instruction need for verification', () => {
 const r=buildCandidateRow(place({websites:['https://auburndaleplumbing.com']}),'missed_call_recovery',ctx());
 assert.equal(r.need_1,'');
 assert.equal(r.website,'https://auburndaleplumbing.com');
 assert.ok(candidatePriority(buildCandidateRow(place(),'missed_call_recovery',ctx()))>candidatePriority(r));
});

test('retention rows carry the repeat interval; events need an event found later', () => {
 const g=buildCandidateRow(place({category:'pet_groomer',name:'Happy Paws'}),'customer_retention',ctx());
 assert.match(g.need_1_quote,/4-8 weeks/);
 assert.equal(g.price_path,'750_from_scratch');
 const v=buildCandidateRow(place({category:'bar',name:'The Tap'}),'event_promotion',ctx());
 assert.equal(v.need_1,'');
 assert.equal(v.event_date,'');
});

test('a Boston license is matched by name even when its phone differs', () => {
 const lic={licenseNum:'LB-1',name:'The Tap',type:'CV7 All Alc',address:'1 Main St'};
 const r=buildCandidateRow(place({category:'bar',name:'The Tap'}),'event_promotion',ctx({corroboration:{osm:new Map(),licenses:new Map(),licensesByName:new Map([['thetap',lic]])}}));
 assert.match(r.government_record,/LB-1/);
 assert.match(r.notes,/name only/);
});

test('formats only real 10-digit numbers', () => {
 assert.equal(formatPhone('+1 617-555-0123'),'(617) 555-0123');
 assert.equal(formatPhone('12345'),'');
});
