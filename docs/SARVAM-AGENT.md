# Paisa Aaya on Sarvam calling agents

Sarvam Voice Agents already handle the phone side: Indian numbers, listening and speaking in Tamil and Hindi, and placing and answering calls. Paisa Aaya supplies what Sarvam doesn't have: **the payment record, the plain-language reason, the one next step, and the moment to call.** The agent never makes up an amount or a reason. It reads the sentence our server builds from data.

There are two ways to connect them. Both are optional; the app works without either.

## 1. "Call me when it comes" → a real Sarvam call

When a payment flips to credited (in the demo: **Mark credited** in the demo panel), the server calls Sarvam's [instant outbound API](https://docs.sarvam.ai/voice-agents/api/instant-outbound/create). The agent's **first line is our sentence**, for example "வணக்கம் செல்வி, நான் பைசா ஆயா. நல்ல செய்தி! …", spoken in the caller's language.

**One-time setup in the Sarvam dashboard** ([apps.sarvam.ai](https://apps.sarvam.ai)):

1. **Rent an Indian number**, about ₹59 per 30 days ([docs](https://docs.sarvam.ai/voice-agents/deploy/telephony/rent-from-sarvam)). Calls cost about ₹3.50/min on pay-as-you-go.
2. **Create an agent**, with Tamil, Hindi and English enabled. A short prompt is enough:
   > You are Paisa Aaya, calling to tell someone their government payment has arrived. Your first message has already been said. Answer questions only using these facts: {{message}}. If asked anything else, say you only have this payment's details. Speak in {{language}}. Be brief and warm, then say goodbye and end the call.

   Add agent variables `message`, `language`, `name`, `amount`, `bank`, `last4`, `scheme`, `dates`, `date`. The server fills them for every call.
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

The demo panel then shows "Real callback call: Sarvam calling agent → +91••••1234". If the call fails, the screen rings instead, so the demo never stalls.

## 2. The basic-phone helpline → Sarvam inbound agent + our API tool

This is the "anyone can call from a basic phone" version. A Sarvam inbound agent answers the number, and an [API tool](https://docs.sarvam.ai/voice-agents/build/tools/https-tool) asks our server for the answer:

| Tool | Request | Returns |
|---|---|---|
| `payment_status` | `GET /api/agent/status?phone=<caller number>&lang=<Tamil/Hindi/English>&name=<optional>` | `say`: the exact sentence to read out, plus `status`, `amount`, `bank`, …; `needs_name` + `names` on a shared family phone |
| `call_me_back` | `POST /api/agent/callback` `{ "phone", "lang", "name" }` | Registers "call me when it comes" and returns `say` |

- Insert the **caller's phone number** from call context with `@` in the tool's params. The caller is identified by caller ID and never has to say a number.
- Tell the agent: *"Call `payment_status` first. Read its `say` field word for word. If `needs_name` is true, ask which of `names`, then call it again with `name`. If they ask to be called when it comes, call `call_me_back`."*
- The server must be reachable from the internet for this (for example a tunnel or a deployed container). Set `AGENT_TOOL_TOKEN` in `.env` and configure the tool to send `Authorization: Bearer <token>`.

Callers from the sample numbers (`98765 00001` to `00007`) get sample answers. Real numbers get "not found" until there is real data.
