// Real phone calls go through a Sarvam calling agent, and only ever to DEMO_CALL_TO.
// Every call opens by checking it is the right person; details follow only after they confirm.

import { fill, paymentVars, renderStatus } from '../shared/render.js';
import { placeAgentCall, sarvamAgentEnabled } from './sarvamAgent.js';

export const callProvider = () => (sarvamAgentEnabled() ? 'sarvam' : null);

export const maskedCallTo = () => {
  const to = process.env.DEMO_CALL_TO?.trim();
  return to ? `${to.slice(0, 3)}••••${to.slice(-4)}` : null;
};

// The money arrived for someone who asked to be called. The opening already greets, so the
// details (`message`) carry no greeting of their own.
export function callbackCall(person, lang, answers) {
  const vars = paymentVars(person, lang, answers);
  return {
    lang,
    opening: fill(answers.callback_intro, vars),
    vars: { ...vars, message: renderStatus(person, lang, answers) },
  };
}

// Call mode: the helpline rings the phone that asked, as if that person had called in.
// Always one person: on a shared phone the app asks who first, so the agent never holds
// someone else's details.
export function helplineCall(person, lang, answers) {
  const vars = paymentVars(person, lang, answers);
  return {
    lang,
    opening: `${answers.call_hello} ${fill(answers.confirm_person, vars)}`,
    vars: { ...vars, message: renderStatus(person, lang, answers) },
  };
}

export async function placeCall(call) {
  return { via: 'sarvam', to: maskedCallTo(), ...(await placeAgentCall(call)) };
}
