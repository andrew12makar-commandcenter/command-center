import 'server-only';
import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {OFFERS} from './offer-leads';

export async function loadLeadGenerator() {
  const root = join(process.cwd(), 'docs/three-offer-leads/final');
  const read = (path: string) => readFile(join(root, path), 'utf8');
  return Promise.all(OFFERS.map(async offer => {
    const [queue, prompt, ready, routes, eventIntake, eventInstructions, eventMetrics] = await Promise.all([
      read(`bots/${offer}-slice.csv`),
      read(`bots/${offer}-instructions.txt`),
      read(`${offer}-import.csv`),
      offer === 'event_promotion' ? read('bots/event-routes.csv') : Promise.resolve(''),
      offer === 'event_promotion' ? read('event-intake.csv') : Promise.resolve(''),
      offer === 'event_promotion' ? read('event-intake-instructions.txt') : Promise.resolve(''),
      offer === 'event_promotion' ? read('event-intake-metrics.json').then(value => JSON.parse(value)) : Promise.resolve(null),
    ]);
    return {offer, queue, prompt, ready, routes, eventIntake, eventInstructions, eventMetrics};
  }));
}
