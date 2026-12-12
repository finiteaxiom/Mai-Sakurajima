'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { checkpoint, createSessionJournal } = require('../src/persistence/session-journal');

function fixture(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mai-session-db-'));
  const file = path.join(dir, 'memory.json');
  fs.writeFileSync(file, '{"version":16}');
  const journal = createSessionJournal(file);
  t.after(() => { journal.close(); fs.rmSync(dir, { recursive: true, force: true }); });
  const data = { version: 16, sessions: [{ id:'a', messages:[{ content:'测试' }] }, { id:'b', messages:[] }], facts: [] };
  journal.save(data);
  return { file, journal, data, db: file + '.sessions.sqlite' };
}

test('SQLite session transactions recover ordered updates and preserve a verified legacy copy', t => {
  const { file, journal, data, db } = fixture(t);
  data.sessions.reverse();
  data.sessions.pop();
  data.facts.push({ evidence: '证据' });
  journal.save(data);
  assert.deepEqual(journal.rollback(), data);
  journal.close();
  checkpoint(file);
  checkpoint(file);
  assert.deepEqual(JSON.parse(fs.readFileSync(file)), data);
  assert.equal(fs.readFileSync(file+'.before-sqlite.backup.json','utf8'), '{"version":16}');
  assert.equal(fs.existsSync(db), false);
});

test('checkpoint refuses conflicting files and can resume after JSON replacement', t => {
  const { file, journal, data, db } = fixture(t);
  journal.close();
  fs.writeFileSync(file, '{}');
  assert.throws(() => checkpoint(file), /冲突/);
  assert.equal(fs.readFileSync(file,'utf8'), '{}');
  assert.ok(fs.existsSync(db));
  fs.writeFileSync(file, JSON.stringify(data,null,2));
  checkpoint(file);
  assert.equal(fs.existsSync(db), false);
});

test('damaged transaction is preserved and never replaces a valid snapshot', t => {
  const { file, journal, db } = fixture(t);
  journal.close();
  fs.writeFileSync(db, 'damaged');
  assert.throws(() => checkpoint(file));
  assert.equal(fs.readFileSync(db, 'utf8'), 'damaged');
  assert.equal(fs.readFileSync(file,'utf8'), '{"version":16}');
});
