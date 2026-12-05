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
});
