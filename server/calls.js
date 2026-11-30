// Picks how to place a real callback: Sarvam calling agent first, Twilio second, else none
// (the browser shows its in-app incoming-call screen). Calls only ever go to DEMO_CALL_TO.

import { placeAgentCall, sarvamAgentEnabled } from './sarvamAgent.js';
import { placeCall, twilioEnabled } from './twilio.js';

export function callProvider() {
  if (sarvamAgentEnabled()) return 'sarvam';
  if (twilioEnabled()) return 'twilio';
  return null;
}

export const maskedCallTo = () => {
  const to = process.env.DEMO_CALL_TO?.trim();
  return to ? `${to.slice(0, 3)}••••${to.slice(-4)}` : null;
};

export async function placeCallback({ text, lang, vars }) {
  const provider = callProvider();
  if (provider === 'sarvam') return { via: 'sarvam', to: maskedCallTo(), ...(await placeAgentCall({ text, lang, vars })) };
  if (provider === 'twilio') {
    const { sid } = await placeCall(text, lang);
    return { via: 'twilio', to: maskedCallTo(), id: sid };
  }
  return null;
}
