// Phrase-based intent matching. Phrase lists live in data/phrases.<lang>.json.

export const INTENTS = ['call_me', 'repeat', 'why_stuck', 'check_payment', 'yes', 'no'];
const THRESHOLD = 0.6;

export function normalize(text) {
  return String(text ?? '')
    .toLowerCase()
    .normalize('NFC')
    .replace(/[\p{P}\p{S}]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const tokens = (s) => (s ? s.split(' ') : []);

// Tamil and Hindi inflect heavily (வந்ததா / வந்ததும்), so long words match on a
// 4-code-point stem. Short words must match exactly.
function tokenMatches(phraseTok, uttToks) {
  const cps = [...phraseTok];
  if (cps.length <= 3) return uttToks.includes(phraseTok);
  const stem = cps.slice(0, 4).join('');
  return uttToks.some((t) => t.startsWith(stem));
}

export function scorePhrase(utterance, phrase) {
  const u = normalize(utterance);
  const p = normalize(phrase);
  if (!p || !u) return 0;
  const pt = tokens(p);
  if (` ${u} `.includes(` ${p} `)) return 1 + pt.length * 0.01;
  // Weight by length so filler words ("is", "the") can't carry a match on their own.
  const ut = tokens(u);
  const len = (t) => [...t].length;
  const total = pt.reduce((n, t) => n + len(t), 0);
  return pt.filter((t) => tokenMatches(t, ut)).reduce((n, t) => n + len(t), 0) / total;
}

export function matchIntent(utterance, phrases) {
  let best = null;
  for (const intent of INTENTS) {
    for (const phrase of phrases?.[intent] ?? []) {
      const score = scorePhrase(utterance, phrase);
      // INTENTS is in priority order, so a tie keeps the earlier (more specific) intent.
      if (score >= THRESHOLD && (!best || score > best.score)) best = { intent, score, phrase };
    }
  }
  return best;
}
