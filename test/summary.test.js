import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildSummary } from '../shared/summary.js';
import { lookupPeople } from '../shared/lookup.js';
import { rateLimit } from '../server/limits.js';

const read = (f) => JSON.parse(fs.readFileSync(new URL(`../data/${f}`, import.meta.url), 'utf8'));
const sample = read('sample-beneficiaries.json');
const byId = (id) => sample.beneficiaries.find((b) => b.id === id);

test('summary: carries the amount, the period and the reason in the person\'s language', () => {
  const selvi = byId('b3');
  const ta = buildSummary(selvi, 'ta', read('answers.ta.json'));
  assert.match(ta, /1,960/);
  assert.match(ta, /ஆதார்/);
  assert.ok(ta.includes('பைசா ஆயா'), 'ends with the sample-data footer');

  const en = buildSummary(selvi, 'en', read('answers.en.json'));
  assert.match(en, /Aadhaar/);
  assert.match(en, /1,960/);
});

test('summary: a credited payment says the money has come, not that it is stuck', () => {
  const en = buildSummary(byId('b1'), 'en', read('answers.en.json'));
  assert.match(en, /has come/);
  assert.doesNotMatch(en, /did not come/);
});

test('lookup: mobile, full job card and a spoken suffix all find the same person', () => {
  const people = sample.beneficiaries;
  assert.equal(lookupPeople(people, '9876500002')[0].id, 'b3');
  assert.equal(lookupPeople(people, '+91 98765 00002')[0].id, 'b3');
  assert.equal(lookupPeople(people, 'TN-03-007-014-002/118')[0].id, 'b3');
  assert.equal(lookupPeople(people, '03007014002118')[0].id, 'b3');
  assert.equal(lookupPeople(people, '014002118')[0].id, 'b3');
});

test('lookup: too few digits or an unknown number matches nobody', () => {
  assert.deepEqual(lookupPeople(sample.beneficiaries, '12345'), []);
  assert.deepEqual(lookupPeople(sample.beneficiaries, ''), []);
  assert.deepEqual(lookupPeople(sample.beneficiaries, '9999999999'), []);
});

test('rate limit: allows the ceiling, then refuses with a retry hint', () => {
  const limit = rateLimit({ name: 'test', windowMs: 60_000, max: 2 });
  const headers = {};
  const res = {
    set: (k, v) => { headers[k] = v; },
    status(code) { this.code = code; return this; },
    json(body) { this.body = body; return this; },
  };
  const req = { ip: '1.2.3.4' };
  let passed = 0;
  const next = () => { passed += 1; };

  limit(req, res, next);
  limit(req, res, next);
  assert.equal(passed, 2);
  assert.equal(headers['ratelimit-remaining'], '0');

  limit(req, res, next);
  assert.equal(passed, 2, 'the third call is not let through');
  assert.equal(res.code, 429);
  assert.equal(res.body.error, 'too_many_requests');
  assert.ok(Number(headers['retry-after']) > 0);

  const other = rateLimit({ name: 'test', windowMs: 60_000, max: 1 });
  other({ ip: '5.6.7.8' }, res, next);
  assert.equal(passed, 3, 'another caller has their own budget');
});
