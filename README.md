# Paisa Aaya · पैसा आया · பைசா ஆயா

**"Has my money come?"** A voice helpline for people who get government money straight into their bank accounts: MGNREGA wages, old-age and widow pensions, and PM-KISAN instalments.

Tap one big button and ask in **Tamil, Hindi or English**. Then say your mobile or job card number. Paisa Aaya checks it's speaking to the right person ("Am I speaking with Selvi?"), then answers **out loud** in your language: how much came, for which dates, into which bank, and on what date. If the payment is stuck or failed, it says **why** and the **one thing to do** ("Take your Aadhaar card and passbook to your bank"). Say **"Call me when it comes"** and Paisa Aaya keeps checking, then calls you when it's credited.

One screen, one conversation: the words are captioned as they are spoken, the answer sits under them as a card, **earlier payments** are one tap away, and a **shareable summary** can be copied or sent to whoever can help at the bank. Tap the mic while it is talking to **interrupt** it, exactly like a person. The app also keeps a copy of the whole helpline in the browser, so it **still answers when the network dies**.

Most people it's for have keypad phones, so there's also a **call mode**: the same helpline as a phone call, using only your voice and number keys.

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
3. Say the number (or type it on the keypad), then say **yes** (or tap **Yes, it's me**) when it asks who you are.
4. For the callback, ask about Kavitha or Lakshmi and say **"Call me when it comes"**. Then open the demo panel and tap **Mark credited**. Within a couple of seconds Paisa Aaya notices and the phone rings on screen. Tap **Answer** and confirm it's you.

### Call mode (keypad phones)

Tap the **phone icon** in the top bar. Call mode is the helpline as a basic-phone caller hears it:

1. The "Calling from" number stands in for caller ID (a sample number is filled in).
2. Tap the green button. Press **1** Tamil, **2** Hindi, **3** English.
3. "Am I speaking with Selvi?" Press **1** yes, **2** no.
4. You hear the answer, then: **1** hear again, **2** call me when it comes, **9** end.

Unregistered numbers are asked to type a mobile or job card number and press **#**. With a Sarvam calling agent set up, **Ring a real phone** makes the same call to your actual phone. On a shared phone, you pick who it's for first, so the call only ever carries one person's details.

### Demo panel

Tap the **⋯ button** in the top bar (or tap the ₹ Paisa Aaya logo 5 times). It lists every sample person and their number and lets you **Mark credited** (Paisa Aaya then calls anyone waiting), **Play demo**, and **Reset sample data**, and shows which voice and which phone setup is actually live, plus the build version.

### No microphone?

The mic needs Chrome/Edge on `localhost` or HTTPS. If speech recognition is unavailable or the mic is blocked, the number pad opens by itself and everything still works: tap a question, type the number, and the answer is spoken as well as shown.

### No network

Every read the app makes (`/api/config`, content, lookup, the sample people) has a copy bundled into the build. Cut the network after the page has loaded and the helpline keeps answering from the same data, with a small "no internet" mark next to the mic. This is the point: the people who need this are the ones with the worst connection.

### Optional keys (`.env`)

Copy `.env.example` to `.env` and fill in any of these, then `docker compose up --build` again:

- `SARVAM_API_KEY`: uses [Sarvam](https://www.sarvam.ai) for natural Tamil/Hindi speech (Bulbul TTS), speech recognition (Saaras STT) and understanding unusual phrasing (sarvam-105b, intent only; it never supplies facts). All calls go through the server, so the key never reaches the browser. Without it the app uses the browser's voice. Desktop Chrome often has **no Tamil voice**, so set this key for a Tamil demo — or record the demo lines once, below.
- **Real phone calls from a Sarvam calling agent**: set the `SARVAM_AGENT_*` values and `DEMO_CALL_TO`. "Call me when it comes" and call mode's **Ring a real phone** then ring `DEMO_CALL_TO` (and only that number). The agent first asks for the person and only reads the details after they confirm. Step-by-step setup, plus how to turn this into a phone number anyone can call, is in [docs/SARVAM-AGENT.md](docs/SARVAM-AGENT.md). Without it, the in-app screens are used.

### Recorded demo audio (optional, recommended)

`npm run build:audio` speaks the demo lines once through Sarvam and saves them in `public/demo/`, with a manifest of the exact text of each recording. The app plays a recording only when the manifest text matches the sentence it is about to say, so a stale file can never say the wrong amount. With the recordings in place, **Play demo** has a voice even with no API key, no browser voice and no network — which is what you want on a projector.

```bash
SARVAM_API_KEY=… npm run build:audio          # writes public/demo/<lang>/*.mp3 + manifest.json
SARVAM_API_KEY=… npm run build:audio -- --dry-run   # just prints the lines
```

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
 call mode (keypad phone) ──────┤   (shared/)    /api/callbacks      "call me when it comes" + watcher (every 2s)
 answer card + speech ◄─────────┘               /api/tts, /api/stt, /api/understand → Sarvam (optional)
                                                 /api/call/start     ring a real phone → Sarvam agent (optional)
                                                 /api/summary/:id    the text you can show at the bank
                                                 /api/demo/*         mark credited, reset
                                                 /api/agent/*        tools for a Sarvam phone-line agent
                                               rate-limited per caller; gzip on every response
```

- **Natural first, guided where it matters.** Any phrasing is matched against the phrase lists. The app reads back the last 4 digits it heard, asks "who?" on a shared phone, confirms it's the right person before any details, and every amount, date and reason comes from the record, never from an AI.
- **"Call me when it comes" really watches.** A watcher on the server checks every waiting request against the payment records every 2 seconds, and calls when one turns credited. Here the records are the sample data and **Mark credited** changes them; in production the watcher would read the official payment-status feed.
- `shared/` holds the conversation and keypad-call logic and runs in both the browser and the tests.
- **Costs are capped.** `/api/tts`, `/api/stt`, `/api/understand` and `/api/call/start` each have their own per-caller limit, because every one of them spends a Sarvam credit or rings a real phone. Over the limit returns `429` with `retry-after`.
- **The demo survives a restart.** Waiting callbacks and credited payments are written to `data/.state.json`, so a redeploy in the middle of a demo does not lose the "call me when it comes" story.
- **A build stamp** (`v0.2.0`) sits at the bottom of the screen, so a stale deploy is obvious in one glance instead of twenty minutes into a demo.

## Develop

```bash
npm install
npm run dev:api     # API on :3000
npm run dev         # UI on :5173 (proxies /api)
npm test            # unit tests (28)
npm run build && npm start              # production build on :3000
npm run check:e2e   # end-to-end judge flow in Chrome against :3000
npm run build:audio # record the demo lines with a Sarvam key
```

Requires Node 20.19+.
