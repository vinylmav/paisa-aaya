// In-memory sample data + callback requests, written through to disk so a restart
// in the middle of a demo does not lose "call me when it comes". Resets via the
// demo panel (or by deleting data/.state.json).

import fs from 'node:fs';
import { loadSample, STATE_FILE } from './content.js';
import { lookupPeople } from '../shared/lookup.js';

export function createStore({ persist = true } = {}) {
  let sample;
  let callbacks;
  let nextId;

  const save = () => {
    if (!persist) return;
    try {
      fs.writeFileSync(STATE_FILE, JSON.stringify({ sample, callbacks, nextId }), 'utf8');
    } catch (err) {
      // A read-only data dir (some hosts) must not break the demo.
      console.warn('could not save demo state:', err.message);
    }
  };

  function reset() {
    sample = loadSample();
    callbacks = [];
    nextId = 1;
    if (persist) {
      try {
        fs.rmSync(STATE_FILE, { force: true });
      } catch {
        // nothing to remove
      }
    }
  }

  function restore() {
    reset();
    if (!persist) return;
    try {
      const saved = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
      if (saved?.sample?.beneficiaries?.length) sample = saved.sample;
      if (Array.isArray(saved?.callbacks)) callbacks = saved.callbacks;
      if (Number(saved?.nextId) > 0) nextId = Number(saved.nextId);
    } catch {
      // No saved state is the normal case.
    }
  }

  restore();

  const all = () => sample.beneficiaries;
  const byId = (id) => all().find((b) => b.id === id);

  const lookup = (raw) => lookupPeople(all(), raw);

  function addCallback(beneficiaryId, lang) {
    const existing = callbacks.find((c) => c.beneficiaryId === beneficiaryId && c.status === 'waiting');
    if (existing) {
      existing.lang = lang;
      save();
      return existing;
    }
    const cb = { id: String(nextId++), beneficiaryId, lang, status: 'waiting', createdAt: new Date().toISOString() };
    callbacks.push(cb);
    save();
    return cb;
  }

  // Demo-only stand-in for "the government feed says it was credited". The watcher
  // notices on its next check and places any waiting callback.
  function markCredited(beneficiaryId) {
    const b = byId(beneficiaryId);
    if (!b?.payments?.length) return null;
    const p = b.payments[0];
    p.status = 'credited';
    p.creditedOn = new Date().toISOString().slice(0, 10);
    const waiting = callbacks.filter((c) => c.beneficiaryId === beneficiaryId && c.status === 'waiting').length;
    save();
    return { beneficiary: b, waiting };
  }

  function closeCallback(id) {
    const cb = callbacks.find((c) => c.id === id);
    if (!cb) return null;
    cb.status = 'done';
    save();
    return cb;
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
    closeCallback,
  };
}
