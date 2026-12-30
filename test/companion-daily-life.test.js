'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createChatPromptContext } = require('../src/chat/chat-prompt-context');
const { createChatRequestLifecycle } = require('../src/chat/chat-request-lifecycle');
const { createContactService } = require('../src/life/contact-service');
const { ensureMaiPlan, markAssistantCue, assistantProactiveCue } = require('../src/life/life-assistant');
const { updateTopicThreads } = require('../src/life/shared-life');
const { defaultWorldState } = require('../src/life/world-engine');
const { createPlanningService } = require('../src/life/planning-service');
const { normalizeMemoryState } = require('../src/persistence/memory-schema');
const { updateMindAfterTurn } = require('../src/life/intelligence');

const start = +new Date(2026, 11, 31, 21);
const tomorrow = hour => +new Date(2027, 0, 1, hour);
const said = '我明天上午要去面试，有点紧张。';
const turn = (topics, userText, extra = {}) => updateTopicThreads(topics, {
  userText, sourceSessionId: 'chat', now: start, ...extra
}).topics;

function prompt(memory, at, text, memoryEnabled = true, background = false, settings = {}) {
  const context = createChatPromptContext({
    getMemoryState: () => memory,
    getSettings: () => ({ deepseek: { memoryEnabled, ...settings } }),
    getDataGeneration: () => 1, isDataWritable: () => true, now: () => at
  });
  return context.renderSystemPrompt(false, [{ role: 'user', content: text }], '', '', 'chat', '', 12000, background);
}

