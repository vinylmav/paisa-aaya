// End-to-end check of the judge flow against a running server.
//   node scripts/judge-check.mjs [url]     (default http://localhost:3000)
// Needs Chrome/Chromium; set CHROME_PATH if it isn't at a standard location.

import { chromium } from 'playwright-core';
import fs from 'node:fs';

const url = process.argv[2] ?? 'http://localhost:3000';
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
const shot = async (name) => shots && page.screenshot({ path: `${shots}/${name}.png`, fullPage: true });
const check = (ok, msg) => {
  console.log(`${ok ? '✔' : '✖'} ${msg}`);
  if (!ok) process.exitCode = 1;
};

await fetch(`${url}/api/demo/reset`, { method: 'POST' });
await page.goto(url);
await page.evaluate(() => localStorage.setItem('paisa-aaya.lang', 'ta'));
await page.reload();
await page.getByTestId('mic').waitFor();
check(await page.getByText('SAMPLE DATA', { exact: true }).isVisible(), 'main screen loads with SAMPLE DATA badge');
check(await page.getByTestId('sarvam-note').isVisible(), 'shows "Sarvam key not set, using browser voice" without a key');
await shot('01-home-ta');

// Tamil: ask by tap, give the number on the keypad, hear why it failed.
await page.getByRole('button', { name: /பணம் வந்ததா/ }).click();
await waitSpoken(/மொபைல் எண்/);
for (const d of '9876500002') await page.getByTestId('keypad').getByRole('button', { name: d, exact: true }).click();
await page.getByTestId('keypad').getByRole('button', { name: 'சரி' }).click();
await waitSpoken(/செல்வி அவர்களிடம் பேசுகிறேனா/);
check(!(await page.getByTestId('answer-card').isVisible()), 'Tamil: asks "am I speaking with Selvi?" before any payment details');
await shot('02a-ta-confirm');
await page.getByRole('button', { name: 'ஆம், நான்தான்' }).click();
await waitSpoken(/ஆதார் அட்டையும் பாஸ்புக்கும்/);
check(await page.getByTestId('answer-card').getByText('₹1,960').isVisible(), 'Tamil failed payment: card shows ₹1,960 and the answer was spoken');
await shot('02-ta-failed-aadhaar');

// Hindi: switch language, Play demo.
await page.getByRole('button', { name: 'हिंदी' }).click();
await page.getByTestId('play-demo').click();
await waitSpoken(/KYC करवाइए/);
check(true, 'Hindi Play demo speaks the frozen-account answer');
await shot('03-hi-play-demo');

// English: shared phone → choose person → call me → demo panel credits → incoming call.
await page.getByRole('button', { name: 'English' }).click();
await page.getByRole('button', { name: /Mobile \/ job card/ }).click().catch(() => {});
for (const d of '9876500001') await page.getByTestId('keypad').getByRole('button', { name: d, exact: true }).click();
await page.getByTestId('keypad').getByRole('button', { name: 'OK' }).click();
await waitSpoken(/This number has 2 people/);
await shot('04-en-shared-phone');
await page.getByRole('button', { name: 'Lakshmi', exact: true }).click();
await waitSpoken(/widow pension money of 1,200 rupees has been sent/);
await page.getByRole('button', { name: /Call me when it comes/ }).click();
await waitSpoken(/I will call you as soon as the money comes/);
await shot('05-en-callback-set');

for (let i = 0; i < 5; i++) await page.getByTestId('logo').click();
await page.getByTestId('demo-panel').waitFor();
await shot('06-demo-panel');
await page.getByTestId('demo-panel').locator('tr', { hasText: 'Lakshmi' }).getByRole('button', { name: 'Mark credited' }).click();
await page.getByTestId('incoming-call').waitFor({ timeout: 10000 });
await shot('07-incoming-call');
await page.getByRole('button', { name: /Answer/ }).click();
await waitSpoken(/news about a payment for Lakshmi\. Am I speaking with Lakshmi\?/);
await page.getByRole('button', { name: "Yes, it's me" }).click();
await waitSpoken(/Lakshmi, your widow pension money of 1,200 rupees has come/);
check(true, 'callback rings once the watcher sees the credit, checks it is Lakshmi, then speaks the good news');
await shot('08-callback-answered');

// Call mode: a keypad-phone call in the browser.
await page.getByRole('button', { name: 'தமிழ்' }).click();
await page.getByTestId('mode-call').click();
await page.getByTestId('calling-from').fill('9876500002');
await shot('09-call-mode');
await page.getByTestId('dial').click();
await waitSpoken(/For English, press 3/);
const key = (k) => page.getByTestId('call-screen').getByRole('button', { name: `key ${k}`, exact: true }).click();
await key('1');
await waitSpoken(/ஆம் என்றால் 1, இல்லை என்றால் 2/);
await shot('10-call-confirm');
await key('1');
await waitSpoken(/மீண்டும் கேட்க 1/);
await shot('11-call-details');
await key('9');
await page.getByTestId('call-screen').waitFor({ state: 'detached', timeout: 15000 });
check(true, 'call mode: press 1 for Tamil, 1 to confirm Selvi, hears the reason and menu, 9 ends the call');

console.log('\nSpoken:');
for (const s of await spoken()) console.log(`  [${s.lang}/${s.engine}] ${s.text}`);
await browser.close();
