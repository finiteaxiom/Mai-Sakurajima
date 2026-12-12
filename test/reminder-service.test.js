const test = require('node:test');
const assert = require('node:assert/strict');
const { createReminderService } = require('../src/life/reminder-service');
const { defaultAssistantState } = require('../src/life/life-assistant');

test('stopping a reminder preserves its deadline and resuming delivers it only once', (t) => {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: 1000000 });
  const data = { settings: { reminder: {} }, memory: { assistant: defaultAssistantState() } };
  const notifications = [];
  const service = createReminderService({
    data,
    getTimerWindow: () => null,
    getMainWindow: () => null,
    getChatWindow: () => null,
    refreshTrayMenu() {},
    saveMemory() {},
    saveSettings() {},
    broadcastAssistantState() {},
    showPet: action => notifications.push(action),
    temporarilyRevealPet() {}
  });
  service.startReminder(1, '阅读', 'reading');
  assert.throws(() => service.startReminder(5, '第二次'), /已有计时/);
  const deadline = data.settings.reminder.endAt;
  service.stopReminderTimer();
  t.mock.timers.tick(60000);
  assert.equal(data.settings.reminder.endAt, deadline);
  assert.deepEqual(notifications, []);
  service.scheduleReminder();
  service.scheduleReminder();
  t.mock.timers.tick(1000);
  assert.deepEqual(notifications, ['jump']);
  assert.equal(data.settings.reminder.endAt, 0);
  assert.equal(data.memory.assistant.currentFocus, null);
  const { reflectOnFocus } = require('../src/life/life-assistant');
  const state = data.memory.assistant;
  const id = state.focusSessions[0].id;
  assert.throws(() => reflectOnFocus(state, id, 'a'.repeat(501)));
  assert.throws(() => reflectOnFocus(state, 'missing', 'x'));
  const saved = reflectOnFocus(state, id, ' 第一章 ');
  assert.equal(saved.focusSessions[0].reflection, '第一章');
  assert.equal(state.focusSessions[0].reflection, '');
  assert.equal(reflectOnFocus(saved, id, '').focusSessions[0].reflection, '');
});
