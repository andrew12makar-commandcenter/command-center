#!/usr/bin/env node
// Rebuild the Medical Services call list from the cleaned source CSV.
// Idempotent: the same source always writes the same file. It only writes
// docs/three-offer-leads/final/medical_services-import.csv and does not open
// the missed-call, retention or archived event files.
//
//   node --experimental-strip-types scripts/import-medical-leads.mjs
//
// Does not connect to a database. Call notes and call status stay in Supabase
// and are untouched. Apply supabase/migrations/0012_medical_services_offer.sql
// before saving Medical Services call status in production.

import {readFile, writeFile} from 'node:fs/promises';
import {dirname, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {buildMedicalImportCsv, medicalImportRows, MEDICAL_IMPORT_FILE, MEDICAL_PERSONALIZATION_FILE, MEDICAL_SOURCE_FILE} from '../lib/medical-leads.ts';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const sourcePath = resolve(root, MEDICAL_SOURCE_FILE);
const personalizationPath = resolve(root, MEDICAL_PERSONALIZATION_FILE);
const outputPath = resolve(root, MEDICAL_IMPORT_FILE);
const outputName = outputPath.split('/').at(-1);
if (outputName !== 'medical_services-import.csv') {
  console.error('Refusing to write: the medical import path is not medical_services-import.csv.');
  process.exit(1);
}

const source = await readFile(sourcePath, 'utf8');
const personalization = await readFile(personalizationPath, 'utf8');
const csv = buildMedicalImportCsv(source, personalization);
await writeFile(outputPath, csv);
console.log(`Wrote ${medicalImportRows(source, personalization).length} medical leads to ${MEDICAL_IMPORT_FILE}`);
