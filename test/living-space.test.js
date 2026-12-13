'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { publicSpace, mutate, monthReel, normalizeSpace } = require('../src/life/living-space');
const { normalizeMemoryState } = require('../src/persistence/memory-schema');
const { registerLivingIpc } = require('../src/life/living-ipc');
const now = new Date(2026, 11, 12, 23, 59);
const tomorrow = new Date(2026, 11, 13, 0, 0);

test('dated mail survives normalization and reaches the renderer only after delivery and explicit open', () => {
  const memory = normalizeMemoryState({});
  for (const day of ['2026-12-12', '2026-12-32', '2027-02-29']) {
    assert.throws(() => mutate(memory, { action: 'write', day, body: 'private' }, now));
  }
  mutate(memory, { action: 'write', day: '2026-12-13', body: 'private' }, now);
  const restored = normalizeMemoryState(JSON.parse(JSON.stringify(memory)));
  const { id } = restored.livingSpace.letters[0];
  assert.throws(() => mutate(restored, { action: 'open', id }, now));
  assert.equal(publicSpace(restored, now).letters[0].due, false);
  assert.equal(publicSpace(restored, tomorrow).letters[0].due, true);
  assert.equal(publicSpace(restored, tomorrow).letters[0].body, undefined);
  mutate(restored, { action: 'open', id }, tomorrow);
  assert.equal(publicSpace(restored, tomorrow).letters[0].body, 'private');
  assert.ok(!JSON.stringify(monthReel(restored, '2026-12')).includes('private'));
  mutate(restored, { action: 'delete', id }, tomorrow);
  assert.equal(restored.livingSpace.letters.length, 0);
  assert.throws(() => normalizeSpace({ letters: [{}], hearts: [] }));
});

test('hearts are idempotent and constrained to existing moments', () => {
  const memory = { moments: [{ id: 'post' }] };
  const input = { action: 'heart', id: 'post', liked: true };
  mutate(memory, input);
  mutate(memory, input);
  assert.deepEqual(memory.livingSpace.hearts, ['post']);
  mutate(memory, { ...input, liked: false });
  assert.deepEqual(memory.livingSpace.hearts, []);
  assert.throws(() => mutate(memory, { ...input, id: 'other' }));
});

test('reel counts local days, skips attachment turns, unpinned episodes and cancelled sessions', () => {
  const stamp = now.toISOString();
  const user = { role: 'user', content: 'private', createdAt: stamp };
  const memory = {
    sessions: [
      { messages: [user, user, { ...user, createdAt: tomorrow.toISOString(), contextSource: 'workspace' }] }
    ],
    assistant: {
      focusSessions: [
        { status: 'completed', label: '阅读', startedAt: stamp, actualMinutes: 21 },
        { status: 'cancelled', startedAt: stamp, actualMinutes: 12 }
      ]
    },
    episodes: [
      { title: '留念', summary: '一次旅行', pinned: true, createdAt: stamp },
      { title: 'private', createdAt: stamp }
    ],
    projects: [{ title: '读书', status: 'completed', updatedAt: stamp }]
  };
  assert.equal(publicSpace(memory, tomorrow).days, 2);
  assert.deepEqual(monthReel(memory, '2026-12'), {
    days: 1,
    minutes: 21,
    first: '阅读',
    highlights: [{ title: '留念', text: '一次旅行', day: '2026-12-12' }],
    completed: ['读书']
  });
  assert.equal(monthReel(memory, '2026-11').days, 0);
  assert.throws(() => monthReel(memory, '2026-13'));
});

test('living IPC rejects other frames, stale weather, invalid exports and overwrites', async (t) => {
  const handlers = {};
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'mai-living-test-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const filePath = path.join(root, 'test.webm');
  const weather = { description: '小雨', stale: true };
  registerLivingIpc({
    ipcMain: {
      handle: (key, fn) => {
        handlers[key] = fn;
      }
    },
    isChatSender: (sender) => sender === 1,
    publicLifeState: () => ({ weatherEnabled: true, weather }),
    getPolicy: () => ({ limited: true }),
    getChatWindow: () => ({}),
    dialog: { showSaveDialog: async () => ({ filePath }) }
  });
  for (const fn of Object.values(handlers)) assert.throws(() => fn(2));
  assert.equal(handlers['living:scene'](1).weather, '');
  weather.stale = false;
  assert.equal(handlers['living:scene'](1).weather, '小雨');
  const bytes = new Uint8Array(48);
  await assert.rejects(handlers['living:export'](1, bytes));
  bytes.set([0x1a, 0x45, 0xdf, 0xa3]);
  assert.equal(await handlers['living:export'](1, bytes), true);
  await assert.rejects(handlers['living:export'](1, bytes), { code: 'EEXIST' });
});

test('annual reel excludes attachments and keepsakes follow remaining records', () => {
  const memory = {
    sessions: [
      {
        messages: ['2024-04-01', '2025-03-03', '2025-06-01'].map((day) => ({
          role: 'user',
          createdAt: day + 'T12:00:00'
        }))
      }
    ],
    episodes: [],
    projects: [],
    assistant: {
      focusSessions: [{ startedAt: '2025-02-11T12:00:00', actualMinutes: 25, status: 'completed' }]
    }
  };
  memory.sessions[0].messages.push({
    role: 'user',
    contextSource: 'attachment',
    createdAt: '2025-09-02T12:00:00'
  });
  const result = monthReel(memory, '2025');
  assert.deepEqual(result.months, ['03', '06']);
  assert.equal(result.days, 2);
  assert.equal(result.minutes, 25);
  assert.equal(publicSpace(memory, new Date('2026-02-01')).keepsakes.bookmark, '2025-02-11');
  memory.assistant.focusSessions = [];
  assert.equal(publicSpace(memory).keepsakes.bookmark, undefined);
  assert.throws(() => monthReel(memory, '202'));
});
