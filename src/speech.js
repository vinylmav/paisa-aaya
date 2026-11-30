// Speaking and listening.
//   speak:   recorded demo audio → Sarvam (server proxy) → the browser's own voice.
//   listen:  Sarvam STT (records, detects silence) or the browser's Speech Recognition,
//            which is the one that can show words while the person is still talking.

import { LOCALES } from '../shared/render.js';
import { api } from './api.js';

let useSarvam = false;
export const setSarvam = (on) => { useSarvam = on; };

// Slugs that have a recorded mp3 in /demo/<lang>/ — filled from /api/config.
let demoAudio = {};
export const setDemoAudio = (map) => { demoAudio = map ?? {}; };
// Only play a recording when its manifest text matches what we are about to say.
const hasDemoAudio = (lang, key, text) => Boolean(key && demoAudio?.[lang]?.[key] === text);

// Lets tests and the demo panel see what was actually said.
function record(entry) {
  window.__paisaAaya ??= { spoken: [] };
  window.__paisaAaya.spoken.push({ ...entry, at: Date.now() });
}

/* ---------- speaking ---------- */

const audioCache = new Map();
let currentAudio = null;
let speakToken = 0;

export function stopSpeaking() {
  speakToken += 1;
  if ('speechSynthesis' in window) window.speechSynthesis.cancel();
  if (currentAudio) {
    currentAudio.pause();
    currentAudio.currentTime = 0;
    currentAudio = null;
  }
}

export const isSpeaking = () => Boolean(currentAudio) || window.speechSynthesis?.speaking === true;

function voicesReady() {
  return new Promise((resolve) => {
    if (!('speechSynthesis' in window)) return resolve([]);
    const now = window.speechSynthesis.getVoices();
    if (now.length) return resolve(now);
    const timer = setTimeout(() => resolve(window.speechSynthesis.getVoices()), 1200);
    window.speechSynthesis.addEventListener(
      'voiceschanged',
      () => {
        clearTimeout(timer);
        resolve(window.speechSynthesis.getVoices());
      },
      { once: true },
    );
  });
}

export async function browserVoiceFor(lang) {
  const voices = await voicesReady();
  const loc = LOCALES[lang].toLowerCase();
  const norm = (v) => v.lang?.replace('_', '-').toLowerCase();
  return voices.find((v) => norm(v) === loc) ?? voices.find((v) => norm(v)?.startsWith(`${lang}-`)) ?? null;
}

function playUrl(url, token) {
  return new Promise((resolve, reject) => {
    if (token !== speakToken) return resolve('stopped');
    const audio = new Audio(url);
    currentAudio = audio;
    audio.onended = () => {
      if (currentAudio === audio) currentAudio = null;
      resolve('ended');
    };
    audio.onerror = () => {
      if (currentAudio === audio) currentAudio = null;
      reject(new Error('audio playback failed'));
    };
    audio.play().catch(reject);
    return undefined;
  });
}

async function playSarvam(text, lang, token) {
  const cacheKey = `${lang}:${text}`;
  let url = audioCache.get(cacheKey);
  if (!url) {
    url = URL.createObjectURL(await api.tts(text, lang));
    audioCache.set(cacheKey, url);
  }
  await playUrl(url, token);
}

async function speakBrowser(text, lang, token) {
  if (!('speechSynthesis' in window)) return 'none';
  const voice = await browserVoiceFor(lang);
  if (token !== speakToken) return 'browser';
  // Chrome cuts off long utterances, so queue one per sentence.
  const parts = text.split(/(?<=[.!?।])\s+/).filter(Boolean);
  await new Promise((resolve) => {
    const guard = setTimeout(resolve, 3000 + text.length * 120);
    parts.forEach((part, i) => {
      const u = new SpeechSynthesisUtterance(part);
      u.lang = LOCALES[lang];
      if (voice) u.voice = voice;
      u.rate = 0.92;
      if (i === parts.length - 1) {
        u.onend = u.onerror = () => {
          clearTimeout(guard);
          resolve();
        };
      }
      window.speechSynthesis.speak(u);
    });
  });
  return voice ? 'browser' : 'browser-novoice';
}

/**
 * Speak and resolve when done. Returns which engine spoke.
 * `opts.key` names a line that may have a recorded mp3 (see scripts/build-demo-audio.mjs),
 * so the demo still has a voice with no key, no network and no browser voice.
 */
