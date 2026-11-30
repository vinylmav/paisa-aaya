// Sarvam (api.sarvam.ai) — only used when SARVAM_API_KEY is set. The key never leaves the server.

import { LOCALES, LANGS } from '../shared/render.js';
import { INTENTS } from '../shared/intent.js';

const BASE = 'https://api.sarvam.ai';
const key = () => process.env.SARVAM_API_KEY?.trim();

export const sarvamEnabled = () => Boolean(key());

const fail = (message, code) => Object.assign(new Error(message), { status: 502, code });

async function call(path, init, timeoutMs) {
  let res;
  try {
    res = await fetch(`${BASE}${path}`, {
      ...init,
      headers: { 'api-subscription-key': key(), ...init.headers },
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (err) {
    const timedOut = err.name === 'TimeoutError' || err.name === 'AbortError';
    throw fail(timedOut ? `Sarvam ${path} timed out` : `Sarvam ${path} unreachable: ${err.message}`, 'upstream_unreachable');
  }
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw fail(`Sarvam ${path} ${res.status}: ${body.slice(0, 200)}`, 'upstream_error');
  }
  try {
    return await res.json();
  } catch {
    throw fail(`Sarvam ${path} returned a body that is not JSON`, 'upstream_bad_body');
  }
}

export async function synthesize(text, lang) {
  const body = {
    text: String(text).slice(0, 2500),
    language_code: LOCALES[lang] ?? 'en-IN',
    model: process.env.SARVAM_TTS_MODEL || 'bulbul:v3',
    output_audio_codec: 'mp3',
  };
  if (process.env.SARVAM_TTS_SPEAKER) body.speaker = process.env.SARVAM_TTS_SPEAKER;
  const json = await call('/text-to-speech', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  }, 15000);
  const first = json?.audios?.[0];
  if (!first) throw fail('Sarvam text-to-speech returned no audio', 'tts_empty');
  return Buffer.from(first, 'base64');
}

export async function transcribe(audio, mimeType, lang) {
  const form = new FormData();
  const ext = mimeType.includes('ogg') ? 'ogg' : mimeType.includes('mp4') ? 'm4a' : 'webm';
  form.append('file', new Blob([audio], { type: mimeType }), `speech.${ext}`);
  form.append('model', process.env.SARVAM_STT_MODEL || 'saaras:v4');
  form.append('language_code', LANGS.includes(lang) ? LOCALES[lang] : 'unknown');
  const json = await call('/speech-to-text', { method: 'POST', body: form }, 20000);
  if (typeof json?.transcript !== 'string') throw fail('Sarvam speech-to-text returned no transcript', 'stt_empty');
  return { transcript: json.transcript, languageCode: json.language_code ?? null };
}

// Only used when phrase matching found nothing. It may pick an intent or read out
// digits; it never produces amounts, dates or reasons — those come from data.
export async function classify(text, lang) {
  const json = await call('/v1/chat/completions', {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${key()}` },
    body: JSON.stringify({
      model: process.env.SARVAM_LLM_MODEL || 'sarvam-105b',
      temperature: 0,
      max_tokens: 200,
      response_format: { type: 'json_object' },
      messages: [
        {
          role: 'system',
          content:
            'You route requests for a helpline about government payments (MGNREGA wages, pensions, PM-KISAN). ' +
            `Reply with JSON {"intent": one of ${JSON.stringify([...INTENTS, 'unknown'])}, "digits": string of any ID or phone number digits spoken, else ""}. ` +
            'check_payment = asking if money came; why_stuck = asking why it has not come or failed; ' +
            'call_me = asking to be called/told when it comes; repeat = asking to hear it again.',
        },
        { role: 'user', content: `[${lang}] ${text}` },
      ],
    }),
  }, 8000);
  let parsed = {};
  try {
    parsed = JSON.parse(json?.choices?.[0]?.message?.content ?? '{}');
  } catch {
    parsed = {};
  }
  return {
    intent: INTENTS.includes(parsed.intent) ? parsed.intent : null,
    digits: String(parsed.digits ?? '').replace(/\D/g, ''),
  };
}
