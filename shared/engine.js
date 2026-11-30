// The conversation: 70% natural (any phrasing → intent), 30% guided
// (read back IDs, offer choices, facts only ever come from the record).

import { matchIntent, normalize, INTENTS } from './intent.js';
import { extractDigits, MIN_ID_DIGITS } from './numbers.js';
import { fill, isRejected, latestPayment, renderKey, renderStatus, spokenDigits } from './render.js';

export const initialState = () => ({
  awaiting: null,
  pendingIntent: null,
  person: null,
  candidates: null,
  lastReply: null,
  confirmReply: null,
});

function matchName(text, candidates) {
  const u = ` ${normalize(text)} `;
  return candidates?.find((c) =>
    Object.values(c.name).some((n) => u.includes(` ${normalize(n).split(' ')[0]}`)),
  )?.id;
}

const CONFIRM_INTENTS = ['yes', 'no'];

/**
 * input: { text } | { intent } | { digits } | { personId }
 * ctx:   { lang, phrases, answers, lookup(digits), registerCallback(person), classify?(text) }
 * returns { state, reply: { text, person?, choices?, confirm?, callback?, key } }
 */
export async function respond(state, input, ctx) {
  const { lang, phrases, answers } = ctx;
  let { intent, digits, personId } = input;
  const confirming = state.awaiting === 'confirm';

  if (input.text != null) {
    // Yes/no only mean something right after "Am I speaking with …?".
    const usable = confirming
      ? phrases
      : Object.fromEntries(Object.entries(phrases).filter(([k]) => !CONFIRM_INTENTS.includes(k)));
    intent = matchIntent(input.text, usable)?.intent;
    const d = extractDigits(input.text);
    if (d.length >= MIN_ID_DIGITS) digits = d;
    if (state.awaiting === 'person' && !digits) personId = matchName(input.text, state.candidates);
    if (!intent && !digits && !personId && ctx.classify) {
      const guess = await ctx.classify(input.text).catch(() => null);
      if (INTENTS.includes(guess?.intent)) intent = guess.intent;
      if (guess?.digits?.length >= MIN_ID_DIGITS) digits = guess.digits;
    }
  }
  if (!confirming && CONFIRM_INTENTS.includes(intent)) intent = undefined;

  const finish = (person, reply) => ({
    state: { ...initialState(), person, lastReply: reply },
    reply,
  });

  // Nothing about the payment is said until the person confirms who they are.
  if (confirming && !digits) {
    const person = state.candidates[0];
    if (intent === 'yes') return finish(person, await answerFor(person, state.pendingIntent, '', ctx));
    if (intent === 'no') {
      const reply = { key: 'confirm_no', text: answers.confirm_no, ask: 'id' };
      return { state: { ...initialState(), awaiting: 'id', pendingIntent: state.pendingIntent }, reply };
    }
    return { state, reply: state.confirmReply };
  }

  if (intent === 'repeat') {
    if (state.lastReply) return { state, reply: { ...state.lastReply, repeated: true } };
    return { state, reply: { key: 'nothing_to_repeat', text: answers.nothing_to_repeat } };
  }

  if (personId && state.candidates) {
    const person = state.candidates.find((c) => c.id === personId);
    if (person) return finish(person, await answerFor(person, state.pendingIntent, '', ctx));
  }

  if (digits) {
    const matches = await ctx.lookup(digits);
    const heard = fill(answers.id_heard, { idlast4: spokenDigits(digits.slice(-4)) });
    const wanted = intent ?? state.pendingIntent ?? 'check_payment';
    if (!matches.length) {
      const reply = { key: 'not_found', text: `${heard} ${answers.not_found}`, ask: 'id' };
      return { state: { ...state, awaiting: 'id', pendingIntent: wanted }, reply };
    }
    if (matches.length > 1) {
      const names = matches.map((m) => m.name[lang] ?? m.name.en);
      const reply = {
        key: 'which_person',
        text: `${heard} ${fill(answers.which_person, { count: matches.length, names: names.join(', ') })}`,
        ask: 'person',
        choices: matches.map((m, i) => ({ id: m.id, label: names[i] })),
      };
      return { state: { ...state, awaiting: 'person', pendingIntent: wanted, candidates: matches }, reply };
    }
    // Picking a name on a shared phone identifies the person; a single match must be confirmed.
    const person = matches[0];
    const name = person.name[lang] ?? person.name.en;
    const reply = {
      key: 'confirm_person',
      text: `${heard} ${fill(answers.confirm_person, { name })}`,
      ask: 'confirm',
      confirm: { id: person.id, name },
    };
    return {
      state: { ...state, awaiting: 'confirm', pendingIntent: wanted, candidates: [person], confirmReply: reply },
      reply,
    };
  }

  if (intent) {
    if (state.person) {
      // Follow-up about the same person ("call me when it comes"); re-read their latest status.
      const fresh = (await ctx.lookup(state.person.mobile)).find((m) => m.id === state.person.id) ?? state.person;
      return finish(fresh, await answerFor(fresh, intent, '', ctx));
    }
    const reply = { key: 'ask_id', text: answers.ask_id, ask: 'id' };
    return { state: { ...state, awaiting: 'id', pendingIntent: intent }, reply };
  }

  const reply = { key: 'didnt_understand', text: answers.didnt_understand, ask: state.awaiting };
  return { state, reply };
}

async function answerFor(person, intent, prefix, ctx) {
  const { lang, answers } = ctx;
  const status = latestPayment(person).status;
  const join = (...parts) => parts.filter(Boolean).join(' ');

  if (intent === 'call_me') {
    if (status === 'credited') {
      return {
        key: 'callback_already',
        person,
        text: join(prefix, renderKey('callback_already', person, lang, answers), renderStatus(person, lang, answers)),
      };
    }
    await ctx.registerCallback(person);
    const key = isRejected(status) ? 'callback_set_after_fix' : 'callback_set';
    return { key, person, callback: true, text: join(prefix, renderKey(key, person, lang, answers)) };
  }

  return { key: status, person, text: join(prefix, renderStatus(person, lang, answers)) };
}