test('morning and evening refer to the same plan and recent post, without changing memory', () => {
  const morning = +new Date(2026, 11, 11, 10);
  const evening = +new Date(2026, 11, 11, 21);
  const memory = normalizeMemoryState({ moments: [
    { content: '书签夹在蓝色封面里。', createdAt: new Date(morning).toISOString() }
  ] });
  const plan = ensureMaiPlan(memory.assistant, {}, defaultWorldState(morning), morning).plan;
  const before = structuredClone(memory);
  for (const at of [morning, evening]) {
    const result = prompt(memory, at, '你在忙什么，晚些时候打算做什么？');
    const world = result.sections.find(s => s.name === 'world_state').text;
    assert.ok(world.includes(defaultWorldState(at).currentLabel));
    assert.ok(world.includes(plan.personalPlan));
    assert.match(world, /"发表时间":"今天 .*书签夹在蓝色封面里/);
    const revisit = prompt(memory, at, '你早上说的晚上安排还记得吗？今天的动态里写了什么？');
    const answer = revisit.sections.find(s => s.name === 'daily_life_answer').text;
    assert.ok(answer.includes('此刻地点是' + defaultWorldState(at).location));
    assert.match(answer, at === morning ? /10:00/ : /21:00/);
    assert.doesNotMatch(revisit.text, /今天的安排（只在问到时提一件/);
    const focused = prompt(memory, at, '你现在在哪儿？今晚打算做什么？');
    assert.match(focused.text, /今晚的安排/);
    assert.ok(focused.text.includes(plan.personalPlan));
  }
  const midnight = +new Date(2026,11,12,0,5);
  assert.match(prompt(memory, midnight, '昨天的动态呢？').text, /"发表时间":"昨天 .*书签夹在蓝色封面里/);
  assert.deepEqual(memory, before);
  assert.doesNotMatch(prompt(memory, morning, '你在忙什么？', false).text, /书签夹在蓝色封面里/);
  assert.doesNotMatch(prompt(memory, morning, '帮我算一道题').text, /书签夹在蓝色封面里/);
  assert.doesNotMatch(prompt(memory, morning, '麻衣，帮我计划一下今晚的工作').text, /本轮问到麻衣今晚的安排/);
});

test('when someone shares how they feel, incidental props and plans do not become their experiences', () => {
  const at = +new Date(2026, 11, 29, 21, 15);
  const memory = normalizeMemoryState({ moments: [
    {content: '在看一本蓝色封面的书', createdAt:new Date(at - 60000).toISOString()}
  ] });
  const world = text => prompt(memory, at, text).sections.find(s => s.name === 'world_state')?.text;
  const context = world('我明天上午要去面试，有点紧张。');
  assert.doesNotMatch(context, /温热的饮料|今天的安排|蓝色封面/);
  assert.match(context, /看不到他此刻的表情/);
  assert.match(world('我今天好累，麻衣你在忙什么呢？'), /蓝色封面/);
  assert.match(world('明天面试很紧张，帮我练习一下'), /现在/);
});

test('questions about Mai do not turn into user plans or invisible pending questions', () => {
  const text = '麻衣，你现在在哪儿？今晚打算做什么？';
  const reply = { content: '我在片场。', mind: { pendingQuestion: '你呢？' } };
  const candidates = [{ title: '今晚的打算', summary: '你的计划', evidence: '今晚打算做什么？', pendingQuestion: '你呢？' }];
  assert.deepEqual(turn([], text, { reply, candidates }), []);
  assert.equal(updateMindAfterTurn({}, { userMessage: text, reply }).pendingQuestion, '');
});

test('one future thread survives ordinary chat, an unrelated model question and restart', () => {
  const original = turn([], said, {
    reply: { mind: { topic: '明天的面试', pendingQuestion: '哪部分最紧张？' } },
    candidates: [{ title: '面试', summary: '关注面试', evidence: '我明天上午要去面试', pendingQuestion: '准备了吗？' }]
  });
  assert.equal(original.length, 1);
  assert.equal(original[0].evidence, said);
  assert.ok(original[0].nextFollowUpAt >= tomorrow(12));
  assert.ok(original[0].nextFollowUpAt < tomorrow(18));
  const chatted = turn(original, '在听音乐。', { now: start + 60000, reply: { mind: { pendingQuestion: '好听吗？' } } });
  const memory = normalizeMemoryState(JSON.parse(JSON.stringify({ topicThreads: chatted })));
  assert.equal(memory.lifeItems.length, 0);
  assert.equal(memory.topicThreads.find(t => t.id === original[0].id).nextFollowUpAt, original[0].nextFollowUpAt);
  assert.doesNotMatch(prompt(memory, tomorrow(9), '早呀').text, /面试/);
  assert.match(prompt(memory, tomorrow(9), '面试之前好紧张').text, /面试/);
  assert.doesNotMatch(prompt(memory, tomorrow(15), '你好', false).text, /面试/);
});

test('specific outcome or stop request closes a future thread, a question or quoted plan never schedules one', () => {
  const [topic] = turn([], said);
  assert.ok(topic);
  for (const text of ['面试取消了', '面试已经结束了', '面试通过了', '面试的事别再问了', '不要再提了']) {
    const [closed] = turn([topic], text, { now: tomorrow(11) });
    assert.ok(['paused','resolved'].includes(closed.status), text);
    assert.equal(closed.nextFollowUpAt, 0);
  }
  const updated = turn([topic], '我的面试改到后天下午了。', { now: start + 60000 });
  assert.equal(updated.filter(t => t.nextFollowUpAt).length, 1);
  assert.ok(updated.find(t => t.nextFollowUpAt).nextFollowUpAt > tomorrow(23));
  for (const text of ['我明天去吃饭', '明天有面试吗？', '要是我明天去面试就好了', '我明天不去面试了',
    '我明天要去面试，别再问了', '小林明天去面试', '我朋友明天考试', '举例说“我明天去面试”', '我明天要面试，密码是123']) {
    assert.equal(turn([], text).length, 0, text);
  }
  assert.equal(turn([], said, { memoryEnabled: false }).length, 0);
  assert.equal(turn([], '', { reply: { mind: { pendingQuestion: '还好吗？' } } }).length, 0);
});

test('casual future plans cannot become calendar entries via a model-invented time', () => {
  const memory = { lifeItems: [] };
  const service = createPlanningService({
    getMemoryState: () => memory, makeLocalId: () => 'item',
    chatPromptContext: { publicLifeItems: () => memory.lifeItems },
    memoryLooksSensitive: () => false, publicLifeState: () => ({})
  });
  const add = text => service.mergeCommitments([{
    title: '面试', evidence: text, dueAt: new Date(Date.now() + 86400000).toISOString()
  }], { sourceText: text, save: false, notify: false }).changed;
  assert.equal(add(said), false);
  assert.equal(add('明天想去喝咖啡'), false);
  assert.equal(add('不用提醒我明天上午的面试'), false);
  assert.equal(add('请提醒我明天上午九点去面试'), true);
  assert.equal(memory.lifeItems.length, 1);
});

test('assistant plan reads and cue delivery preserve promise deduplication', () => {
  const now = tomorrow(15);
  const lifeItems = [{ id: 'item', title: '交报告', dueAt: new Date(now - 60000).toISOString(), source: 'conversation' }];
  const state = normalizeMemoryState({ lifeItems }).assistant;
  const cue = assistantProactiveCue(state, { lifeItems }, now);
  const saved = markAssistantCue(state, cue, now);
  const plan = ensureMaiPlan(saved, {}, defaultWorldState(now), now).state;
  assert.equal(plan.promises[0].followUpCount, 1);
  assert.equal(assistantProactiveCue(plan, { lifeItems }, now + 60000), null);
});

function harness(t, at) {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: at });
  const session = { id: 'chat', messages: [] };
  const memory = normalizeMemoryState({ topicThreads: turn([], said) });
  const settings = {
    deepseek: { memoryEnabled: true, proactiveGreetingEnabled: true },
    assistant: { morningEnabled: false, eveningEnabled: false }
  };
  const sent = [];
  let model;
  const service = createContactService({
    getSettings: () => settings, getMemoryState: () => memory,
    isQuitting: () => false, productDataWritesAllowed: () => true,
    proactivePolicy: () => ({ intervalMinutes: 45, dailyLimit: 2 }),
    appStartedAt: start, MAX_TOPIC_CONTEXT: 3,
    ensureActiveSession: () => session, publicSessionMessages: () => [],
    chatRequestLifecycle: createChatRequestLifecycle(),
    conversationState: { getSession: () => session, assertCanAppendTurn() {} },
    modelGateway: { configured: () => Boolean(model) },
    createLlmDiagnostic: () => ({}), requestChatReply: (...args) => model(...args),
    appendProactiveHistory: reply => { sent.push(reply.content); return session; },
    getChatWindow: () => null, getMainWindow: () => null, saveMemory() {}, saveSettings() {}
  });
  t.after(() => service.stopContactTimers());
  async function check() {
    service.scheduleProactiveGreeting(false, 1000);
    t.mock.timers.tick(1000);
    await new Promise(resolve => setImmediate(resolve));
  }
  return { service, memory, settings, sent, check, useModel(fn) { model = fn; } };
}

