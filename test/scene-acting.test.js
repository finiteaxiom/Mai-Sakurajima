'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { response } = require('../src/renderer/chat/scene-acting');

test('scene replies favor the current message over a generic model tone', () => {
  assert.equal(response('station', '麻衣，我回来了', 'serious'), 'call');
  assert.equal(response('library', '今天好累', 'happy'), 'care');
  assert.equal(response('station', '你真可爱', 'shy'), 'shy');
  assert.equal(response('library', '整理一下头发', 'neutral'), 'small');
  assert.equal(response('rain', '画只兔子', 'happy'), 'story');
  assert.equal(response('station', '画只兔子', 'neutral'), 'look');
  assert.equal(response('train', '今天', 'concerned'), 'care');
});

test('every looping scene has a local animation atlas and valid tracks', () => {
  const root = path.join(__dirname, '../src/renderer/media/living');
  const scope = { window: {} };
  require('node:vm').runInNewContext(fs.readFileSync(path.join(root, 'acting/cels.js'), 'utf8'), scope);
  const sheets = scope.window.MaiCels;
  const keys = fs.readdirSync(path.join(root, 'motion')).filter(f => f.endsWith('.mp4')).map(f => f.slice(0,-4));
  assert.deepEqual(Object.keys(sheets).sort(), keys.sort());
  for (const key of keys) {
    const { tile: [w,h,cols], actions } = sheets[key];
    const buf = fs.readFileSync(path.join(root, 'acting', key + '.webp'));
    assert.equal(buf.toString('ascii', 12,16), 'VP8 ');
    assert.equal(buf.readUInt16LE(26), w * cols);
    const count = buf.readUInt16LE(28) / h * cols;
    for (const name of ['call','story','small','look','care','shy']) {
      const track = actions[name];
      assert.equal(track[0][0], track.at(-1)[0]);
      assert.ok(track.every(([id, ms]) => id >= 0 && id < count && ms > 0), key);
    }
  }
});
