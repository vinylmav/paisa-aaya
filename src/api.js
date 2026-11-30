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

export const api = {
  config: () => json('/api/config'),
  content: (lang) => json(`/api/content/${lang}`),
  lookup: (digits) => json(`/api/lookup?id=${encodeURIComponent(digits)}`).then((r) => r.matches),
  beneficiaries: () => json('/api/beneficiaries').then((r) => r.beneficiaries),
  addCallback: (beneficiaryId, lang) => json('/api/callbacks', post({ beneficiaryId, lang })),
  callbacks: () => json('/api/callbacks').then((r) => r.callbacks),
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
