import test from 'node:test';
import assert from 'node:assert/strict';
import {evaluateOfferRow,offerOf,compareOfferRows,callSheetCsv,easternToday} from '../lib/offer-leads.ts';
import {normalizedHeader} from '../lib/csv.ts';
import {safeQueueReturn} from '../lib/action-errors.ts';

// Build raw_data the way stageCsv stores it: normalized headers.
const raw=(o:Record<string,string>)=>Object.fromEntries(Object.entries(o).map(([k,v])=>[normalizedHeader(k),v]));
const NOW=new Date('2026-12-01T14:00:00Z'); // 9 a.m. ET, Tuesday Dec 1
const phoneRow={offer:'missed_call_recovery',lead_id:'PHN-001',tier:'A',score:'9',phone:'(617) 924-1234',
 phone_source_url:'https://plumber.example.net/contact',best_call_window_et:'08:00-11:30',
 need_1:'Books by phone',need_1_quote:'Call now for same-day service',need_1_url:'https://plumber.example.net',
 need_2:'Owner-run',need_2_quote:'Family owned since 1998',need_2_url:'https://plumber.example.net/about'};

test('reads the offer from the CSV column and ignores unrelated rows', () => {
 assert.equal(offerOf(raw({offer:'Event_Promotion'})),'event_promotion');
 assert.equal(offerOf(raw({offer:'website'})),null);
 assert.equal(evaluateOfferRow(raw({name:'x'}),NOW),null);
});

test('Tier A needs two quoted, sourced needs and a phone with its source page', () => {
 const r=evaluateOfferRow(raw(phoneRow),NOW)!;
 assert.equal(r.tier,'A');
 assert.equal(r.needs.length,2);
 assert.deepEqual(r.problems,[]);
});

test('a need without a quote does not count, and the bot tier is not trusted', () => {
 const r=evaluateOfferRow(raw({...phoneRow,need_2_quote:''}),NOW)!;
 assert.equal(r.tier,'B');
 assert.match(r.problems.join(' '),/Need 2 .* no quote/);
 assert.match(r.problems.join(' '),/Bot claimed Tier A; the evidence supports Tier B/);
});

test('a phone with no source page is not verified', () => {
 const r=evaluateOfferRow(raw({...phoneRow,phone_source_url:'UNKNOWN'}),NOW)!;
 assert.equal(r.phoneVerified,false);
 assert.equal(r.tier,'review');
});

test('rows copied from the prompt examples are flagged and never callable', () => {
 const r=evaluateOfferRow(raw({...phoneRow,phone:'(617) 555-0100',phone_source_url:'https://example-plumbing.test/contact'}),NOW)!;
 assert.equal(r.tier,'review');
 assert.match(r.problems.join(' '),/fake example values/);
});

const eventRow={offer:'event_promotion',tier:'A',event_name:'NYE Party',event_date:'2026-12-31',event_weekday:'Thursday',days_until:'30',
 phone:'617-555-2200',phone_source_url:'https://venue.example.net/contact',
 need_1:'Confirmed upcoming event',need_1_quote:'Thursday Dec 31, 9 pm',need_1_url:'https://venue.example.net/events',
 need_2:'Broken ticket link',need_2_quote:'ticket link returns 404',need_2_url:'https://venue.example.net/events'};

test('an upcoming event 14+ days out with a gap and phone is Tier A', () => {
 const r=evaluateOfferRow(raw(eventRow),NOW)!;
 assert.equal(r.event?.daysUntil,30);
 assert.equal(r.tier,'A');
});

test('a past event is held out of the call list automatically', () => {
 const r=evaluateOfferRow(raw({...eventRow,event_date:'2025-12-31',event_weekday:'Wednesday'}),NOW)!;
 assert.equal(r.event?.expired,true);
 assert.equal(r.tier,'review');
 assert.match(r.problems.join(' '),/has passed/);
});

test('a weekday that does not match the date flags a likely wrong year', () => {
 const r=evaluateOfferRow(raw({...eventRow,event_weekday:'Wednesday'}),NOW)!;
 assert.match(r.problems.join(' '),/does not match 2026-12-31/);
 assert.notEqual(r.tier,'A');
});

