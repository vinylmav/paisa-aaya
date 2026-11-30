import { test } from 'node:test';
import assert from 'node:assert/strict';
import { agentCallback, agentStatus } from '../server/agentTool.js';
import { buildOutboundBody, sarvamAgentEnabled } from '../server/sarvamAgent.js';
import { callProvider } from '../server/calls.js';
import { loadContent } from '../server/content.js';
import { createStore } from '../server/store.js';

const answers = (l) => loadContent(l).answers;

test('phone-line tool answers from data for the caller number', () => {
  const store = createStore();
  const r = agentStatus(store, answers, { phone: '+91 98765 00002', lang: 'Tamil' });
  assert.equal(r.status, 'rejected_aadhaar');
  assert.match(r.say, /ஆதார் அட்டையும் பாஸ்புக்கும்/);
  assert.equal(r.amount, '1,960');

  assert.equal(agentStatus(store, answers, { phone: '1111111111', lang: 'en' }).found, false);
});

test('phone-line tool asks who on a shared phone, then answers by name', () => {
  const store = createStore();
  const who = agentStatus(store, answers, { phone: '9876500001', lang: 'en' });
  assert.equal(who.needs_name, true);
  assert.equal(who.say, 'This number has 2 people: Murugan, Lakshmi. Who are you asking for?');
  const r = agentStatus(store, answers, { phone: '9876500001', lang: 'en', name: 'lakshmi' });
  assert.equal(r.status, 'processing');
});

test('phone-line callback registers a waiting callback', () => {
  const store = createStore();
  const r = agentCallback(store, answers, { phone: '9876500003', lang: 'hi' });
  assert.equal(r.callback, true);
  assert.deepEqual(store.callbacks().map((c) => [c.beneficiaryId, c.lang, c.status]), [['b4', 'hi', 'waiting']]);
});

test('Sarvam outbound call opens with our data-built sentence in the right language', () => {
  const keys = ['SARVAM_AGENT_API_KEY', 'SARVAM_ORG_ID', 'SARVAM_WORKSPACE_ID', 'SARVAM_AGENT_APP_ID', 'SARVAM_AGENT_APP_VERSION', 'SARVAM_CONNECTION_ID', 'SARVAM_AGENT_PHONE', 'DEMO_CALL_TO'];
  const saved = Object.fromEntries(keys.map((k) => [k, process.env[k]]));
  try {
    for (const k of keys) delete process.env[k];
    assert.equal(sarvamAgentEnabled(), false);
    assert.equal(callProvider(), null);

    Object.assign(process.env, Object.fromEntries(keys.map((k) => [k, 'x'])), { SARVAM_AGENT_APP_VERSION: '3', DEMO_CALL_TO: '+919999900000' });
    assert.equal(callProvider(), 'sarvam');
    const body = buildOutboundBody({ text: 'வணக்கம் செல்வி', lang: 'ta', vars: { name: 'செல்வி' } });
    assert.equal(body.app_config.app_version, 3);
    assert.equal(body.app_config.app_overrides.initial_bot_message, 'வணக்கம் செல்வி');
    assert.equal(body.app_config.app_overrides.initial_language_name, 'Tamil');
    assert.equal(body.app_config.agent_variables.name, 'செல்வி');
    assert.equal(body.user_config.user_phone_number, '+919999900000');
  } finally {
    for (const k of keys) if (saved[k] === undefined) delete process.env[k]; else process.env[k] = saved[k];
  }
});
