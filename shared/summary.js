// The text a person can copy and show at the bank, to a family member, or to a
// panchayat clerk. One place, so the app, the phone line and the tests agree.

import { formatAmount, latestPayment, paymentVars, renderStatus } from './render.js';

export function buildSummary(person, lang, answers) {
  const p = latestPayment(person);
  const v = paymentVars(person, lang, answers);
  const lines = [`${v.name} · ${v.scheme} · ₹${formatAmount(p.amount)}`, v.dates, renderStatus(person, lang, answers)];
  if (answers.summary_footer) lines.push('', answers.summary_footer);
  return lines.join('\n');
}
