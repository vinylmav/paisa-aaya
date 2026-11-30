// End-to-end check of the judge flow against a running server.
//   npm run check:e2e [url]        (default http://localhost:3000)
// Needs Chrome/Chromium; set CHROME_PATH if it isn't at a standard location.
// Every check here fails if the thing it names is broken — no screenshots to eyeball.

import { chromium } from 'playwright-core';
import fs from 'node:fs';

const url = process.argv[2] ?? process.env.BASE_URL ?? 'http://localhost:3000';
const shots = process.env.SHOTS_DIR;
const executablePath =
  process.env.CHROME_PATH ??
  ['/usr/local/bin/google-chrome', '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'].find((p) =>
    fs.existsSync(p),
  );

const browser = await chromium.launch({ executablePath, args: ['--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true });
page.on('pageerror', (e) => {
  console.error('page error:', e.message);
  process.exitCode = 1;
});

const spoken = () => page.evaluate(() => window.__paisaAaya?.spoken ?? []);
const waitSpoken = (re) =>
  page.waitForFunction((src) => (window.__paisaAaya?.spoken ?? []).some((s) => new RegExp(src).test(s.text)), re.source, {
    timeout: 20000,
  });
const shot = async (name) => shots && page.screenshot({ path: `${shots}/${name}.png`, fullPage: false });
let failures = 0;
const check = (ok, msg) => {
  console.log(`${ok ? '✔' : '✖'} ${msg}`);
  if (!ok) {
    failures += 1;
    process.exitCode = 1;
  }
};

await fetch(`${url}/api/demo/reset`, { method: 'POST' });
await page.goto(url);
await page.evaluate(() => localStorage.setItem('paisa-aaya.lang', 'ta'));
await page.reload();
await page.getByTestId('mic').waitFor();

/* 1 · nothing on screen admits the app is a work in progress */
const body = await page.locator('body').innerText();
check(!/Sarvam key not set|SARVAM_API_KEY|set up a Sarvam/i.test(body), 'no setup or developer notices on the main screen');
check(await page.getByTestId('build').isVisible(), 'build stamp is visible (v0.2.0)');
check((await page.locator('.trust li').count()) === 3, 'trust strip shows the three promises');
check((await page.locator('.chips--stack button').count()) === 3, 'three example questions on the empty screen');
await shot('01-home-ta');

/* 2 · Tamil: tap, keypad, identity check, answer with history */
await page.locator('.chips--stack button').first().click();
await waitSpoken(/மொபைல் எண்/);
await page.getByTestId('open-keypad').click();
await page.getByTestId('keypad').waitFor();
for (const d of '9876500002') await page.getByTestId('keypad').getByRole('button', { name: d, exact: true }).click();
await page.getByTestId('keypad').getByRole('button', { name: 'சரி' }).click();
await waitSpoken(/செல்வி அவர்களிடம் பேசுகிறேனா/);
check(!(await page.getByTestId('answer-card').isVisible()), 'Tamil: asks "am I speaking with Selvi?" before any payment details');
await shot('02-ta-confirm');

await page.locator('.actions button').first().click();
await waitSpoken(/ஆதார் அட்டையும் பாஸ்புக்கும்/);
const card = page.getByTestId('answer-card');
check((await card.locator('.card__amount').innerText()).includes('1,960'), 'Tamil failed payment: card shows ₹1,960 and the answer was spoken');
check(await card.locator('.card__step').isVisible(), 'card shows the one thing to do');
await shot('03-ta-answer');

/* 3 · payment history */
await card.locator('.history summary').click();
const rows = card.locator('.history__list li');
check((await rows.count()) === 2, 'history lists the two earlier payments');
check((await card.locator('.history__list').innerText()).includes('2,240'), 'history shows an earlier amount (₹2,240)');
await shot('04-ta-history');

/* 4 · shareable summary */
await card.locator('.card__actions button').nth(1).click();
await page.getByTestId('share-sheet').waitFor();
const summary = await page.getByTestId('share-text').innerText();
check(/1,960/.test(summary) && /ஆதார்/.test(summary), 'summary text carries the amount and the reason');
await shot('05-ta-share');
await page.getByTestId('share-sheet').getByRole('button', { name: /மூடு/ }).click();

/* 5 · Hindi: Play demo speaks the frozen-account answer */
await page.getByTestId('lang').click();
await page.locator('.langlist__item', { hasText: 'हिंदी' }).click();
await page.getByTestId('menu').click();
await page.getByTestId('demo-sheet').getByRole('button', { name: /Play demo/ }).click();
await waitSpoken(/KYC करवाइए/);
check(true, 'Hindi Play demo speaks the frozen-account answer');
await page.getByTestId('answer-card').waitFor();
await shot('06-hi-answer');

/* 6 · callback: ask, credit, get rung, answer, hear it */
await page.getByTestId('lang').click();
await page.locator('.langlist__item', { hasText: 'English' }).click();
await page.getByTestId('menu').click();
await page.getByTestId('demo-sheet').getByRole('button', { name: /Play demo/ }).click();
await page.getByTestId('answer-card').waitFor();
await page.locator('.chips button', { hasText: 'Call me when it comes' }).click();
await waitSpoken(/I will call you as soon as the money comes/);
check(true, 'callback registered in the conversation');
await fetch(`${url}/api/demo/credit/b3`, { method: 'POST' });
await page.getByTestId('incoming-call').waitFor({ timeout: 15000 });
check(true, 'app rings once the watcher sees the credit');
await page.locator('.call__answer').click();
await waitSpoken(/Am I speaking with Selvi/);
await page.locator('.actions button').first().click();
await waitSpoken(/has come\. It is for/);
check(true, 'answering the call checks it is Selvi, then speaks the good news');
await shot('07-callback');

/* 7 · call mode: a keypad phone */
await page.getByTestId('mode-call').click();
await page.getByTestId('dial').click();
await page.getByTestId('call-screen').waitFor();
await page.locator('.phone__pad button', { hasText: '1' }).first().click();
await page.waitForFunction(() => document.querySelector('[data-testid="call-caption"]')?.textContent.includes('1'), null, { timeout: 8000 }).catch(() => {});
await page.locator('.phone__pad button', { hasText: '1' }).first().click();
await waitSpoken(/ஆதார் அட்டையும் பாஸ்புக்கும்/);
check(true, 'call mode: press 1 for Tamil, 1 to confirm, hears the reason');
await page.locator('.phone__pad button', { hasText: '9' }).first().click();
// The goodbye is spoken before the line drops, so this waits rather than sleeps.
await page.getByTestId('call-screen').waitFor({ state: 'detached', timeout: 15000 }).catch(() => {});
check((await page.getByTestId('call-screen').count()) === 0, 'call mode: 9 says goodbye, then ends the call');
await shot('08-call-mode');

/* 8 · the microphone path: interim words while speaking, then the final sentence.
       No microphone exists in CI, so this stands a fake recogniser in the page. */
await page.addInitScript(() => {
  class FakeRecognition {
    start() {
      setTimeout(() => this.onresult?.({ resultIndex: 0, results: [{ isFinal: false, 0: { transcript: 'Has my' } }] }), 150);
      setTimeout(() => this.onresult?.({ resultIndex: 0, results: [{ isFinal: true, 0: { transcript: 'Has my money come?' } }] }), 700);
      setTimeout(() => this.onend?.(), 900);
    }

    stop() {
      this.onend?.();
    }
  }
  window.SpeechRecognition = FakeRecognition;
  window.webkitSpeechRecognition = FakeRecognition;
});
await page.route('**/api/**', (route) => route.continue());
await page.unroute('**/api/**');
await page.reload();
await page.getByTestId('mic').waitFor();
await page.getByTestId('mic').click();
await page.locator('.bubble--ghost').waitFor({ timeout: 5000 });
check((await page.locator('.bubble--ghost').innerText()).includes('Has my'), 'live transcript: interim words appear while the person is still speaking');
await waitSpoken(/Please say your mobile number/);
check(true, 'the finished sentence goes through the same conversation');
await shot('09-live-transcript');

/* 9 · the app still works with the network gone */
await page.route('**/api/**', (route) => route.abort());
await page.reload();
await page.getByTestId('mic').waitFor();
await page.locator('.chips--stack button').first().click();
await page.getByTestId('open-keypad').click();
for (const d of '9876500002') await page.getByTestId('keypad').getByRole('button', { name: d, exact: true }).click();
await page.getByTestId('keypad').getByRole('button', { name: /^(OK|சரி)$/ }).click();
await page.locator('.actions button').first().click({ timeout: 10000 });
await page.getByTestId('answer-card').waitFor({ timeout: 10000 });
check((await page.getByTestId('answer-card').locator('.card__amount').innerText()).includes('1,960'), 'offline: the same answer comes from the bundled copy');
await shot('10-offline');

const spokenAll = await spoken();
console.log(`\n${failures === 0 ? 'All checks passed' : `${failures} check(s) failed`}. ${spokenAll.length} lines spoken.`);
if (failures === 0) {
  console.log('Last lines:');
  for (const s of spokenAll.slice(-3)) console.log(`  [${s.lang}/${s.engine}] ${s.text.slice(0, 90)}…`);
}

await browser.close();
