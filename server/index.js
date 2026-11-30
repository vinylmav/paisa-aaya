import express from 'express';
import compression from 'compression';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadContent } from './content.js';
import { createStore } from './store.js';
import { classify, sarvamEnabled, synthesize, transcribe } from './sarvam.js';
import { callbackCall, callProvider, helplineCall, maskedCallTo, placeCall } from './calls.js';
import { agentCallback, agentStatus } from './agentTool.js';
import { startWatcher } from './watcher.js';
import { rateLimit } from './limits.js';
import { LANGS } from '../shared/render.js';
import { buildSummary } from '../shared/summary.js';

try {
  process.loadEnvFile();
} catch {
  // No .env is the normal case.
}

const here = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(here, '..');
const DIST = path.join(ROOT, 'dist');
const DEMO_AUDIO_DIRS = [path.join(DIST, 'demo'), path.join(ROOT, 'public', 'demo')];
const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));

const PORT = Number(process.env.PORT) || 3000;
const store = createStore();
const app = express();

app.set('trust proxy', 1); // so rate limits key on the caller, not the proxy
app.use(compression());
app.use(express.json({ limit: '100kb' }));

const langOf = (v) => (LANGS.includes(v) ? v : 'en');
const answersFor = (l) => loadContent(l).answers;

// Which lines already have a recorded mp3 (see scripts/build-demo-audio.mjs). The
// manifest maps lang → key → the exact text that was recorded, so we only play a
// recording when it says the same thing the engine just decided to say.
function demoAudioIndex() {
  for (const dir of DEMO_AUDIO_DIRS) {
    const file = path.join(dir, 'manifest.json');
    if (!fs.existsSync(file)) continue;
    try {
      return JSON.parse(fs.readFileSync(file, 'utf8'));
    } catch (err) {
      console.warn(`ignoring ${file}: ${err.message}`);
    }
  }
  return {};
}

app.get('/api/health', (_req, res) =>
  res.json({ ok: true, version: pkg.version, uptime: Math.round(process.uptime()) }),
);

app.get('/api/config', (_req, res) =>
  res.json({
    version: pkg.version,
    sarvam: sarvamEnabled(),
    call: callProvider(),
    callTo: callProvider() ? maskedCallTo() : null,
    sampleData: true,
    demo: store.demo(),
    demoAudio: demoAudioIndex(),
  }),
);

app.use('/api', rateLimit({ name: 'api', windowMs: 60_000, max: 180 }));

app.get('/api/content/:lang', (req, res) => res.json(loadContent(req.params.lang)));

app.get('/api/lookup', (req, res) => res.json({ matches: store.lookup(req.query.id) }));

app.get('/api/beneficiaries', (_req, res) => res.json({ beneficiaries: store.all() }));

app.get('/api/summary/:id', (req, res) => {
  const person = store.byId(req.params.id);
  if (!person) return res.status(404).json({ error: 'unknown beneficiary' });
  const lang = langOf(req.query.lang);
  res.json({ text: buildSummary(person, lang, answersFor(lang)), lang, name: person.name[lang] ?? person.name.en });
});

app.post('/api/tts', rateLimit({ name: 'tts', windowMs: 60_000, max: 40 }), async (req, res) => {
  if (!sarvamEnabled()) return res.status(503).json({ error: 'sarvam_not_configured' });
  const { text, lang } = req.body ?? {};
  if (!text) return res.status(400).json({ error: 'text required' });
  const audio = await synthesize(text, langOf(lang));
  res.type('audio/mpeg').send(audio);
});

app.post(
  '/api/stt',
  rateLimit({ name: 'stt', windowMs: 60_000, max: 30 }),
  express.raw({ type: ['audio/*', 'video/webm', 'application/octet-stream'], limit: '5mb' }),
  async (req, res) => {
    if (!sarvamEnabled()) return res.status(503).json({ error: 'sarvam_not_configured' });
    if (!req.body?.length) return res.status(400).json({ error: 'audio required' });
    res.json(await transcribe(req.body, req.get('content-type') || 'audio/webm', req.query.lang));
  },
);

app.post('/api/understand', rateLimit({ name: 'understand', windowMs: 60_000, max: 30 }), async (req, res) => {
  if (!sarvamEnabled()) return res.status(503).json({ error: 'sarvam_not_configured' });
  const { text, lang } = req.body ?? {};
  res.json(await classify(String(text ?? ''), langOf(lang)));
});

