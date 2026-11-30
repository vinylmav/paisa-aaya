// Optional real phone call for "Call me when it comes" (Twilio). Calls only DEMO_CALL_TO.

const VOICES = {
  ta: { language: 'ta-IN', voice: 'Google.ta-IN-Standard-C' },
  hi: { language: 'hi-IN', voice: 'Google.hi-IN-Standard-A' },
  en: { language: 'en-IN', voice: 'Google.en-IN-Standard-A' },
};

const env = () => ({
  sid: process.env.TWILIO_ACCOUNT_SID?.trim(),
  token: process.env.TWILIO_AUTH_TOKEN?.trim(),
  from: process.env.TWILIO_FROM_NUMBER?.trim(),
  to: process.env.DEMO_CALL_TO?.trim(),
});

export const twilioEnabled = () => Object.values(env()).every(Boolean);

export const maskedCallTo = () => {
  const { to } = env();
  return to ? `${to.slice(0, 3)}••••${to.slice(-4)}` : null;
};

const xml = (s) => String(s).replace(/[<>&'"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' })[c]);

export async function placeCall(text, lang) {
  const { sid, token, from, to } = env();
  const { language, voice } = VOICES[lang] ?? VOICES.en;
  const say = `<Say language="${language}" voice="${voice}">${xml(text)}</Say>`;
  // Said twice: people often miss the start of a call.
  const twiml = `<Response><Pause length="1"/>${say}<Pause length="1"/>${say}</Response>`;
  const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Calls.json`, {
    method: 'POST',
    headers: {
      authorization: `Basic ${Buffer.from(`${sid}:${token}`).toString('base64')}`,
      'content-type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams({ To: to, From: from, Twiml: twiml }),
    signal: AbortSignal.timeout(10000),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`Twilio ${res.status}: ${json.message ?? 'call failed'}`);
  return { sid: json.sid, to: maskedCallTo() };
}
