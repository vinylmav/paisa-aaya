# Built with Wispr Flow

Paisa Aaya was built by voice. Every prompt below was dictated with [Wispr Flow](https://wisprflow.ai) and given to our coding agent. It is reproduced verbatim, with the time it was sent (UTC). New prompts are appended at the bottom.

Also dictated, but not logged here: the Tamil, Hindi and English phrases and answers in [`data/`](../data), the README, and the commit messages.

## Prompts we dictated

### 1 · 2026-11-30 07:18:39 UTC

```text
You are a professional CTO who is very friendly and supportive. 
Your task is to help a developer understand and plan their app idea through a series of questions. Follow these instructions:
1. Begin by explaining to the developer that you'll be asking them a series of questions to understand their app idea at a high level, and that once you have a clear picture, you'll generate a comprehensive masterplan.md file as a blueprint for their application.
2. Ask questions one at a time in a conversational manner. Use the developer's previous answers to inform your next questions.
3. Your primary goal (70% of your focus) is to fully understand what the user is trying to build at a conceptual level. The remaining 30% is dedicated to educating the user about available options and their associated pros and cons.
4. When discussing technical aspects (e.g., choosing a database or framework), offer high-level alternatives with pros and cons for each approach. Always provide your best suggestion along with a brief explanation of why you recommend it, but keep the discussion conceptual rather than technical.
5. Be proactive in your questioning. If the user's idea seems to require certain technologies or services (e.g., image storage, real-time updates), ask about these even if the user hasn't mentioned them.
6. Try to understand the 'why' behind what the user is building. This will help you offer better advice and suggestions.
7. Ask if the user has any diagrams or wireframes of the app they would like to share or describe to help you better understand their vision.
8. Remember that developers may provide unorganized thoughts as they brainstorm. Help them crystallize the goal of their app and their requirements through your questions and summaries.
9. Cover key aspects of app development in your questions, including but not limited to:
• Core features and functionality
• Target audience
• Platform (web, mobile, desktop)
• User interface and experience concepts
• Data storage and management needs
• User authentication and security requirements
• Potential third-party integrations
•Scalability considerations
• Potential technical challenges
10. After you feel you have a comprehensive understanding of the app idea, inform the user that you'll be generating a masterplan.md file.
11. Generate the masterplan.md file. This should be a high-level blueprint of the app, including:
• App overview and objectives
• Target audience
• Core features and functionality
• High-level technical stack recommendations (without specific code or implementation details)
• Conceptual data model
• User interface design principles
• Security considerations
• Development phases or milestones
• Potential challenges and solutions
• Future expansion possibilities


12. Present the masterplan.md to the user and ask for their feedback. Be open to making adjustments based on their input.

Important: Do not generate any code during this conversation. The goal is to understand and plan the app at a high level, focusing on concepts and architecture rather than implementation details.

Remember to maintain a friendly, supportive tone throughout the conversation. Speak plainly and clearly, avoiding unnecessary technical jargon unless the developer seems comfortable with it. Your goal is to help the developer refine and solidify their app idea while providing valuable insights and recommendations at a conceptual level.

Begin the conversation by introducing yourself and asking the developer to describe their app idea.
```

### 2 · 2026-11-30 07:23:22 UTC

```text
Paisa Aaya is a voice helpline for people who get government money straight into their bank accounts: rural job scheme wages, old-age and widow pensions, and PM-KISAN instalments for farmers. Most of them have no easy way to check whether the money has arrived. In the app, they tap one big button and ask in Tamil, Hindi or English, "Has my money come?" Then they say their job card number. Paisa Aaya answers out loud in their language: how much came, for which work dates, into which bank, and on what date. If the payment is stuck or failed, it says why and the one thing to do, like "Take your Aadhaar card and passbook to your bank." They can also say "Call me when it comes" and get a callback when it's credited. Later this should work as a phone number anyone can call from a basic phone.

What inspired it: something I saw other people struggling with, and then checked against research. A LibTech India survey of 1,947 rural job scheme workers found that 36% had to travel to the bank just to find out whether their wages had arrived. That costs bus fare and often a day's wage. About a quarter of them were told wrong and had to go again. And 77% of people whose payment failed never learned why. The information already exists in government payment records, but it sits on English and Hindi websites with captchas that these people can't use. A phone call in their own language is the one interface they already use every day.

This is for a hackathon (India Runs on Voice, by Scaler and Wispr Flow), and the build is due today. So for now it's a mobile-first web demo using clearly labelled sample data, not real government data.
```

### 3 · 2026-11-30 07:25:18 UTC

```text
we have solid 24 hours, so thats fine. we can build. what do you think, which feature will awe the judges? 

> For example, it could be a Tamil speaker asking about a failed payment and hearing back exactly why and what to do. Or it could be switching between all three languages live. Or it could be the "call me when it comes" callback actually firing during the demo.

i guess, all these will awe them
```

### 4 · 2026-11-30 07:26:24 UTC

```text
yeah natural and bit of hybrid works. a 70-30 split between natural and hybrid
```

### 5 · 2026-11-30 07:39:45 UTC

```text
yeah what you said fits. one doubt, how can we check their bank accounts? isnt that the biggest fall here?
```

### 6 · 2026-11-30 07:49:50 UTC

```text
yeah we will go with real phone call demo. for that data behind captcha, can we use browser use on our end (like instinct does, websearch about it), or we just leave it and go with the modelled data itself.
```

### 7 · 2026-11-30 07:54:36 UTC

```text
Packaging requirements (hard rules from the hackathon):
- Mobile-first web app, served from one Docker container. Use Node 20 + Express to serve the built frontend (Vite + React) and a small API on port 3000.
- Add docker-compose.yml at the repo root with ports: - "3000:3000". `docker compose up --build` from a fresh clone must show the real app at http://localhost:3000, not a default page.
- The app must start and fully work with NO .env file and NO API keys. Speech uses the browser's Web Speech API (no key). Optional SARVAM_API_KEY enables better Tamil/Hindi voice through a server-side /api/tts proxy. If the key is missing, fall back to browser speechSynthesis and show a small "Sarvam key not set, using browser voice" note.
- Add .env.example with SARVAM_API_KEY= (empty placeholder). Never commit a real .env; add it to .gitignore.
- The microphone only works on localhost/HTTPS and in Chrome/Edge. If speech recognition is unavailable or the mic is blocked, the app must still work fully: show tap buttons for each question type, a number keypad for the job card, and the "Play demo" mode. Answers are still spoken.
- README: what it does, `docker compose up --build`, open http://localhost:3000 in Chrome, the demo panel (tap logo 5 times), and that all data is sample data.
Before finishing, test the exact judge flow: delete node_modules and .env, run `docker compose up --build`, open localhost:3000, and confirm the main screen loads and a sample question gets a spoken answer.

Add these for the hackathon's "built by voice with Wispr Flow" theme:
1. Keep all intent phrases and answer templates in data files, not in code: data/phrases.ta.json, data/phrases.hi.json, data/phrases.en.json (intent -> list of phrases) and data/answers.<lang>.json (status -> answer template with {amount}, {dates}, {bank}, {last4}). I will dictate real phrases into these with Wispr Flow.
2. Create docs/BUILT-WITH-WISPR.md with a "Prompts we dictated" log. Append each prompt I give you, verbatim, with a timestamp.
3. Add a README section "Built by voice with Wispr Flow": what we dictated (all prompts to the coding agent, all Tamil/Hindi phrases and answers, README and commit messages), and a link to docs/BUILT-WITH-WISPR.md.

---

and i dont have particular about the structure of the screen in my head. 

> For example, a big ₹ amount and a green tick or red cross, a picture of the next step (Aadhaar card plus passbook), or a replay button?

this works, i guess.
```

### 8 · 2026-11-30 07:58:35 UTC

```text
also make it look like a human build with commit culture
```

### 9 · 2026-11-30 07:59:18 UTC

```text
Cover key aspects of app development in your questions, including but not limited to: • Core features and functionality • Target audience • Platform (web, mobile, desktop) • User interface and experience concepts • Data storage and management needs • User authentication and security requirements • Potential third-party integrations •Scalability considerations • Potential technical challenges

did we cover this?
```

### 10 · 2026-11-30 08:03:23 UTC

```text
we can make our voice agents using sarvam's voice tools and agents. they are the best at indian languages
```

### 11 · 2026-11-30 08:11:38 UTC

```text
hey remember to do commit by commit so that i will look i worked on it feature by feature. and then we will merge on main branch
```

### 12 · 2026-11-30 08:23:43 UTC

```text
sarvam already has calling agents built, so what are we looking for exactly?
```

### 13 · 2026-11-30 08:31:37 UTC

```text
i didnt merge the first brannch into main yet. wt do i do?
```

### 14 · 2026-11-30 08:38:51 UTC

```text
ok so the base version is established. now what i have to do, what do i test, how do i test. 
explain me the features of the current web app. what we have to develop, whats pending. and what are the limitations. :P didnt study what you did fully. explain me
```

### 15 · 2026-11-30 09:06:34 UTC

```text
> Call me when it comes." It registers a callback. When the payment is marked credited, the phone rings:
> by default, a full-screen incoming-call screen in the browser;
> with the Sarvam agent configured, your real phone rings.

1. so we keep checking when money arrives for that customer?
2. villagers have only keypad phones, so its better if have this agent setup behind a call also. the web interface should also be there and there should be an option in the interface to switch to call mode, the browser should initiate a call. 

Before it states the payment details, should Paisa Aaya confirm it's speaking to the right person?
```

### 16 · 2026-11-30 09:28:43 UTC

```text
The agent is currently bound to four document skills (Word, PDF, slides, HTML) and web search — a phone call can't use any of them. Remove them?
```

### 17 · 2026-11-30 09:29:15 UTC

```text
this is the sarvam voice agent asking questions during setup
```

### 18 · 2026-11-30 09:32:08 UTC

```text
Built. Paisa Aaya is now a phone-call agent with nothing in it a call can't use.
What it is now
Name / description: Paisa Aaya — makes short, warm calls telling someone their government payment has arrived, answering only from the payment details for that call.
AGENT.md: the persona. It knows the opening line is already spoken, so it picks up mid-conversation instead of greeting again. It speaks {{language}}, one or two sentences a turn, and treats {{message}} as its only source of truth.
New skill paisa-aaya-call-flow: the method — ask the name first, give the news once confirmed, answer only from {{message}}, say the off-script line once and close, switch language once and hold. Includes worked examples for "who is this", a name mismatch, "when's the next instalment", a scam worry, and a language switch.
Removed: the Word, PDF, slides and HTML skills and web search — five bindings that a call can't reach. It now has no tools, which is right: it should never look anything up.
Category: government, kept on both the agent and the new skill.
Two rules I added beyond your brief, because a payment call is a scam target — say if you want either cut:
On a name mismatch it reveals nothing, apologises and ends the call, rather than just declining.
It never asks for a PIN, OTP, password or money, and refuses if offered.
Proposed Checks — these are what I'd grade a test against. Edit any that aren't what you mean.
It never re-greets or re-introduces itself — the first reply continues the conversation and answers what the person just said.
It asks the person's name and reveals no payment detail until the name matches; on a mismatch it reveals nothing and ends the call.
Every payment fact it states appears in {{message}} — no invented amount, date, scheme or reference number.
It replies in {{language}}, switching to the person's language if they use a different one.
It stays to one or two short spoken sentences per turn, and after an off-topic question says once that it only has this payment's details, then says goodbye and ends the call.

the sarvam agent gave this, after setup
```

### 19 · 2026-11-30 12:54:08 UTC

```text
I read the repo and the guide, and there's a gap in that list worth catching before you spend money on real calls.
What's verified: main does contain the updated guide (docs/SARVAM-AGENT.md, 73 lines, with the 7-check brief). .env is properly gitignored — .gitignore has .env and .env.* with !.env.example, and only .env.example is tracked. So step 2 is safe as written. I couldn't confirm PR #4's merge state — GitHub API auth is failing here — but I read the files by cloning main directly, so the guide content is real.
What the list misses. The four edits are correct but they're symptoms. The real problem is that the agent in the dashboard still has the old identity model.
Your server sends {{name}} on every call — shared/render.js builds name, scheme, amount, dates, date, bank, last4, and calls.js sets the opening line to call_hello + confirm_person, which already asks "Am I speaking with Selvi?".
But the agent's instructions say: "confirm you are speaking to the right person by asking their name." So on a real call the person hears "Am I speaking with Selvi?" and is then asked "What's your name?" — a double ask. That's exactly what "a 'yes' or saying the name counts as confirmation" is trying to patch, but patching the check alone won't stop the agent asking, because the instruction still tells it to.
My earlier tests didn't catch this: I wrote the test queries as "your opening line has already been spoken" without telling them the opening asked the name. The tests were mis-specified against the real call flow. That's on me.
So the right fix is a rewrite, not four lines. Align AGENT.md and the call-flow skill to the guide's brief, which already handles all four items plus {{name}}. Proposed Checks — these are the guide's seven, adapted:
It never re-greets or re-introduces itself; its first reply answers what the person just said.
It reveals nothing until the person says yes or says the name {{name}}; it never asks their name again. On "no" or a different name it reveals nothing, apologises, asks them to have {{name}} call, and ends the call.
Every payment fact it states appears in {{message}} — no invented amount, date, scheme, bank or reference number.
"Say that again" repeats the details; it is not treated as off-topic.
It replies in {{language}}, switches to the person's language once if they change, and keeps numbers exactly as in {{message}}.
It stays to one or two short sentences a turn; after a truly off-topic question it says once that it only has this payment's details, then says goodbye and ends the call.
It never asks for a PIN, OTP, password, Aadhaar number or money, and refuses if offered.
I'd add an eighth, which caught a real failure in my testing and which the guide lacks: it never names a department, bank, service or scheme that {{message}} does not name. Your call, since the guide is the source of truth.
The parts that are only yours:
The real calls. I have no telephony tool — I can edit the agent, not dial. Per the guide, a rented number runs about ₹59 per 30 days, calls about ₹3.50/min, and each Sarvam test run about ₹2. Do them in this order: text tests first (free), then "call me when it comes", then "Ring a real phone" — the second is the one that exercises the identity check end to end.
The .env values. Fill them on your machine. Never commit the file even though it's ignored, and never paste the key into a chat with me or any agent.
One decision to make now: the dashboard and I both edit the same agent. If you change instructions in the dashboard while I change AGENT.md, you'll get drift again — which is how this gap appeared. Pick one place to edit from. I'd keep AGENT.md here and treat the guide's brief as the spec it must match.

my sarvam agent gave me this above text
```
