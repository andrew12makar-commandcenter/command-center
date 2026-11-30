import test from 'node:test';
import assert from 'node:assert/strict';
import {buildCandidateRow,exclusionReason,locationCounts,suspiciousPhoneBlocks,formatPhone,offerForCategory,candidatePriority,type OverturePlace} from '../lib/offer-candidates.ts';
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
 const c=locationCounts([place(),place({id:'2',phones:['+16175550111']}),place({id:'3',phones:['+16175550122']})]);
 assert.equal(exclusionReason(place(),c),'multi_location');
 assert.equal(exclusionReason(place({brand:'Roto-Rooter'}),new Map()),'brand');
 assert.equal(exclusionReason(place({operatingStatus:'temporarily_closed'}),new Map()),'closed');
 assert.equal(exclusionReason(place({name:'Medford Properties',category:'electrician'}),new Map()),'not_a_service_business');
 assert.equal(exclusionReason(place(),locationCounts([place()])),null);
});

const seen={identity_check:'phone_search_match',identity_url:'https://chamber.example.net/auburndale'};

test('a no-website trade gets both data needs, a Facebook page from the Meta record, and is dialable', () => {
 const r=buildCandidateRow(place(),'missed_call_recovery',ctx());
 assert.equal(r.phone,'(617) 332-3235');
 assert.equal(r.facebook,'',"a numeric Meta page id is not a usable Facebook URL");
 assert.equal(buildCandidateRow(place({socials:['https://www.facebook.com/auburndaleplumbing']}),'missed_call_recovery',ctx()).facebook,'https://www.facebook.com/auburndaleplumbing');
 assert.match(r.need_1_quote,/^data: no website/);
 assert.match(r.need_2_quote,/one location/);
 assert.equal(r.phone_verification,'dataset_only');
 // An unverified candidate is never callable, even with data needs filled.
 const unverified=evaluateOfferRow(asRaw(r),new Date('2026-12-01T14:00:00Z'))!;
 assert.equal(unverified.tier,'review');
 assert.match(unverified.problems.join(' '),/not been verified/);
 // Kept without naming an online confirmation (the v2 back-test flaw) is still not callable.
 assert.equal(evaluateOfferRow(asRaw({...r,verify_status:'kept'}),new Date('2026-12-01T14:00:00Z'))!.tier,'review');
 // Confirmed online but both needs still data-only: nothing this run found makes it a lead.
 assert.equal(evaluateOfferRow(asRaw({...r,verify_status:'kept',...seen}),new Date('2026-12-01T14:00:00Z'))!.tier,'review');
 const observed={need_1_quote:'observed: searched "James Holske Electrician" Boston MA, no own website in results',need_1_url:'https://duckduckgo.com/?q=x'};
 assert.equal(evaluateOfferRow(asRaw({...r,verify_status:'kept',...seen,...observed}),new Date('2026-12-01T14:00:00Z'))!.tier,'B');
});

