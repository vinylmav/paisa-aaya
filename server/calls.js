// Real phone calls go through a Sarvam calling agent, and only ever to DEMO_CALL_TO.
// Every call opens by checking it is the right person; details follow only after they confirm.

import { fill, paymentVars, renderKey, renderStatus } from '../shared/render.js';
import { placeAgentCall, sarvamAgentEnabled } from './sarvamAgent.js';

export const callProvider = () => (sarvamAgentEnabled() ? 'sarvam' : null);

export const maskedCallTo = () => {
  const to = process.env.DEMO_CALL_TO?.trim();
  return to ? `${to.slice(0, 3)}••••${to.slice(-4)}` : null;
};

const nameOf = (p, lang) => p.name[lang] ?? p.name.en;

// The money arrived for someone who asked to be called.
export function callbackCall(person, lang, answers) {
  const vars = paymentVars(person, lang, answers);
  return {
    lang,
    opening: fill(answers.callback_intro, vars),
    vars: { ...vars, message: renderKey('callback_call', person, lang, answers) },
  };
}

// Call mode: the helpline rings the phone that asked, as if that person had called in.
export function helplineCall(matches, lang, answers) {
  if (matches.length === 1) {
    const person = matches[0];
    const vars = paymentVars(person, lang, answers);
    return {
      lang,
      opening: `${answers.call_hello} ${fill(answers.confirm_person, vars)}`,
      vars: { ...vars, message: renderStatus(person, lang, answers) },
    };
  }
  const names = matches.map((m) => nameOf(m, lang));
  const people = matches.map((m, i) => `${names[i]}: ${renderStatus(m, lang, answers)}`).join('\n');
  return {
    lang,
    opening: `${answers.call_hello} ${fill(answers.which_person, { count: matches.length, names: names.join(', ') })}`,
    vars: { name: names.join(' / '), message: people, people },
  };
}

export async function placeCall(call) {
  return { via: 'sarvam', to: maskedCallTo(), ...(await placeAgentCall(call)) };
}
