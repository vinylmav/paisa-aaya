# Paisa Aaya — Masterplan

> "Paisa aaya?" — "Has the money come?"
> A voice helpline that tells people, in their own language, whether their government payment has reached their bank, and if not, why and the one thing to do about it.

---

## 1. Overview and objectives

Millions of people get government money straight into their bank accounts: MGNREGA (rural job scheme) wages, old-age and widow pensions, and PM-KISAN instalments for farmers. Most have no easy way to check whether it arrived.

A LibTech India survey of 1,947 MGNREGA workers found:

- **36%** travelled to the bank just to find out if wages had arrived, which cost bus fare and often a day's wage.
- **About 1 in 4** were told wrong and had to go again.
- **77%** of people whose payment failed **never learned why**.

The answer already exists in government payment records. But it sits on English and Hindi websites with captchas. Paisa Aaya puts that answer behind the one interface these people already use every day: a voice, in their language.

**Objectives**

1. Answer "Has my money come?" by voice in Tamil, Hindi and English: amount, period, bank, date.
2. When a payment is stuck or failed, say **why** in plain words and give **one** concrete next step.
3. "Call me when it comes": a phone call the moment it is credited.
4. Long term, a phone number anyone can call from a basic phone.

**Hackathon scope (India Runs on Voice — Scaler × Wispr Flow):** a mobile-first web demo on clearly labelled **sample data**, packaged as one Docker container that works with no API keys.

## 2. Target audience

| Who | What they need | Constraint to design for |
|---|---|---|
| MGNREGA workers | "Did my wages for those work days come?" | Lose a day's wage per bank trip |
| Old-age and widow pensioners | "Did this month's pension come?" | Often elderly, low vision, low literacy |
| PM-KISAN farmers | "Did the instalment come?" | Rural, seasonal connectivity |
| Family members (secondary) | Checking for a parent on a shared phone | One phone, several beneficiaries |

Common traits: they speak a regional language comfortably, they may not read well even in it, they're used to phone calls, and they use low-end Android phones or basic phones.

## 3. Core features

**Demo (now)**

1. **One big button, natural speech.** Tap and ask in your own words ("பணம் வந்ததா?", "पैसा आया क्या?", "Has my money come?").
2. **Identify by mobile number** (primary) or job card or scheme ID (fallback). The app reads back "number ending 0002" so a mishearing is obvious.
3. **Shared family phone.** If one number covers several people, it asks "Is this for Murugan or Lakshmi?"
4. **Spoken answer plus a picture answer.** A big ₹ amount, a green tick, amber clock or red cross, and a picture of the next step (🪪 Aadhaar + 📘 passbook → 🏦 bank).
5. **Failure explained.** Each rejection reason maps to one plain-language cause and one action.
6. **"Call me when it comes."** It registers a callback, and a watcher keeps checking the payment record. When the payment is credited, the phone rings (a real call from a Sarvam calling agent if configured, otherwise an in-app incoming call screen). The call first asks for the person, then gives the good news.
7. **Call mode, for keypad phones.** The same helpline as a phone call: caller ID identifies the person, and everything is voice and number keys (1/2/3 language, 1/2 "is it you?", 1/2/9 menu). It runs in the browser with no keys, or rings a real phone through a Sarvam agent.
8. **Right-person check.** Before any amount or reason is spoken, Paisa Aaya asks "Am I speaking with Selvi?" and only continues on yes.
9. **Works without a microphone.** Tap buttons for each question, a number keypad, and a Play demo mode. Answers are still spoken.
10. **Hidden demo panel** (tap the logo 5 times). Lists sample people, "mark credited" to fire a callback, and resets data.

**Conversation design: 70% natural, 30% guided**

- *Natural:* any phrasing is matched against intent phrase lists kept in data files (`data/phrases.<lang>.json`), which the team dictated with Wispr Flow.
- *Guided where mistakes are costly:* it reads back IDs, offers tap choices when unsure, and every fact (amount, date, reason) comes **only from data**, never generated.