test('a due personal event takes priority over a generic greeting, at most once', async t => {
  const h = harness(t, tomorrow(15));
  await h.check();
  assert.equal(h.sent.length, 1);
  assert.match(h.sent[0], /面试/);
  assert.equal(h.memory.topicThreads[0].followUpCount, 1);
  await h.check();
  assert.equal(h.sent.filter(text => /面试/.test(text)).length, 1);
  for (const content of ['那个面试了吗？', '面试做完了吗？', '面试感觉怎么样？最近还好吗。', '面试结束了，现在感觉怎么样？', '面试准备好了吗？', '{"reply":"面试怎么样？"}', '面试怎么样？' + '。'.repeat(50)]) {
    h.memory.topicThreads = turn([], said);
    h.useModel(async () => ({ content }));
    await h.check();
    assert.equal(h.sent.at(-1), '你说的面试，后来怎么样了？');
  }
  h.memory.topicThreads = turn([], said);
  h.useModel(async () => ({ content: '还惦记着你说的面试呢。感觉怎么样？' }));
  await h.check();
  assert.equal(h.sent.at(-1), '还惦记着你说的面试呢。感觉怎么样？');
});

test('a user returning and being asked in ordinary chat consumes just the same one-time follow-up', () => {
  const [event] = turn([], said);
  const memory = normalizeMemoryState({ topicThreads: [event] });
  assert.match(prompt(memory, tomorrow(15), '我回来了').text, /面试/);
  assert.doesNotMatch(prompt(memory, tomorrow(15), '继续看这段代码').text, /面试/);
  for (const settings of [{ proactiveGreetingEnabled: false }, { quietUntil: tomorrow(20) }]) {
    assert.doesNotMatch(prompt(memory, tomorrow(15), '我回来了', true, false, settings).text, /面试/);
    assert.match(prompt(memory, tomorrow(15), '还记得我说的面试吗', true, false, settings).text, /面试/);
  }
  memory.facts = [{ text: said, quietUntil: tomorrow(23) }];
  assert.doesNotMatch(prompt(memory, tomorrow(15), '我回来了').sections.find(s => s.name === 'topic_threads')?.text || '', /面试/);
  memory.facts = [];
  assert.doesNotMatch(prompt(memory, tomorrow(15) + 36 * 3600000, '我回来了').text, /面试/);
  const [asked] = turn([event], '我回来了', { now: tomorrow(15), reply: { content: '面试感觉怎么样？' } });
  assert.equal(asked.followUpCount, 1);
  assert.equal(asked.nextFollowUpAt, 0);
});

