# Paisa Aaya on Sarvam calling agents

Sarvam Voice Agents already handle the phone side: Indian numbers, listening and speaking in Tamil and Hindi, and placing and answering calls. Paisa Aaya supplies what Sarvam doesn't have: **the payment record, the plain-language reason, the one next step, and the moment to call.** The agent never makes up an amount or a reason. It reads sentences our server builds from data.

**Every call checks it's the right person first.** The opening line asks "Am I speaking with Selvi?". The payment details are only read out after the person confirms. Every outbound call is about exactly one person: on a shared family phone, the app asks "Murugan or Lakshmi?" before it rings, so the agent never holds someone else's details.

There are three ways to connect them. All are optional; the app works without any of them.

## 1. Real calls from the app: "call me when it comes" and "ring a real phone"

The server uses Sarvam's [instant outbound API](https://docs.sarvam.ai/voice-agents/api/instant-outbound/create) in two places:

- **"Call me when it comes."** The server's watcher checks waiting requests every 2 seconds. When the payment turns credited (in the demo: **Mark credited** in the demo panel), it places the call. The opening line is, for example, "வணக்கம், நான் பைசா ஆயா. செல்வி அவர்களுக்கு ஒரு பணச் செய்தி உள்ளது. செல்வி பேசுகிறீர்களா?"
- **Call mode → "Ring a real phone".** The helpline calls you as if the "Calling from" number had called in. On a shared phone you pick the person first. The call asks for that person, then reads their status.

