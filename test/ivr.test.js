import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ivrKey, ivrStart } from '../shared/ivr.js';
import { loadContent } from '../server/content.js';
import { createStore } from '../server/store.js';

function harness() {
  const store = createStore();
  const registered = [];
  const ctx = {
    answers: Object.fromEntries(['ta', 'hi', 'en'].map((l) => [l, loadContent(l).answers])),
    lookup: async (d) => store.lookup(d),
    registerCallback: async (p, lang) => registered.push([p.id, lang]),
  };
  return { ctx, registered };
}

async function press(start, keys, ctx) {
  let r = start;
  const heard = [];
  for (const k of keys) {
    r = await ivrKey(r.state, k, ctx);
    heard.push(...r.say.map((s) => s.text));
  }
  return { ...r, heard };
}

test('keypad call: language → identity check → reason and one step → end', async () => {
  const { ctx } = harness();
  const start = ivrStart('9876500002', ctx);
  assert.deepEqual(start.say.map((s) => s.lang), ['ta', 'hi', 'en']);

  const afterLang = await press(start, ['1'], ctx);
  assert.match(afterLang.heard[0], /செல்வி அவர்களிடம் பேசுகிறேனா\? ஆம் என்றால் 1/);
  assert.ok(!afterLang.heard.join(' ').includes('1,960'), 'no details before confirming');

  const r = await press(start, ['1', '1', '9'], ctx);
  assert.match(r.heard[1], /1,960 ரூபாய் வரவில்லை/);
  assert.match(r.heard[2], /மீண்டும் கேட்க 1/);
  assert.match(r.heard.at(-1), /நன்றி/);
  assert.equal(r.end, true);
});

test('keypad call: pressing 2 at the identity check ends without details', async () => {
  const { ctx } = harness();
  const r = await press(ivrStart('9876500005', ctx), ['2', '2'], ctx);
  assert.match(r.heard.at(-1), /सुनीता देवी जी को दी जाएगी/);
  assert.ok(!r.heard.join(' ').includes('400'));
  assert.equal(r.end, true);
});

test('keypad call: shared phone picks a person, unregistered phone types a number', async () => {
  const { ctx } = harness();
  const shared = await press(ivrStart('9876500001', ctx), ['3', '2'], ctx);
  assert.match(shared.heard[0], /For Murugan, press 1\. For Lakshmi, press 2\./);
  assert.match(shared.heard[1], /Lakshmi, your widow pension/);

  const typed = await press(ivrStart('9000000000', ctx), ['3', ...'9876500004', '#', '1'], ctx);
  assert.match(typed.heard[0], /not registered/);
  assert.match(typed.heard.at(-3), /Am I speaking with Ramesh Yadav\?/);
  assert.match(typed.heard.at(-2), /2,000 rupees has come/);
});

test('keypad call: press 2 for a callback when the money comes', async () => {
  const { ctx, registered } = harness();
  const r = await press(ivrStart('9876500003', ctx), ['2', '1', '2'], ctx);
  assert.deepEqual(registered, [['b4', 'hi']]);
  assert.match(r.heard.at(-1), /पैसा आते ही हम आपको फ़ोन करेंगे/);
  assert.equal(r.end, true);
});
