// Keypad-phone call flow: what a caller on a basic phone hears and presses.
// The browser's call mode runs it; the facts come from the same records and answer files as the app.

import { LANGS, fill, isRejected, latestPayment, renderKey, renderStatus } from './render.js';

const KEY_LANG = { 1: 'ta', 2: 'hi', 3: 'en' };

/**
 * ctx: { answers: { ta, hi, en }, lookup(digits), registerCallback(person, lang) }
 * Every step returns { state, say: [{ text, lang }], end? }.
 */
export function ivrStart(callerId, ctx) {
  return {
    state: { step: 'lang', callerId, digits: '' },
    say: LANGS.map((l) => ({ text: ctx.answers[l].ivr_lang, lang: l })),
  };
}

export async function ivrKey(state, key, ctx) {
  const { lang } = state;
  const a = ctx.answers[lang];
  const sayOne = (text) => [{ text, lang }];

  switch (state.step) {
    case 'lang': {
      const l = KEY_LANG[key];
      if (!l) return { state, say: [] };
      return identify({ ...state, lang: l }, await ctx.lookup(state.callerId), ctx, false);
    }
    case 'enter_id': {
      if (/^\d$/.test(key)) return { state: { ...state, digits: state.digits + key }, say: [] };
      if (key === '*') return { state: { ...state, digits: '' }, say: sayOne(a.ivr_enter_id) };
      if (key !== '#') return { state, say: [] };
      const matches = state.digits.length >= 6 ? await ctx.lookup(state.digits) : [];
      return identify({ ...state, digits: '' }, matches, ctx, true);
    }
    case 'which': {
      const person = state.people[Number(key) - 1];
      return person ? details(state, person, ctx) : { state, say: sayOne(state.prompt) };
    }
    case 'confirm': {
      if (key === '1') return details(state, state.people[0], ctx);
      if (key === '2') return end(state, fill(a.ivr_not_you, { name: nameOf(state.people[0], lang) }));
      return { state, say: sayOne(state.prompt) };
    }
    case 'menu': {
      if (key === '1') return details(state, state.person, ctx);
      if (key === '9') return end(state, a.ivr_bye);
      if (key !== '2') return { state, say: sayOne(a.ivr_menu) };
      const person = state.person;
      if (latestPayment(person).status === 'credited') {
        return { state, say: [{ text: renderKey('callback_already', person, lang, a), lang }, { text: a.ivr_menu, lang }] };
      }
      await ctx.registerCallback(person, lang);
      const done = isRejected(latestPayment(person).status) ? 'callback_set_after_fix' : 'callback_set';
      return end(state, `${renderKey(done, person, lang, a)} ${a.ivr_bye}`);
    }
    default:
      return { state, say: [] };
  }
}

const nameOf = (person, lang) => person.name[lang] ?? person.name.en;

function end(state, text) {
  return { state: { ...state, step: 'ended' }, say: [{ text, lang: state.lang }], end: true };
}

function identify(state, matches, ctx, typed) {
  const { lang } = state;
  const a = ctx.answers[lang];
  if (!matches.length) {
    const text = typed ? `${a.not_found} ${a.ivr_enter_id}` : a.ivr_enter_id;
    return { state: { ...state, step: 'enter_id', prompt: a.ivr_enter_id }, say: [{ text, lang }] };
  }
  if (matches.length > 1) {
    const options = matches.map((p, i) => fill(a.ivr_option, { name: nameOf(p, lang), n: i + 1 })).join(' ');
    const prompt = fill(a.ivr_which, { count: matches.length, options });
    return { state: { ...state, step: 'which', people: matches, prompt }, say: [{ text: prompt, lang }] };
  }
  const prompt = fill(a.ivr_confirm, { name: nameOf(matches[0], lang) });
  return { state: { ...state, step: 'confirm', people: matches, prompt }, say: [{ text: prompt, lang }] };
}

function details(state, person, ctx) {
  const { lang } = state;
  const a = ctx.answers[lang];
  return {
    state: { ...state, step: 'menu', person },
    say: [{ text: renderStatus(person, lang, a), lang }, { text: a.ivr_menu, lang }],
  };
}
