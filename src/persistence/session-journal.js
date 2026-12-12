'use strict';

const fs = require('node:fs');
const crypto = require('node:crypto');
const { writeFileAtomic, ensureFileBackup } = require('./json-persistence');

const digest = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
const filename = source => source + '.sessions.sqlite';

// 保持会话顺序，避免依赖旧版本的会话 ID 唯一性。第 0 行是除 sessions 外的状态。
function serialize(memory) {
  return [JSON.stringify({ ...memory, sessions: [] }), ...memory.sessions.map(session => JSON.stringify(session))];
}

function deserialize(rows) {
  return { ...JSON.parse(rows[0]), sessions: rows.slice(1).map(row => JSON.parse(row)) };
}

function checksum(hashes) {
  return digest(hashes.join(''));
}

function open(file) {
  const { DatabaseSync } = require('node:sqlite');
  const db = new DatabaseSync(file);
  try {
    db.exec('PRAGMA trusted_schema=OFF; PRAGMA synchronous=FULL; PRAGMA secure_delete=ON; PRAGMA journal_mode=DELETE');
    return db;
  } catch (error) { db.close(); throw error; }
}

function read(db) {
  const { base, fingerprint } = db.prepare('SELECT base, fingerprint FROM meta WHERE version=1').get();
  const rows = db.prepare('SELECT value FROM snapshots ORDER BY position').all().map(row => row.value);
  if (!rows.length || checksum(rows.map(digest)) !== fingerprint) throw new Error('聊天事务校验失败，已保留文件。');
  return { base, rows };
}

// JSON 替换和 SQLite 删除之间断电也可重入。发现外部修改时不猜测哪份更新。
function checkpoint(source) {
  const file = filename(source);
  if (!fs.existsSync(file)) return;
  const db = open(file);
  let record;
  try {
    if (db.prepare('PRAGMA quick_check').get().quick_check !== 'ok') throw new Error('聊天事务库损坏，已保留原件。');
    record = read(db);
  } finally { db.close(); }
  const bytes = Buffer.from(JSON.stringify(deserialize(record.rows), null, 2));
  const current = digest(fs.readFileSync(source));
  if (current !== digest(bytes)) {
    if (current !== record.base) throw new Error('聊天快照与未合并的事务版本冲突，已保留两个文件。');
    writeFileAtomic(source, bytes);
  }
  fs.unlinkSync(file);
}

function createSessionJournal(source) {
  const file = filename(source);
  if (fs.existsSync(file)) throw new Error('存在待恢复的聊天事务。');
  const backup = source + '.before-sqlite.backup.json';
  if (!fs.existsSync(backup)) ensureFileBackup(source, backup);
  JSON.parse(fs.readFileSync(backup, 'utf8'));
  const base = digest(fs.readFileSync(source));
  const temp = file + '.' + crypto.randomUUID() + '.tmp';
  let previous = [], hashes = [];
  let db;
  function save(memory) {
    const rows = serialize(memory);
    const changed = [];
    rows.forEach((row, i) => { if (row !== previous[i]) changed.push(i); });
    if (!changed.length && previous.length === rows.length) return;
    const nextHashes = rows.map((row, i) => row === previous[i] ? hashes[i] : digest(row));
    const first = !previous.length;
    if (!first && !db) db = open(file);
    if (first) db = open(temp);
    try {
      db.exec('BEGIN IMMEDIATE');
      if (first) db.exec('CREATE TABLE snapshots(position INTEGER PRIMARY KEY,value TEXT NOT NULL); CREATE TABLE meta(version INTEGER PRIMARY KEY,base TEXT,fingerprint TEXT)');
      const replace = db.prepare('INSERT OR REPLACE INTO snapshots VALUES (?,?)');
      for (const i of changed) replace.run(i, rows[i]);
      db.prepare('DELETE FROM snapshots WHERE position >= ?').run(rows.length);
      db.prepare('INSERT OR REPLACE INTO meta VALUES (1,?,?)').run(base, checksum(nextHashes));
      if (first) {
        const stored = read(db);
        if (stored.base !== base || stored.rows.length !== rows.length || rows.some((row,i) => row !== stored.rows[i])) {
          throw new Error('聊天迁移回读失败。');
        }
      }
      db.exec('COMMIT');
      if (first) {
        db.close();
        db = null;
        fs.renameSync(temp, file);
      }
      previous = rows;
      hashes = nextHashes;
    } catch (error) {
      try { db?.exec('ROLLBACK'); } catch {}
      db?.close();
      db = null;
      if (first) fs.rmSync(temp, { force: true });
      throw error;
    }
  }
  function close() { db?.close(); db = null; }
  return { save, close, rollback: () => previous.length ? deserialize(previous) : null };
}

module.exports = { checkpoint, createSessionJournal };