## 4. Technical stack (high level)

| Layer | Hackathon choice | Why | Later |
|---|---|---|---|
| Frontend | React (Vite), mobile-first web | Fast to build, runs on any phone browser | PWA, then IVR |
| Server | Node 20 + Express, one container | Hackathon rule; tiny API | Same, behind a load balancer |
| Speech-to-text | Sarvam Saaras (optional key) → browser Web Speech API fallback | Sarvam is built for Indian languages and accents; Web Speech keeps it keyless | Sarvam on the phone line |
| Text-to-speech | Sarvam Bulbul (optional key) → browser speechSynthesis fallback | Sarvam sounds natural in Tamil and Hindi; fallback keeps it keyless | Sarvam |
| Understanding | Phrase lists in data files; Sarvam LLM only when no phrase matches (intent only, never facts) | Keyless and predictable, smarter with a key | Same |
| Phone callback | Server watcher + Sarvam Voice Agents instant outbound call (optional), opening with a right-person check | Sarvam already runs calling agents on Indian numbers in Tamil and Hindi; we only supply the facts and the moment to call | Same, plus outbound campaigns for batches |
| Phone line | Call mode in the browser (keyless), Sarvam outbound "ring my phone", and a Sarvam inbound agent + our `/api/agent/*` tools (needs a public URL) | Caller ID identifies the person; the agent reads our answer verbatim after they confirm | Same, on real data |
| Data | JSON sample records, in-memory | No database needed for a demo | Postgres + official data feed |
| Packaging | Single Docker image, `docker compose up --build` | Hackathon rule | Same image |

**Alternatives considered**

- *LLM for intent understanding.* More natural, but it needs a key, adds latency and could invent facts. Phrase matching from data files is keyless, predictable and dictatable. An LLM can be layered in later **only** for understanding intent, never for facts.
- *Native app.* Better offline support, but install friction. Web now, phone line later.
- *Scraping government portals with a browser agent.* Rejected. Captchas exist to stop automated access. Several government portals list scraping as "unauthorised activity" under IT Act s.43, and it's fragile on stage.

## 5. Conceptual data model

```
Beneficiary
  name (per language), mobile, scheme, schemeId (job card / pension ID / PM-KISAN reg.)
  bank (per language), account last 4
  └── Payment (latest first)
        amount, period (from → to), status, creditedOn

Status (modelled on real payment-tracking stages)
  credited | processing (sent to bank) | pending_approval (not yet sent)
  rejected_aadhaar | rejected_account_frozen | rejected_account_closed

Callback request
  beneficiary, language, status (waiting → ringing → done)

Content (data files, per language)
  phrases: intent → spoken phrases     answers: status → spoken template
  ui: labels and captions
```

Many beneficiaries can share one mobile number (a family phone).

## 6. User interface principles

1. **One action.** A single giant mic button, reachable with a thumb.
2. **Voice first, picture second, text last.** Every answer is spoken. The screen shows a big amount, a colour and icon status, and a next-step picture, so it can be understood without reading.
3. **Never a dead end.** No mic → tap buttons. No number heard → keypad. No Tamil voice in the browser → text plus a note.
4. **Replay** is always one tap away ("Hear again").
5. **Honest labelling.** A permanent "SAMPLE DATA" badge.
6. **Big targets, high contrast**, and calm colours: green for came, amber for on the way, red for stuck.

## 7. Security and privacy

*Demo:* no real personal data and no sign-in. All keys stay server-side (`/api/tts` proxy), `.env` is never committed, and real calls only go to a single configured `DEMO_CALL_TO` number, never to sample numbers.

*Real launch (this needs design work):*

