'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createChatTurnCoordinator } = require('../src/renderer/chat/chat-turn-coordinator');
const { replyParts, userParts, separator } = require('../src/renderer/chat/reply-reveal');
const { normalizeStoredMessage } = require('../src/chat/session-record');
const { trimMessagesToTokenBudget } = require('../src/memory/context-engine');

test('ordinary newlines survive grouping, prompt trimming and saved history without inventing extra user turns', () => {
  const parts = ['下班了', '刚才路上\n碰到一只猫', '特别小'];
  const [message] = trimMessagesToTokenBudget([{ role: 'user', content: parts.join(separator) }]);
  const stored = normalizeStoredMessage(JSON.parse(JSON.stringify(message)));
  assert.deepEqual(userParts(stored.content), parts);
  assert.deepEqual(userParts(parts[1]), [parts[1]]);
  const many = '一段'.repeat(2) + separator.repeat(10000) + '最后的字';
  assert.deepEqual(userParts(many), [many]);
});

test('short replies prefer paragraphs, then complete sentences and keep a maximum of three bubbles', () => {
  assert.deepEqual(replyParts('我在。'), ['我在。']);
  assert.deepEqual(replyParts('我在。\r\n\r\n慢慢来。不赶时间。'), ['我在。', '慢慢来。不赶时间。']);
  assert.deepEqual(replyParts('下雨了吗？带伞了没？'), ['下雨了吗？', '带伞了没？']);
  const text = '真的？！给我看看。好可爱啊。它叫什么名字？';
  assert.deepEqual(replyParts(text), ['真的？！', '给我看看。', '好可爱啊。它叫什么名字？']);
  assert.equal(replyParts(text).join(''), text);
});

test('long prose, code, literal copies, quotations and structured lists stay intact', () => {
  for (const text of [
    '那天很晚了。'.repeat(70), '运行一下。\n```js\nconsole.log("你好");\n```',
    '代码如下。\nconst value = { name: "晚安" };', '她说“别急。路上小心。”',
    '第一天\n第二天\n第三天\n第四天', '要带的东西\n1. 雨伞\n2. 钥匙', '图片\nhttps://example.org/a?b=c',
    '姓名：小明\n班级：二班', '12.80 kg\n20.01 kg'
  ]) assert.deepEqual(replyParts(text), [text]);
  const copy = '今天有雨。\n注意安全。';
  for (const prompt of ['逐字抄录', '请识别上面的文字', '原样返回', '转写一下', '翻译这几行', '帮我写代码']) {
    assert.deepEqual(replyParts(copy, prompt), [copy]);
  }
});

function collectingTurn(t, overrides = {}) {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: 100000 });
  const calls = [];
  const coordinator = createChatTurnCoordinator({
    api: { cancelChatRequest: session => { calls.push(['cancel', session]); return { cancelled: true }; } }
  });
  t.after(() => coordinator.dispose());
  coordinator.applyChatState({ activeSessionId: 'one' });
  const parts = ['第一句'];
  const turn = coordinator.beginTurn({
    append: text => { parts.push(text); return true; },
    restoreDraft: () => calls.push(['draft', ...parts]),
    removeOptimistic: () => calls.push(['remove'])
  });
  const done = coordinator.runTurn(turn, {
    send: handle => { calls.push(['send', handle.sessionId, ...parts]); return overrides.send?.(); },
    onReply: (_, handle) => calls.push(['reply', handle.sessionId, handle.isCurrent()]),
    onError: () => calls.push(['error'])
  });
  return { coordinator, done, calls };
}

test('a pause after the last message submits one turn and follows a committed segment without reloading', async t => {
  const { coordinator, done, calls } = collectingTurn(t, { send: () => ({ previousSessionId: 'one', sessionId: 'two' }) });
  const originalView = coordinator.getState();
  assert.equal(originalView.collecting, true);
  t.mock.timers.tick(1000);
  assert.equal(coordinator.appendToTurn('第二句'), true);
  t.mock.timers.tick(1000);
  assert.equal(coordinator.appendToTurn('第三句'), true);
  t.mock.timers.tick(1399);
  assert.equal(coordinator.getState().collecting, true);
  assert.deepEqual(calls, []);
  t.mock.timers.tick(1);
  assert.equal(coordinator.appendToTurn('下一句'), false);
  await done;
  assert.deepEqual(calls, [['send', 'one', '第一句', '第二句', '第三句'], ['reply', 'two', true]]);
  const current = coordinator.getState();
  assert.equal(current.viewGeneration, originalView.viewGeneration);
  assert.equal(current.sessionId, 'two');
  assert.equal(current.busy, false);
  assert.equal(coordinator.followSession('one', 'stale'), false);
});

test('the collection deadline is bounded, including when a proactive message rolls over the segment', async t => {
  const { coordinator, done, calls } = collectingTurn(t);
  assert.equal(coordinator.followSession('one', 'next'), true);
  for (let i = 1; i <= 4; i++) {
    t.mock.timers.tick(1000);
    assert.equal(coordinator.appendToTurn(String(i)), true);
  }
  t.mock.timers.tick(1000);
  await done;
  assert.deepEqual(calls, [['send', 'next', '第一句', '1', '2', '3', '4'], ['reply', 'next', true]]);
});

for (const action of ['cancel', 'reload', 'dispose']) {
  test(action + ' during collection clears timers without sending or cancelling another Main request', async t => {
    const { coordinator, done, calls } = collectingTurn(t);
    coordinator.appendToTurn('第二句');
    if (action === 'cancel') assert.equal((await coordinator.cancelCurrentTurn()).beforeSend, true);
    if (action === 'reload') coordinator.applyChatState({ activeSessionId: 'other' });
    if (action === 'dispose') coordinator.dispose();
    t.mock.timers.tick(10000);
    assert.equal(await done, null);
    assert.equal(coordinator.getState().busy, false);
    assert.deepEqual(calls, action === 'dispose' ? [['remove']] : [['remove'], ['draft', '第一句', '第二句']]);
  });
}

test('failed grouped sends restore the entire draft once and leave the next send explicit', async t => {
  const { coordinator, calls, done } = collectingTurn(t, { send: () => { throw new Error('offline'); } });
  coordinator.appendToTurn('第二句');
  t.mock.timers.tick(5000);
  await done;
  t.mock.timers.tick(5000);
  assert.deepEqual(calls, [['send', 'one', '第一句', '第二句'], ['remove'], ['draft', '第一句', '第二句'], ['error']]);
  assert.equal(coordinator.getState().busy, false);
});

test('unconfirmed cancellation refreshes the full timeline without duplicating the submitted draft', async t => {
  const state = { activeSessionId: 'new', messages: [{ sessionId: 'previous' }, { sessionId: 'new' }] };
  const coordinator = createChatTurnCoordinator({
    api: { cancelChatRequest: async () => ({ cancelled: false }) },
    readChatState: async () => state,
    onApplyChatState: result => assert.equal(result, state)
  });
  t.after(() => coordinator.dispose());
  coordinator.applyChatState({ activeSessionId: 'previous' }, () => {});
  coordinator.beginTurn({ restoreDraft: () => assert.fail('a committed turn must not be retried') });
  assert.equal((await coordinator.cancelCurrentTurn()).cancelled, false);
  assert.equal(coordinator.getState().sessionId, 'new');
  assert.equal(coordinator.getState().busy, false);
});