test('an event under 14 days away cannot be Tier A', () => {
 const r=evaluateOfferRow(raw({...eventRow,event_date:'2026-12-05',event_weekday:'Saturday',days_until:'4'}),NOW)!;
 assert.equal(r.event?.tooSoon,true);
 assert.equal(r.tier,'B');
});

test('uses the Eastern calendar day late in the evening', () => {
 assert.equal(easternToday(new Date('2026-12-01T03:30:00Z')).toISOString().slice(0,10),'2026-11-30');
});

test('call order puts Tier A first, then the earliest call window', () => {
 const a=evaluateOfferRow(raw({...phoneRow,best_call_window_et:'12:00-16:00'}),NOW)!;
 const b=evaluateOfferRow(raw(phoneRow),NOW)!;
 const c=evaluateOfferRow(raw({...phoneRow,need_2:''}),NOW)!;
 const sorted=[c,a,b].sort(compareOfferRows);
 assert.deepEqual(sorted.map(x=>[x.tier,x.callWindowEt]),[['A','08:00-11:30'],['A','12:00-16:00'],['B','08:00-11:30']]);
});

test('call sheet CSV escapes quotes and neutralizes spreadsheet formulas', () => {
 const r=evaluateOfferRow(raw({...phoneRow,opener:'=HYPERLINK("x")'}),NOW)!;
 const csv=callSheetCsv([{name:'Joe "The" Plumber',city:'Watertown',raw:raw(phoneRow),row:r}]);
 assert.match(csv,/"Joe ""The"" Plumber"/);
 assert.match(csv,/"'=HYPERLINK\(""x""\)"/);
});

test('offer list actions may return to the offers page but never off-site', () => {
 assert.equal(safeQueueReturn('/app/leads/offers?offer=event_promotion'),'/app/leads/offers?offer=event_promotion');
 assert.equal(safeQueueReturn('//evil.example/app/leads/offers'),'/app/leads/import');
});

test('open-data phones: two sources can make Tier A, a single dataset only Tier B', () => {
 const base={...phoneRow,phone_source_url:''};
 assert.equal(evaluateOfferRow(raw({...base,phone_verification:'two_sources'}),NOW)!.tier,'A');
 const single=evaluateOfferRow(raw({...base,phone_verification:'dataset_only'}),NOW)!;
 assert.equal(single.tier,'B');
 assert.match(single.problems.join(' '),/one open-data record/);
});

test('a row rejected during verification is never callable', () => {
 const r=evaluateOfferRow(raw({...phoneRow,verify_status:'rejected',reject_reason:'lead_gen_site'}),NOW)!;
 assert.equal(r.tier,'review');
 assert.match(r.problems.join(' '),/lead_gen_site/);
});

test('open-data rows: not callable until kept, and kept needs an online confirmation from the run', () => {
 const od={...phoneRow,source_type:'overture'};
 assert.equal(evaluateOfferRow(raw(od),NOW)!.tier,'review');
 const noProof=evaluateOfferRow(raw({...od,verify_status:'kept'}),NOW)!;
 assert.equal(noProof.tier,'review');
 assert.match(noProof.problems.join(' '),/without an online confirmation/);
 const badValue=evaluateOfferRow(raw({...od,verify_status:'kept',identity_check:'data_only',identity_url:'https://plumber.example.net'}),NOW)!;
 assert.equal(badValue.tier,'review');
 const ok=evaluateOfferRow(raw({...od,verify_status:'kept',identity_check:'website_match',identity_url:'https://plumber.example.net/contact'}),NOW)!;
 assert.equal(ok.tier,'A');
 assert.deepEqual(ok.problems,[]);
});

test('prepared offer rows stay off the call sheet until the local evidence check passes', () => {
 const prepared={...phoneRow,need_1:'Phone follow-up discovery signal',next_action:'call'};
 assert.equal(evaluateOfferRow(raw(prepared),NOW)!.tier,'review');
 assert.equal(evaluateOfferRow(raw({...prepared,morning_check:'CHECK'}),NOW)!.tier,'review');
 assert.equal(evaluateOfferRow(raw({...prepared,morning_check:'PASS'}),NOW)!.tier,'A');
 assert.equal(evaluateOfferRow(raw({...prepared,morning_check:'PASS',next_action:'hold'}),NOW)!.tier,'review');
});