- **Who may hear a payment?** Saying a mobile number aloud is not authentication. The demo already asks "Am I speaking with Selvi?" before any details, on the web and on every call. That stops wrong numbers and family mix-ups, but anyone holding the phone can say yes. For launch: on the phone line, **caller ID** (only the registered phone gets details) plus a second factor people can manage without reading, such as a **4-digit PIN** set at the panchayat or their **year of birth**, typed on the keypad only on calls the person makes to the helpline. Calls Paisa Aaya places never ask for a PIN, OTP, password or money, because that is exactly what scam callers ask for. On the web, an **OTP to the registered mobile**. Mask account numbers to their last 4 digits, as the demo already does.
- **DPDP Act 2023.** Collect the minimum, with purpose-limited consent for callbacks, and delete callback requests once fulfilled.
- **No amounts in SMS previews**, and rate-limit lookups to stop enumeration of numbers.
- **Audit log** of lookups for the data-sharing partner.

## 8. Development phases

| Phase | What | Exit criteria |
|---|---|---|
| **0 · Hackathon (24h)** | Web demo, 3 languages, sample data, callback, Docker | Judge flow works from a fresh clone with no keys |
| **1 · Pilot (1–3 months)** | Partner NGO or state helpline; staff look up the official portal and Paisa Aaya handles the voice side; Sarvam ASR/TTS server-side | 500 real queries in one block, measured saved trips |
| **2 · Phone line** | Go live with the Sarvam inbound agent already wired to our tools (see `docs/SARVAM-AGENT.md`): an Indian number, caller-ID identification, outbound campaigns when a whole batch is credited, missed-call-to-callback | Works on a basic phone end to end |
| **3 · Official data** | Data-sharing MoU (MoRD / state / NIC) for payment status feeds | Live status with no manual lookups |
| **4 · Scale** | More states, languages and schemes; WhatsApp voice notes | Multi-state |

## 9. Challenges and solutions

| Challenge | Mitigation |
|---|---|
| **Data access** (captcha portals, no public API) | Demo: modelled data in the real format. Pilot: human-assisted lookup. Live: data-sharing partnership. |
| **Recognising long IDs by voice** | Mobile number first; read back the last 4 digits; keypad fallback; caller ID later. |
| **Tamil speech in browsers** | Chrome desktop often has no Tamil voice, so use Sarvam TTS (keep a key ready for judging). Text is always shown. |
| **Wrong answers cost trips** | Facts only from data; never guess; "processing" answers say "no need to go to the bank". |
| **Shared phones and privacy** | Name disambiguation in the demo; caller ID or OTP in production. |
| **Noisy rural audio and dialects** | Phrase lists dictated by real speakers (Wispr Flow) and expanded from logs; tap fallback. |
| **Live demo risk** | Play demo mode, keypad, in-app call fallback if the real call fails. |

## 10. Scalability

The hackathon build is a single stateless container plus in-memory data, which is deliberately simple. Pay days are spiky (many people ask on the same day a batch is released), so a production version needs:

- **Caching.** Status changes at most a few times a day per payment, so cache aggressively.
- **Queued callbacks.** The demo's watcher checks waiting requests every 2 seconds against in-memory data. In production it reads the official status feed every few minutes (payment status changes a few times a day), with a job queue, retries, and calls spread over time to respect telephony rate limits.
- **Stateless API** behind a load balancer, with Postgres for beneficiaries, callbacks and the audit log.
- **TTS caching.** Most answers share phrasing, so cache synthesized audio per (template, values).

## 11. Future expansion

- A phone number (IVR) and **missed-call** mode: the caller hangs up and gets called back for free.
- More languages (Telugu, Kannada, Marathi, Bengali, Odia; Sarvam already supports them).
- More schemes (scholarships, LPG subsidy/PAHAL, maternity benefit).
- **Proactive alerts** when a batch is credited or rejected for a whole panchayat.
- An aggregate dashboard for NGOs and officials: "300 people in this block have Aadhaar-not-linked failures", so the bank can run a camp.
- WhatsApp voice-note channel.
