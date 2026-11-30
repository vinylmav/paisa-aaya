// Turns a beneficiary record + answer template into the sentence we speak.

export const LANGS = ['ta', 'hi', 'en'];
export const LOCALES = { ta: 'ta-IN', hi: 'hi-IN', en: 'en-IN' };

export const STATUS = {
  credited: { tone: 'ok', label: 'label_credited', step: null, icons: ['🏦', '✅'] },
  processing: { tone: 'wait', label: 'label_processing', step: 'step_wait', icons: ['🏠', '⏳'] },
  pending_approval: { tone: 'wait', label: 'label_pending_approval', step: 'step_wait', icons: ['🏠', '⏳'] },
  rejected_aadhaar: { tone: 'bad', label: 'label_rejected', step: 'step_aadhaar', icons: ['🪪', '📘', '➜', '🏦'] },
  rejected_account_frozen: { tone: 'bad', label: 'label_rejected', step: 'step_kyc', icons: ['🪪', '📘', '➜', '🏦'] },
  rejected_account_closed: { tone: 'bad', label: 'label_rejected', step: 'step_panchayat', icons: ['📘', '➜', '🏛️'] },
};

export const isRejected = (status) => String(status).startsWith('rejected');

export function fill(template, vars) {
  return String(template ?? '').replace(/\{(\w+)\}/g, (m, k) => (vars[k] ?? m));
}

const asDate = (iso) => new Date(`${iso}T00:00:00Z`);

export function formatDay(iso, lang) {
  return new Intl.DateTimeFormat(LOCALES[lang], { day: 'numeric', month: 'long', timeZone: 'UTC' }).format(asDate(iso));
}

function formatMonth(iso, lang) {
  return new Intl.DateTimeFormat(LOCALES[lang], { month: 'long', timeZone: 'UTC' }).format(asDate(iso));
}

export function formatAmount(n) {
  return new Intl.NumberFormat('en-IN').format(n);
}

// "4521" -> "4 5 2 1" so TTS reads digits, not "four thousand…".
export const spokenDigits = (s) => String(s).split('').join(' ');

export const latestPayment = (b) => b.payments[0];

// Wages are per work spell (day + month); pensions and PM-KISAN are per month.
export function formatPeriod(b, p, lang, answers) {
  const fmt = b.scheme === 'nrega' ? formatDay : formatMonth;
  const from = fmt(p.from, lang);
  const to = fmt(p.to, lang);
  return from === to ? from : fill(answers.date_range, { from, to });
}

export function paymentVars(b, lang, answers, payment = latestPayment(b)) {
  const p = payment;
  return {
    name: b.name[lang] ?? b.name.en,
    scheme: answers[`scheme_${b.scheme}`] ?? b.scheme,
    amount: formatAmount(p.amount),
    dates: formatPeriod(b, p, lang, answers),
    date: p.creditedOn ? formatDay(p.creditedOn, lang) : '',
    bank: b.bank[lang] ?? b.bank.en,
    last4: spokenDigits(b.last4),
  };
}

export function renderStatus(b, lang, answers) {
  const status = latestPayment(b).status;
  return fill(answers[status] ?? answers.didnt_understand, paymentVars(b, lang, answers));
}

export function renderKey(key, b, lang, answers) {
  return fill(answers[key], paymentVars(b, lang, answers));
}