test('an automatic message uses the event date, ignores stale relative dates, and asks only once after a move', async t => {
  const h = harness(t, tomorrow(15));
  h.memory.topicThreads.push({ ...h.memory.topicThreads[0], id: 'old', status: 'resolved', nextFollowUpAt: 0 });
  let input;
  h.useModel(async (messages, options) => {
    input = { messages, options };
    return { content: '你明天面试准备好了吗？' };
  });
  await h.check();
  assert.equal(input.options.structured, false);
  assert.match(input.messages.at(-1).content, /2027-01-01/);
  assert.doesNotMatch(input.messages.at(-1).content, /明天/);
  assert.deepEqual(h.sent, ['你说的面试，后来怎么样了？']);
  await h.check();
  assert.equal(h.sent.filter(text => /面试/.test(text)).length, 1);
});

test('a due topic cannot bypass silence, daily limit, memory visibility, pause or opt-out', async t => {
  const h = harness(t, tomorrow(15));
  h.memory.mind.lastUserMessageAt = Date.now();
  await h.check();
  assert.deepEqual(h.sent, []);
  h.memory.mind.lastUserMessageAt = start;
  Object.assign(h.memory.mind, { dailyProactiveCount: 2, dailyProactiveDate: '2027-01-01' });
  await h.check();
  assert.deepEqual(h.sent, []);
  h.memory.mind.dailyProactiveCount = 0;
  h.settings.deepseek.quietUntil = Date.now() + 60000;
  await h.check();
  assert.deepEqual(h.sent, []);
  h.settings.deepseek.quietUntil = 0;
  h.settings.deepseek.memoryEnabled = false;
  await h.check();
  h.settings.deepseek.memoryEnabled = true;
  h.memory.facts = [{ text: said, quietUntil: Date.now() + 60000 }];
  await h.check();
  h.memory.facts = [];
  h.memory.topicThreads[0].status = 'paused';
  await h.check();
  assert.ok(h.sent.every(text => !text.includes('面试')));
  assert.equal(h.memory.topicThreads[0].followUpCount, 0);
});

test('turning off contact or pausing a topic during generation prevents delivery', async t => {
  const h = harness(t, tomorrow(15));
  h.useModel(async () => {
    h.settings.deepseek.proactiveGreetingEnabled = false;
    return { content: '面试还顺利吗？' };
  });
  await h.check();
  h.settings.deepseek.proactiveGreetingEnabled = true;
  h.useModel(async () => {
    h.memory.topicThreads[0].status = 'paused';
    return { content: '面试还顺利吗？' };
  });
  await h.check();
  assert.deepEqual(h.sent, []);
});