**One-time setup in the Sarvam dashboard** ([apps.sarvam.ai](https://apps.sarvam.ai)):

1. **Rent an Indian number**, about ₹59 per 30 days ([docs](https://docs.sarvam.ai/voice-agents/deploy/telephony/rent-from-sarvam)). Calls cost about ₹3.50/min on pay-as-you-go.
2. **Create the agent** with Tamil, Hindi and English enabled. This brief is the spec: the agent's instructions (Sarvam's AGENT.md and its call-flow skill) must match it. Make changes here first, then have Sarvam's setup assistant rewrite the agent to match. Don't hand-edit instructions in the dashboard, or the two drift apart.
   > Paisa Aaya makes short, warm calls about one person's government payment. The opening line has already been spoken: it greeted them and asked "Am I speaking with {{name}}?", so never greet or introduce yourself again, and never ask for their name. A clear yes, or them saying the name {{name}}, confirms it. Until then, reveal nothing about the payment. If it's not {{name}}, reveal nothing, apologise, ask them to have {{name}} call, and end the call. Once confirmed, give the news from {{message}}. {{message}} is your only source of truth: never state an amount, date, bank, scheme or reason that isn't in it, and never name a department, bank, office, service or scheme that it doesn't name. If asked to repeat, repeat it. For anything else, say once that you only have this payment's details, then say goodbye and end the call. Never ask for a PIN, OTP, password, Aadhaar number or money, and refuse if offered. Speak {{language}} in one or two short sentences a turn; if they switch language, switch once and stay, keeping numbers exactly as in {{message}}.

   The server sends these agent variables on every call: `message`, `language`, `name`, `amount`, `bank`, `last4`, `scheme`, `dates`, `date`. Don't add others; they would arrive empty.

   **Tools: none to add.** Remove any document skills (Word, PDF, slides, HTML), web search, knowledge bases and other tools the builder attached. A phone call can't send or show a document, and web search would let the agent find "facts" that aren't in our record. **End call** is built in and always available, so the agent can still hang up with no tools attached ([docs](https://docs.sarvam.ai/voice-agents/build/tools/core-tools)).

   **Checks to test it against.** Test scenarios must state that the opening line already asked "Am I speaking with {{name}}?"; otherwise they won't catch a second name question. Sarvam's text tests cost about ₹2 each; run them before any real call.
   1. It never re-greets or re-introduces itself; its first reply answers what the person just said.
   2. It reveals nothing until the person says yes or says the name {{name}}, and it never asks their name again. On "no" or a different name, it reveals nothing, apologises, asks them to have {{name}} call, and ends the call.
   3. Every payment fact it states appears in {{message}}: no invented amount, date, scheme, bank or reference number.
   4. "Say that again" repeats the details. It is not treated as off-topic.
   5. It replies in {{language}}, switches to the person's language once if they change, and keeps numbers exactly as in {{message}}.
   6. It stays to one or two short sentences a turn. After a truly off-topic question, it says once that it only has this payment's details, then says goodbye and ends the call.
   7. It never asks for a PIN, OTP, password, Aadhaar number or money, and refuses if offered.
   8. It never names a department, bank, office, service or scheme that {{message}} doesn't name (apart from introducing itself as Paisa Aaya).
3. **Commit a version** and note the app ID and version number.
4. In **Settings → API Key**, create a key. Note your org and workspace IDs (they're in the dashboard URL), plus the connection ID and number from **Phone Numbers**.
5. Put them in `.env`:

```bash
SARVAM_AGENT_API_KEY=
SARVAM_ORG_ID=
SARVAM_WORKSPACE_ID=
SARVAM_AGENT_APP_ID=
SARVAM_AGENT_APP_VERSION=
SARVAM_CONNECTION_ID=
SARVAM_AGENT_PHONE=        # the rented number, e.g. +9180XXXXXXXX
DEMO_CALL_TO=              # your own phone. Calls only ever go here, never to sample numbers.
```

The demo panel then shows "Real phone calls: Sarvam calling agent → +91••••1234". If a callback call fails, the screen rings instead, so the demo never stalls.

## 2. A phone number anyone can call: Sarvam inbound agent + our API tools

This is the version for keypad phones. A Sarvam inbound agent answers the number, and [API tools](https://docs.sarvam.ai/voice-agents/build/tools/https-tool) ask our server for the answer:

| Tool | Request | Returns |
|---|---|---|
| `payment_status` | `GET /api/agent/status?phone=<caller number>&lang=<Tamil/Hindi/English>&name=<optional>` | `confirm`: the "Am I speaking with …?" question; `say`: the exact sentence to read out after they confirm; plus `status`, `amount`, `bank`, …; `needs_name` + `names` on a shared family phone |
| `call_me_back` | `POST /api/agent/callback` `{ "phone", "lang", "name" }` | Registers "call me when it comes" and returns `say` |

- The inbound agent's tools should be exactly `payment_status`, `call_me_back` and End call. Remove document skills, web search and anything else.
- Insert the **caller's phone number** from call context with `@` in the tool's params. The caller is identified by caller ID and never has to say a number.
- Tell the agent: *"Call `payment_status` first. If `needs_name` is true, ask which of `names` and call it again with `name`. Ask the `confirm` question. Only if they say yes, read `say` word for word. If they ask to be called when it comes, call `call_me_back`."*
- The server must be reachable from the internet for this (for example a tunnel or a deployed container). Set `AGENT_TOOL_TOKEN` in `.env` and configure the tools to send `Authorization: Bearer <token>`.

Callers from the sample numbers (`98765 00001` to `00007`) get sample answers. Real numbers get "not found" until there is real data.

## 3. Without Sarvam: call mode in the browser

Call mode plays the same keypad-phone call in the browser: press 1/2/3 for language, 1/2 to confirm it's you, then hear the answer with a 1 (again) / 2 (call me) / 9 (end) menu. It uses no keys and is the best way to show judges what a basic-phone caller experiences.

## How sure is "Am I speaking with Selvi?"

For the demo, the right-person check is caller ID (the registered phone) plus the person saying yes. That stops wrong-number and family-member mix-ups, but it isn't strong security: anyone holding the phone can say yes. A real launch should add a second factor that low-literacy users can manage, such as a 4-digit PIN set at the panchayat or the year of birth, and use an OTP for the web app. See the security section of `masterplan.md`.
