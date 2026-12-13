'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'),
  os = require('node:os'),
  path = require('node:path');
const { createRoomJournal, keepsakeDetail } = require('../src/life/room-journal');
const { publicSpace } = require('../src/life/living-space');
const { dailyThread } = require('../src/life/season-calendar');
function fixture(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mai-notes-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const memory = {
    sessions: [
      {
        id: 's',
        messages: [{ role: 'user', id: 'm', content: '私人消息', createdAt: '2026-12-24T18:00:00' }]
      }
    ],
    livingSpace: { letters: [], hearts: [], birthday: '12-24' }
  };
  let clock = new Date('2026-12-24T20:00:00');
  function open(guard = () => {}) {
    return createRoomJournal(
      dir,
      () => memory,
      guard,
      () => clock
    );
  }
  return {
    open,
    memory,
    file: path.join(dir, 'mai-room-journal.json'),
    advance: () => {
      clock = new Date('2026-12-26T08:00:00');
    }
  };
}
test('journal is opt-in, catches up after restart and respects manual edits and deletion', (t) => {
  const f = fixture(t),
    j = f.open();
  j.tick();
  assert.equal(fs.existsSync(f.file), false);
  j.run({ action: 'switch', enabled: true });
  j.tick();
  assert.equal(j.run().text, '');
  f.advance();
  const day = '2026-12-24';
  f.open().tick();
  const saved = f.open().run({ day });
  assert.equal(saved.text, '今天我们聊过天。');
  assert.deepEqual(saved.dates, [day]);
  assert.doesNotMatch(fs.readFileSync(f.file, 'utf8'), /私人消息/);
  f.open().run({ action: 'save', day, text: '夜晚' });
  f.open().tick();
  assert.equal(f.open().run({ day }).text, '夜晚');
  f.open().run({ action: 'delete', day });
  f.open().tick();
  assert.deepEqual(f.open().run().dates, []);
  assert.throws(() => f.open().run({ day: '2026-02-30' }));
  assert.throws(() => f.open().run({ action: 'save', text: 'x'.repeat(3001) }));
});
test('journal never overwrites damaged or protected files', (t) => {
  const f = fixture(t);
  const j = f.open(() => {
    throw Error('protected');
  });
  assert.throws(() => j.run({ action: 'save', text: 'x' }), /protected/);
  assert.equal(fs.existsSync(f.file), false);
  fs.writeFileSync(f.file, 'bad');
  assert.throws(() => f.open().run({ action: 'save', text: 'x' }));
  assert.equal(fs.readFileSync(f.file, 'utf8'), 'bad');
});
test('special keepsakes link to actual messages and disappear with their source', (t) => {
  const { memory } = fixture(t),
    day = '2026-12-24';
  const items = publicSpace(memory, new Date(day + 'T23:00:00')).keepsakes;
  assert.equal(items.birthday, day);
  assert.equal(items.holiday, day);
  assert.equal(keepsakeDetail(memory, 'birthday', day).messageId, 'm');
  memory.sessions = [];
  assert.equal(keepsakeDetail(memory, 'birthday', day), null);
});
test('one reading plan spans seven calendar dates', () => {
  const chapter = Array.from({ length: 7 }, (_, i) => dailyThread(new Date(2026, 11, 7 + i, 12)));
  assert.equal(new Set(chapter.map((x) => x.detail)).size, 1);
  assert.equal(new Set(chapter.map((x) => x.activity)).size, 7);
});
