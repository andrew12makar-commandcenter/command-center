import 'server-only';
import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {OFFERS} from './offer-leads';

export async function loadLeadGenerator() {
  const root = join(process.cwd(), 'docs/three-offer-leads/final');
  const read = (path: string) => readFile(join(root, path), 'utf8');
  return Promise.all(OFFERS.map(async offer => ({
    offer,
    ready: await read(`${offer}-import.csv`),
  })));
}
