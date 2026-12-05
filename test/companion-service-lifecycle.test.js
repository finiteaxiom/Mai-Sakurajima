const test = require('node:test');
const assert = require('node:assert/strict');
const { createContactService } = require('../src/life/contact-service');
const { createMomentsService } = require('../src/life/moments-service');
const { createPlanningService } = require('../src/life/planning-service');

test('planning edits target the restored state even when the service predates restore', () => {
  const original = { projects: [] };
  let current = original;
  const planning = createPlanningService({
    getMemoryState: () => current,
    scheduleProactiveGreeting() {},
    saveAndBroadcastContinuity: () => current.projects
  });
  current = { projects: [] };
  const projects = planning.addProject({ title: '旅行准备' });
  assert.equal(projects[0].title, '旅行准备');
  assert.deepEqual(original.projects, []);
});

test('write protection cancels active contact and moment timers and prevents rescheduling', (t) => {
  let writable = true;
  const options = {
    getSettings: () => ({ deepseek: { proactiveGreetingEnabled: true, momentsEnabled: true } }),
    isQuitting: () => false,
    productDataWritesAllowed: () => writable
  };
  const contacts = createContactService({
    ...options,
    proactivePolicy: () => ({ intervalMinutes: 60 })
  });
  const state = { momentsMeta: { nextPostAt: Date.now() + 60000 } };
  const moments = createMomentsService({ ...options, getMemoryState: () => state });
  t.after(() => {
    contacts.stopContactTimers();
    moments.stopMomentTimer();
  });

  contacts.scheduleProactiveGreeting();
  moments.scheduleMomentPosting();
  assert.equal(contacts.hasScheduledContact(), true);
  assert.equal(moments.hasScheduledMoment(), true);
  writable = false;
  contacts.stopContactTimers();
  moments.stopMomentTimer();
  contacts.scheduleProactiveGreeting();
  moments.scheduleMomentPosting();
  assert.equal(contacts.hasScheduledContact(), false);
  assert.equal(moments.hasScheduledMoment(), false);
});
