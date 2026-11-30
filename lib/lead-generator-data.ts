import 'server-only';
import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {OFFERS} from './offer-leads';

export async function loadLeadGenerator() {
  const root = join(process.cwd(), 'docs/three-offer-leads/final');
  const read = (path: string) => readFile(join(root, path), 'utf8');
  // Event Promotion has no phone-verified rows yet; its 200 discovered events
  // (event-intake.csv) are shown so the researched list is never hidden.
  return Promise.all(OFFERS.map(async offer => ({
    offer,
    ready: await read(`${offer}-import.csv`),
    discovered: offer === 'event_promotion' ? await read('event-intake.csv').catch(() => '') : '',
  })));
}
