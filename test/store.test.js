import test from 'node:test';
import assert from 'node:assert/strict';
import { createStore } from '../server/store.js';
import { latestPayment } from '../shared/render.js';

const fresh = () => createStore({ persist: false });

test('store: a waiting callback is reused, not duplicated', () => {
  const store = fresh();
  const first = store.addCallback('b3', 'ta');
  const again = store.addCallback('b3', 'hi');
  assert.equal(first.id, again.id);
  assert.equal(store.callbacks().length, 1);
  assert.equal(again.lang, 'hi', 'the language of the latest request wins');
});

test('store: crediting the money updates the latest payment and counts the waiters', () => {
  const store = fresh();
  store.addCallback('b3', 'ta');
  const result = store.markCredited('b3');
  assert.equal(result.waiting, 1);
  assert.equal(latestPayment(store.byId('b3')).status, 'credited');
  assert.match(latestPayment(store.byId('b3')).creditedOn, /^\d{4}-\d{2}-\d{2}$/);
});

test('store: reset puts the sample data back', () => {
  const store = fresh();
  store.markCredited('b3');
  store.addCallback('b3', 'ta');
  store.reset();
  assert.equal(latestPayment(store.byId('b3')).status, 'rejected_aadhaar');
  assert.equal(store.callbacks().length, 0);
});

test('store: unknown ids are refused, not guessed', () => {
  const store = fresh();
  assert.equal(store.markCredited('nope'), null);
  assert.equal(store.closeCallback('nope'), null);
  assert.deepEqual(store.lookup(''), []);
});
