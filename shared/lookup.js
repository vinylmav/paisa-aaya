// How a spoken mobile / job card number is matched to a person. One rule, used by the
// server (store) and by the app when it has to work without a network.

import { digitsOnly } from './numbers.js';

export const MIN_LOOKUP_DIGITS = 6;

export function lookupPeople(people, raw) {
  const q = digitsOnly(raw);
  if (q.length < MIN_LOOKUP_DIGITS) return [];
  const mobile = q.slice(-10);
  return people.filter((b) => {
    if (b.mobile === mobile) return true;
    const sid = digitsOnly(b.schemeId);
    return sid === q || (q.length >= 8 && sid.endsWith(q));
  });
}
