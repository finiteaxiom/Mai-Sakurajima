'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { ChatAttachmentGateway, MAX_CHARS, MAX_BYTES } = require('../src/chat/attachments/workspace-capability-gateway');

function fixture(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'mai-attach-'));
  const state = { path: '', sessionId: 'first' };
  const gateway = new ChatAttachmentGateway({
    selectFile: () => state.path,
    assertActiveSession(id) { assert.equal(id, state.sessionId); }
  });
  t.after(() => { gateway.clear(); fs.rmSync(root, { recursive: true, force: true }); });
  return { gateway, state, file(name, content) {
    state.path = path.join(root, name);
    fs.writeFileSync(state.path, content);
  } };
}

test('only one bounded snapshot is available to the selecting session', async t => {
  const { gateway, file, state } = fixture(t);
  file('长笔记.MD', '正文'.repeat(MAX_CHARS));
  const attachment = await gateway.select('first');
  assert.deepEqual(Object.keys(attachment).sort(), ['contentTruncated', 'id', 'name']);
  assert.equal(attachment.name, '长笔记.MD');
  assert.equal(attachment.contentTruncated, true);
  fs.writeFileSync(state.path, '替换后的文件');
  assert.throws(() => gateway.consume('other', attachment.id));
  assert.equal(gateway.consume('first', attachment.id).payload.content, require('../src/memory/context-engine').attachmentExcerpt('正文'.repeat(MAX_CHARS / 2)));
  assert.throws(() => gateway.consume('first', attachment.id));
});

test('unsafe, missing or canceled selections preserve the existing attachment', async t => {
  const { gateway, file, state } = fixture(t);
  file('original.txt', '原文');
  const original = await gateway.select('first');
  for (const [name, content] of [
    ['credentials.md', 'x'], ['notes.json', '{}'], ['notes.txt', Buffer.from([0xff])],
    ['notes.md', '-----BEGIN PRIVATE KEY-----'], ['binary.md', Buffer.from([0])], ['large.md', Buffer.alloc(MAX_BYTES + 1)]
  ]) {
    file(name, content);
    await assert.rejects(gateway.select('first'));
  }
  state.path = '';
  assert.equal(await gateway.select('first'), null);
  assert.equal(gateway.consume('first', original.id).payload.content, '原文');
});

test('image input rejects corrupt, oversized and mismatched raster files before replacing a pending note', async t => {
  const { gateway, file } = fixture(t);
  gateway.prepareImage = require('../src/chat/attachments/image-snapshot').prepareImage;
  file('keep.md', 'original');
  const original = await gateway.select('first');
  const huge = Buffer.alloc(24);
  Buffer.from('89504e470d0a1a0a','hex').copy(huge);
  huge.write('IHDR',12);
  huge.writeUInt32BE(10000,16);
  huge.writeUInt32BE(10000,20);
  for (const [name, bytes] of [['fake.jpg', Buffer.from('not a photo')], ['huge.png', huge],
    ['wrong.jpg', huge], ['oversize.png', Buffer.alloc(8 * 1024 * 1024 + 1)]]) {
    file(name, bytes);
    await assert.rejects(gateway.select('first'), /PNG|JPEG|8 MiB/);
  }
  assert.equal(gateway.consume('first', original.id).payload.content, 'original');
});

test('replacement and removal invalidate old tokens, including picker results after a switch back', async t => {
  const { gateway, file, state } = fixture(t);
  file('first.md', 'first');
  const first = await gateway.select('first');
  file('second.txt', 'second');
  const second = await gateway.select('first');
  assert.throws(() => gateway.consume('first', first.id));
  gateway.remove('first', first.id);
  gateway.remove('first', second.id);
  assert.throws(() => gateway.consume('first', second.id));
  let finish;
  gateway.selectFile = () => new Promise(resolve => { finish = resolve; });
  const late = gateway.select('first');
  gateway.clear();
  finish(state.path);
  await assert.rejects(late, /失效/);
});

test('linked files cannot be attached', async t => {
  const { gateway, file, state } = fixture(t);
  file('source.txt', 'private');
  fs.linkSync(state.path, path.join(path.dirname(state.path), 'alias.md'));
  await assert.rejects(gateway.select('first'), /链接/);
});

test('image transfer checks the name, size and session and rotates a token only once', t => {
  const { gateway } = fixture(t);
  gateway.prepareImage = () => ({ pixels: () => Buffer.from('pixels') });
  const bytes = new Uint8Array([1]);
  for (const name of ['password.png', '../file.png', 'file.gif']) {
    assert.throws(() => gateway.importImage('first', name, bytes));
  }
  assert.throws(() => gateway.importImage('first', 'a.jpg', new Uint8Array(8388609)));
  const { id } = gateway.importImage('first', 'a.png', bytes);
  let renew;
  gateway.consume('first', id, null, fn => { renew = fn; });
  assert.throws(() => gateway.consume('first', id));
  const next = renew();
  assert.notEqual(next, id);
  assert.equal(renew(), null);
  gateway.consume('first', next, null, fn => { renew = fn; });
  gateway.clear();
  assert.equal(renew(), null);
});

test('saving an image requires an explicit new destination and a still current token', async t => {
  const { gateway, file, state } = fixture(t);
  gateway.prepareImage = () => ({ pixels: () => Buffer.from('pixels') });
  const { id } = gateway.importImage('first', 'a.png', new Uint8Array([1]));
  file('existing.png', 'original');
  gateway.pickDestination = async () => state.path;
  await assert.rejects(gateway.saveRegion('first', id), /已存在/);
  assert.equal(fs.readFileSync(state.path,'utf8'), 'original');
  gateway.pickDestination = async () => { gateway.clear(); return state.path + '.png'; };
  await assert.rejects(gateway.saveRegion('first', id), /失效/);
  assert.ok(!fs.existsSync(state.path + '.png'));
});
