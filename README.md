# Paisa Aaya · पैसा आया · பைசா ஆயா

**"Has my money come?"** A voice helpline for people who get government money straight into their bank accounts: MGNREGA wages, old-age and widow pensions, and PM-KISAN instalments.

Tap one big button and ask in **Tamil, Hindi or English**. Then say your mobile or job card number. Paisa Aaya answers **out loud** in your language: how much came, for which dates, into which bank, and on what date. If the payment is stuck or failed, it says **why** and the **one thing to do** ("Take your Aadhaar card and passbook to your bank"). Say **"Call me when it comes"** and you get a call when it's credited.

> ⚠️ **All data is sample data.** Every person, number and payment is fictional. Statuses follow the stages real payment tracking uses, but nothing comes from a government system.

**Why:** a LibTech India survey of 1,947 MGNREGA workers found that 36% travelled to the bank just to check if wages had arrived, about a quarter were told wrong, and 77% of people whose payment failed never learned why. The information exists; it's just behind English/Hindi websites with captchas. A voice in your own language is the interface people already use.

The full plan is in [masterplan.md](masterplan.md).

## Run it

```bash
docker compose up --build
```

Open **http://localhost:3000** in **Chrome** (or Edge). No `.env` and no API keys are needed.

### Try this

| Say or type this number | Who (sample) | What you'll hear |
|---|---|---|
| `98765 00002` | Selvi, MGNREGA | **Failed**: Aadhaar not linked → take Aadhaar + passbook to bank |
| `98765 00005` | Sunita Devi, old-age pension | **Failed**: account frozen → KYC at bank |
| `98765 00006` | Anthony Raj, MGNREGA | **Failed**: account closed → new passbook to panchayat |
| `98765 00001` | Murugan + Lakshmi (shared family phone) | Asks **who**, then credited / on the way |
| `98765 00003` | Kavitha, MGNREGA | **On the way**, so say "Call me when it comes" |
| `98765 00004` | Ramesh Yadav, PM-KISAN | **Credited** ₹2,000 |
| `98765 00007` | Pooja Kumari, MGNREGA | **Not sent yet**: don't go to the bank |

1. Pick தமிழ் / हिंदी / English.
2. Tap the mic and ask, for example "என் பணம் வந்ததா?", "मेरा पैसा आया क्या?" or "Has my money come?"
3. Say the number (or type it on the keypad).
4. For the callback, ask about Kavitha or Lakshmi and say **"Call me when it comes"**. Then open the demo panel and tap **Mark credited**. The phone rings on screen; tap **Answer**.

### Demo panel

**Tap the ₹ Paisa Aaya logo 5 times.** It lists every sample person and their number and lets you **Mark credited** (fires any waiting callback), **Play demo**, and **Reset sample data**.

### No microphone?

The mic needs Chrome/Edge on `localhost` or HTTPS. If speech recognition is unavailable or the mic is blocked, everything still works: tap the question buttons, type the number on the keypad, or press **▶ Play demo**. Answers are still spoken.

### Optional keys (`.env`)

Copy `.env.example` to `.env` and fill in any of these, then `docker compose up --build` again:

- `SARVAM_API_KEY`: uses [Sarvam](https://www.sarvam.ai) for natural Tamil/Hindi speech (Bulbul TTS), speech recognition (Saaras STT) and understanding unusual phrasing (sarvam-105b, intent only; it never supplies facts). All calls go through the server, so the key never reaches the browser. Without it the app uses the browser's voice and shows "Sarvam key not set, using browser voice". Desktop Chrome often has **no Tamil voice**, so set this key for a Tamil demo.
- **Real phone call from a Sarvam calling agent**: set the `SARVAM_AGENT_*` values and `DEMO_CALL_TO`. "Call me when it comes" then rings `DEMO_CALL_TO` (and only that number), and the agent opens with our data-built sentence in the chosen language. Step-by-step setup, plus how to turn this into a basic-phone helpline with a Sarvam inbound agent, is in [docs/SARVAM-AGENT.md](docs/SARVAM-AGENT.md). Twilio (`TWILIO_*`) works as a fallback caller. With neither, the in-app incoming-call screen is used.

## Built by voice with Wispr Flow

Paisa Aaya was built by voice, for voice. Using [Wispr Flow](https://wisprflow.ai) we dictated:

- **every prompt to the coding agent**, from the first idea to packaging;
- **all Tamil and Hindi (and English) phrases and answers**: [`data/phrases.*.json`](data), [`data/answers.*.json`](data) and [`data/ui.*.json`](data). These are plain data files, so anyone can re-dictate them without touching code;
- **this README and the commit messages.**

The full log of dictated prompts, verbatim and timestamped, is in [docs/BUILT-WITH-WISPR.md](docs/BUILT-WITH-WISPR.md).

## How it works

```
Browser (React)                                Server (Express, :3000)
 mic ─ Web Speech / Sarvam STT ─┐               /api/content/:lang  phrases, answers, UI text (data/*.json)
 tap buttons, keypad ───────────┼─► conversation /api/lookup         sample beneficiaries (in memory)
                                │   (shared/)    /api/callbacks      "call me when it comes"
 answer card + speech ◄─────────┘               /api/tts, /api/stt, /api/understand → Sarvam (optional)
                                                 /api/demo/*         mark credited → Sarvam agent call (optional)
                                                 /api/agent/*        tools for a Sarvam phone-line agent
```

- **Natural first, guided where it matters.** Any phrasing is matched against the phrase lists. The app reads back the last 4 digits it heard, asks "who?" on a shared phone, and every amount, date and reason comes from the record, never from an AI.
- `shared/` holds the conversation logic and runs in both the browser and the tests.

## Develop

```bash
npm install
npm run dev:api     # API on :3000
npm run dev         # UI on :5173 (proxies /api)
npm test            # unit tests
npm run build && npm start              # production build on :3000
node scripts/judge-check.mjs            # end-to-end judge flow in Chrome against :3000
```

Requires Node 20.19+.
