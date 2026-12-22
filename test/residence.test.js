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
    );
  return { open, now, memory, root, home: open() };
}
test('fresh installs only persist the journal', (t) => {
  const { home } = fixture(t);
  assert.equal(home.snapshot().home, undefined);
  assert.equal(fs.existsSync(home.paths.home), false);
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
  const previous = { version: 1, first: '2026-04-10', decor: { place: 'cafe' },
    energy: 78, activity: 'read', last: 0, absent: 0, pages: 0, minutes: 0,
    gifts: [], waters: [], history: [], seed: 'cosmos' };
  fs.writeFileSync(home.paths.home, JSON.stringify(previous));
  home.journal.run({ action: 'save', text: '旧日记' });
  const file = path.join(root, 'backup.json'),
    values = open().snapshot();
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
  fs.writeFileSync(home.paths.home, JSON.stringify({...previous, seed: 'mint'}));
  restore();
  assert.equal(open().journal.run().text, '新日记');
  assert.throws(() => restore({ ...values, home: {} }));
  assert.equal(open().snapshot().home.seed, 'mint');
  restore(values);
  assert.equal(open().journal.run().text, '旧日记');
  assert.equal(home.snapshot().home.seed, 'cosmos');
  assert.equal(open().snapshot().home.seed, 'cosmos');
  fs.writeFileSync(home.paths.home, 'bad');
  const blocked = open();
  assert.throws(() => blocked.prepare(values));
  assert.equal(fs.readFileSync(home.paths.home, 'utf8'), 'bad');
});
