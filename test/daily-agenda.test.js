'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const source = fs.readFileSync(require.resolve('../src/renderer/daily-agenda.js'), 'utf8');
const load = (clock = {}) => vm.runInNewContext(source + '\ndailyAgenda', clock);

test('today uses local dates and the effective occurrence without reordering stored items', () => {
  const agenda = load();
  const date = new Date(2027, 0, 1, 12);
  const morning = new Date(2027, 0, 1, 0).toISOString();
  const last = new Date(2027, 0, 1, 23, 59, 59, 999).toISOString();
  const yesterday = new Date(2026, 11, 31, 23, 59).toISOString();
  const tomorrow = new Date(2027, 0, 2).toISOString();
  const input = Object.freeze([
    { id: 'evening', dueAt: last },
    { id: 'prior', dueAt: yesterday },
    { id: 'weekly', dueAt: new Date(2026, 11, 25).toISOString(), effectiveDueAt: morning },
    { id: 'done', dueAt: morning, completed: true },
    { id: 'postponed', dueAt: morning, effectiveDueAt: tomorrow },
    { id: 'tomorrow', dueAt: tomorrow },
    { id: 'undated' }
  ]);
  assert.deepEqual(agenda.today(input, date).map(item => item.id), ['weekly', 'evening']);
  assert.deepEqual(agenda.today(input, new Date(tomorrow)).map(item => item.id), ['postponed', 'tomorrow']);
});

test('local midnight and focus after sleep refresh once, then pagehide stops the clock', () => {
  let now = new Date(2026, 11, 31, 23, 59, 59, 800);
  const events = new Map();
  let pending;
  const agenda = load({
    Date: class extends Date {
      constructor(...args) { super(...(args.length ? args : [now.getTime()])); }
    },
    window: {
      addEventListener: (name, callback) => events.set(name, callback),
      removeEventListener: name => events.delete(name)
    },
    setTimeout(callback, ms) {
      assert.equal(pending, undefined);
      pending = { callback, ms };
      return pending;
    },
    clearTimeout(id) { if (id === pending) pending = undefined; }
  });
  const priorDays = [];
  agenda.watchDay(previous => priorDays.push(previous.getDate()));
  assert.ok(pending.ms >= 200 && pending.ms < 1000);
  now = new Date(now.getTime() + pending.ms);
  pending.callback();
  events.get('focus')();
  assert.deepEqual(priorDays, [31]);
  now = new Date(2027, 0, 3, 10);
  events.get('focus')();
  assert.deepEqual(priorDays, [31, 1]);
  events.get('pagehide')();
  assert.equal(pending, undefined);
  assert.equal(events.has('focus'), false);
});
