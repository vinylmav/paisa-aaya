import { lookupPeople } from '../shared/lookup.js';
import { offlineBeneficiaries, offlineConfig, offlineContent } from './offline.js';

async function json(url, init) {
  const res = await fetch(url, init);
  if (!res.ok) throw new Error(`${init?.method ?? 'GET'} ${url} → ${res.status}`);
  return res.json();
}

const post = (body) => ({
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify(body ?? {}),
});

// Every read falls back to the copy bundled with the app, so a dead network
// downgrades the helpline instead of breaking it.
export const api = {
  config: () => json('/api/config').catch(() => offlineConfig),
  content: (lang) => json(`/api/content/${lang}`).catch(() => offlineContent[lang]),
  lookup: (digits) =>
    json(`/api/lookup?id=${encodeURIComponent(digits)}`)
      .then((r) => r.matches)
      .catch(() => lookupPeople(offlineBeneficiaries, digits)),
  beneficiaries: () => json('/api/beneficiaries').then((r) => r.beneficiaries).catch(() => offlineBeneficiaries),
  summary: (id, lang) =>
    json(`/api/summary/${encodeURIComponent(id)}?lang=${lang}`)
      .then((r) => r.text)
      .catch(() => null),
  addCallback: (beneficiaryId, lang) => json('/api/callbacks', post({ beneficiaryId, lang })),
  callbacks: () => json('/api/callbacks').then((r) => r.callbacks).catch(() => []),
  callbackDone: (id) => json(`/api/callbacks/${id}/done`, post()),
  credit: (beneficiaryId) => json(`/api/demo/credit/${beneficiaryId}`, post()),
  reset: () => json('/api/demo/reset', post()),
  understand: (text, lang) => json('/api/understand', post({ text, lang })),
  startCall: (from, lang, person) => json('/api/call/start', post({ from, lang, person })),
  async tts(text, lang) {
    const res = await fetch('/api/tts', post({ text, lang }));
    if (!res.ok) throw new Error(`tts ${res.status}`);
    return res.blob();
  },
  stt: (blob, lang) =>
    json(`/api/stt?lang=${lang}`, { method: 'POST', headers: { 'content-type': blob.type }, body: blob }),
};
