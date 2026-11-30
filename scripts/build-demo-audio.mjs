// Records the demo lines once, so the demo has a voice with no API key, no network
// and no browser voice: `SARVAM_API_KEY=… npm run build:audio`.
//
// Writes public/demo/<lang>/<key>.mp3 plus public/demo/manifest.json. The app only
// plays a recording when the manifest text matches the sentence it is about to say,
// so a stale recording can never be spoken for the wrong person.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { fill, latestPayment, LOCALES, renderStatus, spokenDigits } from '../shared/render.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'public', 'demo');
const LANGS = ['ta', 'hi', 'en'];
const read = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, 'data', f), 'utf8'));

const key = process.env.SARVAM_API_KEY?.trim();
const dryRun = process.argv.includes('--dry-run');

if (!key && !dryRun) {
  console.error('Set SARVAM_API_KEY to record the demo audio. (--dry-run prints the lines without calling Sarvam.)');
  process.exit(1);
}

const sample = read('sample-beneficiaries.json');

function linesFor(lang) {
  const answers = read(`answers.${lang}.json`);
  const person = sample.beneficiaries.find((b) => b.mobile === sample.demo[lang]) ?? sample.beneficiaries[0];
  const name = person.name[lang] ?? person.name.en;
  const heard = fill(answers.id_heard, { idlast4: spokenDigits(person.mobile.slice(-4)) });
  return {
    greeting: answers.greeting,
    ask_id: answers.ask_id,
    confirm_person: `${heard} ${fill(answers.confirm_person, { name })}`,
    [latestPayment(person).status]: renderStatus(person, lang, answers),
    didnt_understand: answers.didnt_understand,
    callback_set: fill(answers.callback_set, { name }),
  };
}

async function tts(text, lang) {
  const res = await fetch('https://api.sarvam.ai/text-to-speech', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'api-subscription-key': key },
    body: JSON.stringify({
      text: text.slice(0, 2500),
      language_code: LOCALES[lang],
      model: process.env.SARVAM_TTS_MODEL || 'bulbul:v3',
      output_audio_codec: 'mp3',
      ...(process.env.SARVAM_TTS_SPEAKER ? { speaker: process.env.SARVAM_TTS_SPEAKER } : {}),
    }),
    signal: AbortSignal.timeout(20000),
  });
  if (!res.ok) throw new Error(`Sarvam ${res.status}: ${(await res.text()).slice(0, 160)}`);
  const json = await res.json();
  const audio = json?.audios?.[0];
  if (!audio) throw new Error('Sarvam returned no audio');
  return Buffer.from(audio, 'base64');
}

const manifest = {};
for (const lang of LANGS) {
  const lines = linesFor(lang);
  manifest[lang] = {};
  fs.mkdirSync(path.join(OUT, lang), { recursive: true });
  for (const [slug, text] of Object.entries(lines)) {
    manifest[lang][slug] = text;
    if (dryRun) {
      console.log(`[${lang}/${slug}] ${text.slice(0, 70)}…`);
      continue;
    }
    const mp3 = await tts(text, lang);
    fs.writeFileSync(path.join(OUT, lang, `${slug}.mp3`), mp3);
    console.log(`✔ ${lang}/${slug}.mp3 (${Math.round(mp3.length / 1024)} KB)`);
  }
}

fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(path.join(OUT, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);
console.log(dryRun ? 'Dry run: manifest written, no audio.' : `Done. ${path.relative(ROOT, OUT)}/manifest.json`);
