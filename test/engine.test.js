import { test } from 'node:test';
import assert from 'node:assert/strict';
import { matchIntent } from '../shared/intent.js';
import { extractDigits } from '../shared/numbers.js';
import { initialState, respond } from '../shared/engine.js';
import { renderStatus } from '../shared/render.js';
import { loadContent } from '../server/content.js';
import { createStore } from '../server/store.js';
import { checkCallbacks } from '../server/watcher.js';

const content = Object.fromEntries(['ta', 'hi', 'en'].map((l) => [l, loadContent(l)]));

test('intents match natural phrasing in all three languages', () => {
  const cases = [
    ['ta', 'என் பணம் வந்துச்சா', 'check_payment'],
    ['ta', 'பணம் ஏன் வரல', 'why_stuck'],
    ['ta', 'பணம் வந்ததும் கால் பண்ணுங்க', 'call_me'],
    ['hi', 'मेरा पैसा आया क्या', 'check_payment'],
    ['hi', 'मेरा पैसा क्यों नहीं आया', 'why_stuck'],
    ['hi', 'जब पैसा आए तो मुझे फोन करना', 'call_me'],
    ['en', 'Did my money come yet?', 'check_payment'],
    ['en', 'Why has my money not come?', 'why_stuck'],
    ['en', 'Please call me when it comes', 'call_me'],
    ['en', 'Can you say that again', 'repeat'],
  ];
  for (const [lang, text, want] of cases) {
    assert.equal(matchIntent(text, content[lang].phrases)?.intent, want, `${lang}: ${text}`);
  }
  assert.equal(matchIntent('what is the weather', content.en.phrases), null);
});

test('digits come out of spoken numbers in any script', () => {
  assert.equal(extractDigits('my number is 98765 00002'), '9876500002');
  assert.equal(extractDigits('९८७६५००००२'), '9876500002');
  assert.equal(extractDigits('nine eight seven six five double zero double zero two'), '9876500002');
  assert.equal(extractDigits('TN-03-007-014-002/118'), '03007014002118');
});

test('store finds people by mobile (shared phones) or job card', () => {
  const store = createStore();
  assert.deepEqual(store.lookup('9876500001').map((b) => b.id), ['b1', 'b2']);
  assert.deepEqual(store.lookup('+91 98765 00002').map((b) => b.id), ['b3']);
  assert.deepEqual(store.lookup('TN-03-007-014-002/118').map((b) => b.id), ['b3']);
  assert.deepEqual(store.lookup('12'), []);
});

function harness(lang) {
  const store = createStore();
  const callbacks = [];
  const ctx = {
    lang,
    ...content[lang],
    lookup: async (d) => store.lookup(d),
    registerCallback: async (p) => callbacks.push(p.id),
  };
  return { store, callbacks, ctx };
}

test('failed payment in Tamil: asks for ID, confirms the person, then explains reason and one step', async () => {
  const { ctx } = harness('ta');
  let r = await respond(initialState(), { text: 'என் பணம் வந்ததா?' }, ctx);
  assert.equal(r.reply.key, 'ask_id');
  r = await respond(r.state, { text: '98765 00002' }, ctx);
  assert.equal(r.reply.key, 'confirm_person');
  assert.match(r.reply.text, /0 0 0 2/, 'reads back the number it heard');
  assert.match(r.reply.text, /செல்வி அவர்களிடம் பேசுகிறேனா/);
  assert.doesNotMatch(r.reply.text, /1,960/, 'no payment details before confirmation');
  r = await respond(r.state, { text: 'ஆமா' }, ctx);
  assert.equal(r.reply.key, 'rejected_aadhaar');
  assert.match(r.reply.text, /1,960/);
  assert.match(r.reply.text, /ஆதார் அட்டையும் பாஸ்புக்கும்/);
});