test('an OpenStreetMap phone match counts as a second source and allows Tier A', () => {
 const r=buildCandidateRow(place(),'missed_call_recovery',ctx({corroboration:{osm:new Map([['6173323235','node/42']]),licenses:new Map()}}));
 assert.equal(r.phone_verification,'two_sources');
 assert.match(r.phone_corroboration,/osm:node\/42/);
 // Two sources for the phone, but both needs are still data-only: Tier B until verification confirms them.
 assert.equal(evaluateOfferRow(asRaw({...r,verify_status:'kept',...seen}),new Date('2026-12-01T14:00:00Z'))!.tier,'review');
 const confirmed:Record<string,string>={...r,...seen,verify_status:'kept',need_1_quote:'observed: searched "Auburndale Plumbing & Heating Newton MA", no own website found',need_1_url:'https://duckduckgo.com/?q=x',
  need_2_quote:'Family owned since 1962',need_2_url:'https://chamber.example.net/auburndale'};
 // A phone-search or directory confirmation is a third party's page: Tier B at most.
 assert.equal(evaluateOfferRow(asRaw(confirmed),new Date('2026-12-01T14:00:00Z'))!.tier,'B');
 assert.equal(evaluateOfferRow(asRaw({...confirmed,identity_check:'facebook_phone_match'}),new Date('2026-12-01T14:00:00Z'))!.tier,'A');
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
 assert.equal(g.price_path,''); // decided only after the booking check
 assert.equal(g.need_2,'');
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

test('out-of-state numbers and abbreviated towns are handled', () => {
 assert.equal(exclusionReason(place({phones:['+19295551234']}),locationCounts([place()])),'out_of_area');
 assert.equal(buildCandidateRow(place({city:'JAM',postcode:'02130'}),'customer_retention',ctx()).city,'Jamaica Plain');
});

test('flags near-sequential phone blocks shared by unrelated names, and directory URLs are not websites', () => {
 const ps=['A Plumbing','B Electric','C HVAC'].map((n,i)=>place({id:String(i),name:n,street:i+' Elm St',phones:['+1617206260'+i]}));
 const sus=suspiciousPhoneBlocks(ps);
 assert.equal(exclusionReason(ps[0],locationCounts(ps),sus),'suspicious_listing');
 const r=buildCandidateRow(place({websites:['https://www.yelp.com/biz/x']}),'missed_call_recovery',ctx());
 assert.equal(r.website,'');
 assert.equal(buildCandidateRow(place({postcode:'2135'}),'missed_call_recovery',ctx()).postcode,'02135');
});

test('a name with two different phone numbers is treated as multi-location', () => {
 const c=locationCounts([place(),place({id:'2',phones:['+16175550199']})]);
 assert.equal(exclusionReason(place(),c),'multi_location');
});

test('a shared switchboard at one address is not treated as a fake listing', () => {
 const ps=['Dr A','Dr B','Dr C'].map((n,i)=>place({id:String(i),name:n,street:'800 Huntington Ave',phones:['+1617573320'+i]}));
 assert.equal(suspiciousPhoneBlocks(ps).size,0);
});

test('search, directory and listing URLs in the website field are not the business own site', () => {
 for(const u of ['http://www.google.com/search?q=brighton+barbers','https://brighton-nails.hub.biz/','https://www.trustthisbiz.com/x']){
  assert.equal(buildCandidateRow(place({websites:[u]}),'customer_retention',ctx()).website,'',u);
 }
 assert.equal(buildCandidateRow(place({websites:['https://realbarber.com']}),'customer_retention',ctx()).website,'https://realbarber.com');
});

test('known franchise names are excluded even without an Overture brand tag', () => {
 assert.equal(exclusionReason(place({name:'Mr. Handyman of Greater Newton',category:'handyman'}),new Map()),'brand');
 assert.equal(exclusionReason(place({name:'Great Clips',category:'hair_salon'}),new Map()),'brand');
 assert.equal(exclusionReason(place(),new Map()),null);
});

test('Boston addresses get their neighborhood as the town', () => {
 assert.equal(buildCandidateRow(place({city:'Boston',postcode:'02131'}),'customer_retention',ctx()).city,'Roslindale');
 assert.equal(buildCandidateRow(place({city:'Newton',postcode:'02466'}),'customer_retention',ctx()).city,'Newton');
});

test('events: university venues and operators are excluded; suite numbers are stripped from streets', () => {
 assert.equal(exclusionReason(place({name:'Spingold Theater',category:'theatre_venue',websites:['http://www.brandeis.edu/theater']}),new Map()),'not_a_service_business');
 assert.equal(exclusionReason(place({name:'Big Night Entertainment Group',category:'nightlife_venue'}),new Map()),'not_a_service_business');
 assert.equal(buildCandidateRow(place({street:'349 Watertown St #1329'}),'missed_call_recovery',ctx()).street,'349 Watertown St');
});
