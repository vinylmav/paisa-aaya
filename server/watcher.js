// "Call me when it comes": checks every waiting request against the payment records.
// Here the records are the in-memory sample; in production this reads the official
// payment-status feed (status changes a few times a day, so a check every few minutes is plenty).

import { latestPayment } from '../shared/render.js';

/** placeCall(person, lang) → { via, to, id } | null (null = no phone provider; ring in the app). */
export async function checkCallbacks(store, placeCall) {
  const due = store
    .callbacks()
    .filter((c) => c.status === 'waiting' && latestPayment(store.byId(c.beneficiaryId))?.status === 'credited');
  for (const cb of due) {
    cb.status = 'calling';
    try {
      const call = await placeCall(store.byId(cb.beneficiaryId), cb.lang);
      Object.assign(cb, call ? { status: 'called', ...call } : { status: 'ringing' });
    } catch (err) {
      console.error(err.message);
      Object.assign(cb, { status: 'ringing', error: err.message });
    }
  }
  return due;
}

export function startWatcher(store, placeCall, intervalMs = 2000) {
  let busy = false;
  const timer = setInterval(async () => {
    if (busy) return;
    busy = true;
    try {
      await checkCallbacks(store, placeCall);
    } finally {
      busy = false;
    }
  }, intervalMs);
  timer.unref();
  return timer;
}
