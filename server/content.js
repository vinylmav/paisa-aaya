import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { LANGS } from '../shared/render.js';

export const DATA_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../data');
export const STATE_FILE = path.join(DATA_DIR, '.state.json');

const readJson = (file) => JSON.parse(fs.readFileSync(path.join(DATA_DIR, file), 'utf8'));

// Read from disk on every call so dictated phrase edits show up without a rebuild.
export function loadContent(lang) {
  if (!LANGS.includes(lang)) throw Object.assign(new Error(`unknown language ${lang}`), { status: 404 });
  return {
    phrases: readJson(`phrases.${lang}.json`),
    answers: readJson(`answers.${lang}.json`),
    ui: readJson(`ui.${lang}.json`),
  };
}

export function loadSample() {
  return readJson('sample-beneficiaries.json');
}