test('saying no at the identity check shares nothing and asks for their own number', async () => {
  const { ctx } = harness('hi');
  let r = await respond(initialState(), { text: 'पैसा आया क्या 9876500005' }, ctx);
  assert.equal(r.reply.key, 'confirm_person');
  const again = await respond(r.state, { text: 'फिर से बताओ' }, ctx);
  assert.equal(again.reply.key, 'confirm_person', 'anything but yes/no repeats the question');
  r = await respond(r.state, { text: 'नहीं' }, ctx);
  assert.equal(r.reply.key, 'confirm_no');
  assert.equal(r.state.awaiting, 'id');
  assert.equal(r.state.person, null);
});

test('yes/no words mean nothing outside the identity check', async () => {
  const { ctx } = harness('en');
  const r = await respond(initialState(), { text: 'yes' }, ctx);
  assert.equal(r.reply.key, 'didnt_understand');
});

test('shared phone asks who, then answers for the chosen person', async () => {
  const { ctx } = harness('en');
  let r = await respond(initialState(), { text: 'has my money come 9876500001' }, ctx);
  assert.equal(r.reply.key, 'which_person');
  assert.deepEqual(r.reply.choices.map((c) => c.label), ['Murugan', 'Lakshmi']);
  r = await respond(r.state, { text: 'for Lakshmi' }, ctx);
  assert.equal(r.reply.key, 'processing');
  assert.match(r.reply.text, /widow pension/);
});

test('call me when it comes registers a callback; the watcher rings once money arrives', async () => {
  const { ctx, callbacks, store } = harness('hi');
  let r = await respond(initialState(), { text: 'पैसा आया क्या 9876500003' }, ctx);
  r = await respond(r.state, { text: 'हाँ' }, ctx);
  assert.equal(r.reply.key, 'processing');
  r = await respond(r.state, { text: 'आए तो फोन करना' }, ctx);
  assert.equal(r.reply.key, 'callback_set');
  assert.deepEqual(callbacks, ['b4']);

  const cb = store.addCallback('b4', 'hi');
  const noPhone = async () => null;
  assert.equal((await checkCallbacks(store, noPhone)).length, 0, 'nothing to do until it is credited');
  assert.equal(cb.status, 'waiting');

  const credited = store.markCredited('b4');
  assert.equal(credited.waiting, 1);
  assert.equal(cb.status, 'waiting', 'crediting only changes the record');
  await checkCallbacks(store, noPhone);
  assert.equal(cb.status, 'ringing', 'no phone provider: ring in the app');
  assert.match(renderStatus(credited.beneficiary, 'hi', content.hi.answers), /3,360 रुपये आ गए/);
});

test('watcher places a real call when a provider is set, and falls back to the app if it fails', async () => {
  const store = createStore();
  const ok = store.addCallback('b4', 'ta');
  const bad = store.addCallback('b8', 'en');
  store.markCredited('b4');
  store.markCredited('b8');
  await checkCallbacks(store, async (person) => {
    if (person.id === 'b8') throw new Error('network down');
    return { via: 'sarvam', to: '+91••••0000', id: 'attempt-1' };
  });
  assert.equal(ok.status, 'called');
  assert.equal(ok.id, 'attempt-1');
  assert.equal(bad.status, 'ringing');
  assert.equal(bad.error, 'network down');
});

test('repeat replays the last answer; gibberish gets guided help', async () => {
  const { ctx } = harness('en');
  let r = await respond(initialState(), { text: 'blah' }, ctx);
  assert.equal(r.reply.key, 'didnt_understand');
  r = await respond(r.state, { digits: '9876500004' }, ctx);
  r = await respond(r.state, { intent: 'yes' }, ctx);
  assert.equal(r.reply.key, 'credited');
  const again = await respond(r.state, { intent: 'repeat' }, ctx);
  assert.equal(again.reply.text, r.reply.text);
});

test('every status has an answer in every language', () => {
  const statuses = new Set(createStore().all().map((b) => b.payments[0].status));
  for (const lang of ['ta', 'hi', 'en']) {
    for (const s of statuses) assert.ok(content[lang].answers[s], `${lang} missing ${s}`);
    for (const b of createStore().all()) assert.doesNotMatch(renderStatus(b, lang, content[lang].answers), /\{\w+\}/);
  }
});