app.post('/api/callbacks', (req, res) => {
  const { beneficiaryId, lang } = req.body ?? {};
  if (!store.byId(beneficiaryId)) return res.status(404).json({ error: 'unknown beneficiary' });
  res.status(201).json(store.addCallback(beneficiaryId, langOf(lang)));
});

app.get('/api/callbacks', (_req, res) => res.json({ callbacks: store.callbacks() }));

app.post('/api/callbacks/:id/done', (req, res) => {
  const cb = store.closeCallback(req.params.id);
  if (!cb) return res.status(404).json({ error: 'not found' });
  res.json(cb);
});

app.post('/api/demo/credit/:id', (req, res) => {
  const result = store.markCredited(req.params.id);
  if (!result) return res.status(404).json({ error: 'unknown beneficiary' });
  res.json(result);
});

// Call mode: "ring my phone". The helpline calls DEMO_CALL_TO as if `from` had called in.
app.post('/api/call/start', rateLimit({ name: 'call', windowMs: 60_000, max: 6 }), async (req, res) => {
  if (!callProvider()) return res.status(503).json({ error: 'call_not_configured' });
  const lang = langOf(req.body?.lang);
  const matches = store.lookup(req.body?.from);
  if (!matches.length) return res.status(404).json({ error: 'not_registered' });
  const person = matches.length === 1 ? matches[0] : matches.find((m) => m.id === req.body?.person);
  if (!person) {
    // Shared phone: the caller picks who first, so the agent only ever gets one person's details.
    return res.status(409).json({
      error: 'choose_person',
      choices: matches.map((m) => ({ id: m.id, name: m.name[lang] ?? m.name.en })),
    });
  }
  const call = helplineCall(person, lang, answersFor(lang));
  res.json({ ...(await placeCall(call)), name: call.vars.name });
});

// Tools for a Sarvam inbound agent (the phone line). Optional AGENT_TOOL_TOKEN guards them
// once the server is exposed publicly.
const agentAuth = (req, res, next) => {
  const token = process.env.AGENT_TOOL_TOKEN?.trim();
  if (token && req.get('authorization') !== `Bearer ${token}`) return res.status(401).json({ error: 'unauthorized' });
  next();
};
const agentArgs = (req) => ({ ...req.query, ...(req.body ?? {}) });

app.all('/api/agent/status', agentAuth, (req, res) => res.json(agentStatus(store, answersFor, agentArgs(req))));
app.post('/api/agent/callback', agentAuth, (req, res) => res.json(agentCallback(store, answersFor, agentArgs(req))));

app.post('/api/demo/reset', (_req, res) => {
  store.reset();
  res.json({ ok: true });
});

app.use('/api', (_req, res) => res.status(404).json({ error: 'not found' }));

if (fs.existsSync(DIST)) {
  app.use(express.static(DIST, { maxAge: '1h', setHeaders: (res, file) => {
    if (file.endsWith('.html')) res.setHeader('cache-control', 'no-cache');
  } }));
  app.get('/{*path}', (_req, res) => res.sendFile(path.join(DIST, 'index.html')));
} else {
  app.get('/', (_req, res) => res.type('text').send('Frontend not built. Run `npm run build` (or use `npm run dev`).'));
}

// One place that turns any thrown error into something the app can show and a log we can read.
app.use((err, _req, res, _next) => {
  const status = Number(err.status) || 500;
  console.error(`[${status}] ${err.code ?? err.name}: ${err.message}`);
  if (res.headersSent) return;
  res.status(status).json({
    error: status >= 500 ? 'upstream_failed' : err.message,
    code: err.code ?? null,
    detail: status >= 500 ? err.message.slice(0, 200) : undefined,
  });
});

startWatcher(store, (person, lang) =>
  callProvider() ? placeCall(callbackCall(person, lang, answersFor(lang))) : null,
);

app.listen(PORT, () => {
  console.log(`Paisa Aaya v${pkg.version} on http://localhost:${PORT}`);
  console.log(`  voice: ${sarvamEnabled() ? 'Sarvam (SARVAM_API_KEY set)' : 'browser (no SARVAM_API_KEY)'}`);
  console.log(`  real phone calls: ${callProvider() ? `Sarvam calling agent → ${maskedCallTo()}` : 'off (in-app call screen)'}`);
});
