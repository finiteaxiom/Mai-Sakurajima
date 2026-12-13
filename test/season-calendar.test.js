'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { publicSpace, mutate } = require('../src/life/living-space');
const { normalizeMemoryState } = require('../src/persistence/memory-schema');
const { threadContext, celebrations, dailyThread, duePromise } = require('../src/life/season-calendar');
const { narrate } = require('../src/life/reel-narration');
const today = new Date(2026, 11, 12, 16, 30);
test('birthdays are opt-in, stored without year, validated and removable', () => {
  const state = normalizeMemoryState({});
  for (const value of ['13-12', '02-30', '2026-12-12', null])
    assert.throws(() => mutate(state, { action: 'birthday', value }));
  mutate(state, { action: 'birthday', value: '12-12' });
  const copy = normalizeMemoryState(JSON.parse(JSON.stringify(state)));
  assert.equal(publicSpace(copy, today).special, '生日快乐');
  mutate(copy, { action: 'birthday', value: '' });
  assert.equal(publicSpace(copy, today).special, '');
  mutate(copy, { action: 'birthday', value: '02-29' });
  assert.equal(publicSpace(copy, new Date(2028, 1, 29)).special, '生日快乐');
});
test('streak cards use distinct user days, never fabricated dates or stale duplicates', () => {
  const days = ['2026-12-10', '2026-12-11', '2026-12-12', '2026-12-12', '2026-12-13', '2026-12-06'];
  const memory = { sessions: [{ messages: days.map((x) => ({ role: 'user', createdAt: x + 'T10:00:00' })) }] };
  const info = publicSpace(memory, today);
  assert.equal(info.days, 4);
  assert.equal(info.longest, 3);
  assert.equal(info.cards.length, 1);
  assert.equal(info.cards[0].day, '2026-12-12');
  assert.deepEqual(info, publicSpace(memory, today));
  memory.sessions[0].messages.splice(1, 1);
  assert.equal(publicSpace(memory, today).cards.length, 0);
  assert.match(celebrations(new Set(['2025-12-12']), '2026-12-12').special, /周年/);
  assert.match(celebrations([], '2026-12-31').special, /跨年/);
  assert.match(celebrations([], '2026-12-25').special, /冬夜/);
});
test('recent posted experiences and open promises stay bounded to relevant requests', () => {
  const state = {
    moments: [
      { content: '刚读完小说', createdAt: today.toISOString() },
      { content: '过期内容', createdAt: '2025-11-01' }
    ],
    assistant: {
      promises: [
        { title: '旧任务', status: 'completed', dueAt: today.toISOString() },
        { title: '交作业', status: 'open', dueAt: today.toISOString() }
      ]
    }
  };
  assert.equal(threadContext(state, today, '今天看书了吗', false), '');
  assert.equal(threadContext(state, today, '介绍一下火星', true), '');
  const result = threadContext(state, today, '今天看书了吗？还有约定吗', true);
  assert.match(result, /刚读完小说/);
  assert.match(result, /交作业/);
  assert.doesNotMatch(result, /旧任务|过期内容/);
  assert.equal(duePromise(state, +today + 9 * 86400000), undefined);
  assert.equal(dailyThread(today).detail, dailyThread(new Date(2026, 11, 12, 8)).detail);
});
test('reel generation only sees selected summaries, rejects unreliable numeric prose and respects cancellation', async () => {
  const records = {
    days: 3,
    minutes: 75,
    first: '阅读',
    completed: [],
    highlights: [{ title: '读书', text: '小说' }],
    letters: ['秘密'],
    photo: '隐私'
  };
  let rawContent = '这本小说值得再读一遍。';
  const gateway = {
    configured: () => true,
    generate: async (options) => {
      assert.equal(options.background, true);
      assert.doesNotMatch(JSON.stringify(options.messages), /秘密|隐私|75/);
      return { rawContent };
    }
  };
  const controller = new AbortController();
  assert.equal(await narrate(gateway, records, controller.signal), rawContent);
  for (rawContent of ['七百五十五分钟', '755分钟', '<think>隐藏文本', ''])
    await assert.rejects(narrate(gateway, records, controller.signal));
  controller.abort();
  await assert.rejects(narrate(gateway, records, controller.signal), { name: 'AbortError' });
});
