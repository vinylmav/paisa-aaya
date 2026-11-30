// In-memory sample data + callback requests. Resets on restart (or via the demo panel).

import { loadSample } from './content.js';
import { digitsOnly } from '../shared/numbers.js';

export function createStore() {
  let sample;
  let callbacks;
  let nextId;

  function reset() {
    sample = loadSample();
    callbacks = [];
    nextId = 1;
  }
  reset();

  const all = () => sample.beneficiaries;
  const byId = (id) => all().find((b) => b.id === id);

  function lookup(raw) {
    const q = digitsOnly(raw);
    if (q.length < 6) return [];
    const mobile = q.slice(-10);
    return all().filter((b) => {
      if (b.mobile === mobile) return true;
      const sid = digitsOnly(b.schemeId);
      return sid === q || (q.length >= 8 && sid.endsWith(q));
    });
  }

  function addCallback(beneficiaryId, lang) {
    const existing = callbacks.find((c) => c.beneficiaryId === beneficiaryId && c.status === 'waiting');
    if (existing) {
      existing.lang = lang;
      return existing;
    }
    const cb = { id: String(nextId++), beneficiaryId, lang, status: 'waiting', createdAt: new Date().toISOString() };
    callbacks.push(cb);
    return cb;
  }

  // Demo-only stand-in for "the government feed says it was credited". The watcher
  // notices on its next check and places any waiting callback.
  function markCredited(beneficiaryId) {
    const b = byId(beneficiaryId);
    if (!b) return null;
    const p = b.payments[0];
    p.status = 'credited';
    p.creditedOn = new Date().toISOString().slice(0, 10);
    const waiting = callbacks.filter((c) => c.beneficiaryId === beneficiaryId && c.status === 'waiting').length;
    return { beneficiary: b, waiting };
  }

  return {
    reset,
    all,
    byId,
    lookup,
    demo: () => sample.demo,
    callbacks: () => callbacks,
    callback: (id) => callbacks.find((c) => c.id === id),
    addCallback,
    markCredited,
  };
}
