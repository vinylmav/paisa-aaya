// Speaking and listening. Sarvam (server proxy) when configured, else the browser's Web Speech API.

import { LOCALES } from '../shared/render.js';
import { api } from './api.js';

let useSarvam = false;
export const setSarvam = (on) => { useSarvam = on; };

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
  speakToken++;
  if ('speechSynthesis' in window) window.speechSynthesis.cancel();
  if (currentAudio) {
    currentAudio.pause();
    currentAudio = null;
  }
}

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

async function playSarvam(text, lang, token) {
  const cacheKey = `${lang}:${text}`;
  let url = audioCache.get(cacheKey);
  if (!url) {
    url = URL.createObjectURL(await api.tts(text, lang));
    audioCache.set(cacheKey, url);
  }
  if (token !== speakToken) return;
  const audio = new Audio(url);
  currentAudio = audio;
  await new Promise((resolve, reject) => {
    audio.onended = resolve;
    audio.onerror = () => reject(new Error('audio playback failed'));
    audio.play().catch(reject);
  });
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

/** Speak and resolve when done. Returns which engine spoke. */
export async function speak(text, lang) {
  stopSpeaking();
  const token = speakToken;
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

const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;

export const canBrowserListen = () => Boolean(Recognition) && window.isSecureContext;
export const canRecord = () =>
  Boolean(navigator.mediaDevices?.getUserMedia && window.MediaRecorder) && window.isSecureContext;
export const canListen = () => (useSarvam ? canRecord() || canBrowserListen() : canBrowserListen());

const micError = (code) => Object.assign(new Error(code), { code });

/** Listen for one utterance. Returns { promise: Promise<string>, stop() }. */
export function listen(lang) {
  return useSarvam && canRecord() ? listenSarvam(lang) : listenBrowser(lang);
}

function listenBrowser(lang) {
  const rec = new Recognition();
  rec.lang = LOCALES[lang];
  rec.interimResults = false;
  rec.maxAlternatives = 1;
  const promise = new Promise((resolve, reject) => {
    let text = '';
    rec.onresult = (e) => { text = e.results[0][0].transcript; };
    rec.onerror = (e) => {
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') reject(micError('mic-blocked'));
      else if (e.error === 'no-speech' || e.error === 'aborted') resolve('');
      else reject(micError(e.error));
    };
    rec.onend = () => resolve(text);
    rec.start();
  });
  return { promise, stop: () => rec.stop() };
}

// Records until ~1.2s of silence after speech (or 8s), then transcribes with Sarvam.
function listenSarvam(lang) {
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
      const level = Math.max(...buf.map((v) => Math.abs(v - 128)));
      const now = performance.now();
      if (level > 12) {
        heard = true;
        quietSince = now;
      }
      if ((heard && now - quietSince > 1200) || now - started > 8000) stopFn();
      else requestAnimationFrame(tick);
    };
    tick();

    await done;
    stream.getTracks().forEach((t) => t.stop());
    ctx.close();
    if (!heard) return '';
    const blob = new Blob(chunks, { type: recorder.mimeType || 'audio/webm' });
    return (await api.stt(blob, lang)).transcript ?? '';
  })();
  return { promise, stop: () => stopFn() };
}