export async function speak(text, lang, opts = {}) {
  stopSpeaking();
  const token = speakToken;

  if (hasDemoAudio(lang, opts.key, text)) {
    try {
      record({ text, lang, engine: 'demo', key: opts.key });
      await playUrl(`/demo/${lang}/${opts.key}.mp3`, token);
      return 'demo';
    } catch {
      // A missing or unplayable file is not an error: fall through to live speech.
    }
  }

  if (useSarvam) {
    try {
      record({ text, lang, engine: 'sarvam' });
      await playSarvam(text, lang, token);
      return 'sarvam';
    } catch (err) {
      console.warn('Sarvam TTS failed, using browser voice', err);
    }
  }
  record({ text, lang, engine: 'browser' });
  return speakBrowser(text, lang, token);
}

/* ---------- listening ---------- */

const Recognition = typeof window !== 'undefined'
  ? window.SpeechRecognition || window.webkitSpeechRecognition
  : undefined;

export const canBrowserListen = () => Boolean(Recognition) && window.isSecureContext;
export const canRecord = () =>
  Boolean(navigator.mediaDevices?.getUserMedia && window.MediaRecorder) && window.isSecureContext;
export const canListen = () => (useSarvam ? canRecord() || canBrowserListen() : canBrowserListen());

const micError = (code) => Object.assign(new Error(code), { code });

/**
 * Listen for one utterance. Returns { promise: Promise<string>, stop() }.
 * onInterim(text) fires with words while the person is still speaking (browser engine only);
 * onLevel(0..1) fires with the microphone level, for the waveform.
 */
export function listen(lang, { onInterim, onLevel } = {}) {
  return useSarvam && canRecord() ? listenSarvam(lang, { onLevel }) : listenBrowser(lang, { onInterim });
}

function listenBrowser(lang, { onInterim }) {
  const rec = new Recognition();
  rec.lang = LOCALES[lang];
  rec.interimResults = true;
  rec.maxAlternatives = 1;
  const promise = new Promise((resolve, reject) => {
    let finalText = '';
    rec.onresult = (e) => {
      let interim = '';
      for (let i = e.resultIndex; i < e.results.length; i += 1) {
        const chunk = e.results[i][0].transcript;
        if (e.results[i].isFinal) finalText += chunk;
        else interim += chunk;
      }
      onInterim?.((finalText + interim).trim());
    };
    rec.onerror = (e) => {
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') reject(micError('mic-blocked'));
      else if (e.error === 'no-speech' || e.error === 'aborted') resolve('');
      else reject(micError(e.error));
    };
    rec.onend = () => resolve(finalText.trim());
    rec.start();
  });
  return { promise, stop: () => rec.stop() };
}

// Records until ~1.2s of silence after speech (or 8s), then transcribes with Sarvam.
function listenSarvam(lang, { onLevel }) {
  let stopFn = () => {};
  const promise = (async () => {
    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      throw micError('mic-blocked');
    }
    const recorder = new MediaRecorder(stream);
    const chunks = [];
    recorder.ondataavailable = (e) => e.data.size && chunks.push(e.data);

    const ctx = new AudioContext();
    const analyser = ctx.createAnalyser();
    ctx.createMediaStreamSource(stream).connect(analyser);
    const buf = new Uint8Array(analyser.fftSize);
    let heard = false;
    let quietSince = performance.now();
    const started = performance.now();

    const done = new Promise((resolve) => { recorder.onstop = resolve; });
    stopFn = () => recorder.state === 'recording' && recorder.stop();
    recorder.start();

    const tick = () => {
      if (recorder.state !== 'recording') return;
      analyser.getByteTimeDomainData(buf);
      let peak = 0;
      for (const v of buf) peak = Math.max(peak, Math.abs(v - 128));
      onLevel?.(Math.min(1, peak / 40));
      const now = performance.now();
      if (peak > 12) {
        heard = true;
        quietSince = now;
      }
      if ((heard && now - quietSince > 1200) || now - started > 8000) stopFn();
      else requestAnimationFrame(tick);
    };
    tick();

    await done;
    onLevel?.(0);
    stream.getTracks().forEach((t) => t.stop());
    ctx.close();
    if (!heard) return '';
    const blob = new Blob(chunks, { type: recorder.mimeType || 'audio/webm' });
    return (await api.stt(blob, lang)).transcript ?? '';
  })();
  return { promise, stop: () => stopFn() };
}
