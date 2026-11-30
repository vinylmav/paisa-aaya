// HTTP tools for a Sarvam Voice Agent answering the phone line.
// The agent passes the caller's number; we return the exact sentence to say, built from data.

import { LANGS, fill, latestPayment, paymentVars, renderKey, renderStatus } from '../shared/render.js';

const langOf = (v) => {
  const l = String(v ?? '').slice(0, 2).toLowerCase();
  if (LANGS.includes(l)) return l;
  return { tamil: 'ta', hindi: 'hi', english: 'en' }[String(v ?? '').toLowerCase()] ?? 'en';
};

function pick(matches, name) {
  if (!name) return matches.length === 1 ? matches[0] : null;
  const n = String(name).toLowerCase();
  return matches.find((m) => Object.values(m.name).some((x) => x.toLowerCase().includes(n) || n.includes(x.toLowerCase().split(' ')[0])));
}

export function agentStatus(store, loadAnswers, { phone, lang, name }) {
  const l = langOf(lang);
  const answers = loadAnswers(l);
  const matches = store.lookup(phone);
  if (!matches.length) return { found: false, say: answers.not_found };
  const person = pick(matches, name);
  if (!person) {
    const names = matches.map((m) => m.name[l] ?? m.name.en);
    return {
      found: true,
      needs_name: true,
      names,
      say: fill(answers.which_person, { count: matches.length, names: names.join(', ') }),
    };
  }
  const p = latestPayment(person);
  const vars = paymentVars(person, l, answers);
  return {
    found: true,
    person_id: person.id,
    status: p.status,
    ...vars,
    // Ask this first; read `say` only after the caller confirms.
    confirm: fill(answers.confirm_person, vars),
    say: renderStatus(person, l, answers),
  };
}

export function agentCallback(store, loadAnswers, { phone, lang, name }) {
  const l = langOf(lang);
  const status = agentStatus(store, loadAnswers, { phone, lang: l, name });
  if (!status.person_id) return status;
  const answers = loadAnswers(l);
  const person = store.byId(status.person_id);
  if (status.status === 'credited') {
    return { ...status, say: `${renderKey('callback_already', person, l, answers)} ${status.say}` };
  }
  store.addCallback(person.id, l);
  const key = status.status.startsWith('rejected') ? 'callback_set_after_fix' : 'callback_set';
  return { ...status, callback: true, say: renderKey(key, person, l, answers) };
}
