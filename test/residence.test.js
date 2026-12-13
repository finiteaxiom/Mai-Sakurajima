'use strict';
const test = require('node:test'),
  assert = require('node:assert/strict');
const fs = require('node:fs'),
  path = require('node:path'),
  os = require('node:os');
const { createResidence } = require('../src/life/residence');
const { createBackupBundle, validateBackupBundle } = require('../src/persistence/backup-engine');
const { restoreBackupFile } = require('../src/persistence/backup-restore');
function fixture(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'mai-residence-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const now = new Date(2026, 3, 10, 14),
    memory = { sessions: [] };
  const open = () =>
    createResidence(
      root,
      () => memory,
      () => {},
      () => new Date(now),
      () => 0
    );
  return { open, now, memory, root, home: open() };
}
test('home counts awake minutes only, persists books, delivers once, and waters on different days', (t) => {
  const { open, now, home } = fixture(t);
  home.tick();
  home.act({ action: 'parcel' });
  assert.throws(() => home.act({ action: 'parcel' }));
  home.act({ action: 'activity', id: 'read' });
  now.setMinutes(2);
  home.tick();
  assert.equal(home.read().page, 3);
  home.act({ action: 'plant', seed: 'mint' });
  home.act({ action: 'water' });
  assert.throws(() => home.act({ action: 'water' }));
  home.tick({ away: true });
  now.setHours(16);
  home.tick();
  assert.ok(home.read().note);
  home.act({ action: 'dismiss' });
  home.act({ action: 'decor', key: 'place', value: 'cafe' });
  home.act({ action: 'movie', playing: true });
  assert.equal(home.read().activity, 'movie');
  const next = open();
  assert.notEqual(next.read().activity, 'movie');
  assert.equal(next.read().page, 3);
  assert.equal(next.read().decor.place, 'cafe');
  for (let i = 11; i <= 13; i++) {
    now.setDate(i);
    now.setHours(18);
    next.tick();
  }
  assert.equal(next.read().stage, 4);
  assert.equal(next.read().watered, true);
  assert.equal(next.read().delivery, '');
  next.markOccasions([{ day: '2026-04-13' }]);
  assert.equal(next.read().delivery, '2026-04-13');
  assert.equal(next.context('普通消息'), '');
  assert.match(next.context('读到第几页了'), /第3页/);
  assert.throws(() => next.act({ action: 'decor', key: 'place', value: 'outside' }));
});
test('late changes refresh only automatic entries, including after restart', (t) => {
  const { home, open, now, memory } = fixture(t),
    j = home.journal;
  j.run({ action: 'switch', enabled: true });
  now.setHours(21);
  memory.sessions = [{ messages: [{ role: 'user', createdAt: now.toISOString(), content: 'secret' }] }];
  j.tick();
  assert.equal(j.run().text, '今天我们聊过天。');
  memory.projects = [{ title: '阅读', status: 'completed', updatedAt: now.toISOString() }];
  j.tick();
  assert.match(j.run().text, /阅读/);
  j.run({ action: 'save', text: '自己写的' });
  const k = open().journal;
  k.tick();
  assert.equal(k.run().text, '自己写的');
  k.run({ action: 'delete' });
  k.tick();
  assert.equal(k.run().text, '');
});
test('complete backup restores both stores atomically and keeps them for legacy bundles', (t) => {
  const { root, home, open } = fixture(t);
  home.act({ action: 'plant', seed: 'cosmos' });
  home.journal.run({ action: 'save', text: '旧日记' });
  const file = path.join(root, 'backup.json'),
    values = home.snapshot();
  const item = (k) => path.join(root, k + '.json');
  function restore(residence) {
    const bundle = createBackupBundle({ residence });
    assert.ok(validateBackupBundle(bundle).ok);
    fs.writeFileSync(file, JSON.stringify(bundle));
    return restoreBackupFile(file, {
      userDataDirectory: root,
      residence: home,
      paths: {
        memory: item('memory'),
        settings: item('settings'),
        knowledge: item('knowledge'),
        work: item('work'),
        wallpaper: item('wallpaper'),
        avatars: { mai: item('mai'), user: item('user') }
      },
      snapshotUserDataForBackup: () => ({}),
      normalizeAppearanceSettings: (a) => a,
      beforeCommit() {},
      setProtectionState() {},
      adoptState() {},
      refreshViews: () => ({})
    });
  }
  home.journal.run({ action: 'save', text: '新日记' });
  home.act({ action: 'plant', seed: 'mint' });
  restore();
  assert.equal(open().journal.run().text, '新日记');
  assert.throws(() => restore({ ...values, home: {} }));
  assert.equal(open().read().seed, 'mint');
  restore(values);
  assert.equal(open().journal.run().text, '旧日记');
  assert.equal(home.read().seed, 'cosmos');
  assert.equal(open().read().seed, 'cosmos');
  fs.writeFileSync(home.paths.home, 'bad');
  const blocked = open();
  assert.throws(() => blocked.act({ action: 'note' }));
  assert.throws(() => blocked.prepare(values));
  assert.equal(fs.readFileSync(home.paths.home, 'utf8'), 'bad');
});
