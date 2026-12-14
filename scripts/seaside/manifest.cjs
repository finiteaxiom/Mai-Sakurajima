'use strict';
const fs = require('node:fs'),
  path = require('node:path'),
  assert = require('node:assert/strict');
const root = path.resolve(__dirname, '../../src/renderer');
const dir = path.join(root, 'media/living');
const file = path.join(root, 'studio/sizes.js');
function dimensions(name) {
  const b = fs.readFileSync(path.join(dir, name));
  if (name.endsWith('.png')) return [b.readUInt32BE(16), b.readUInt32BE(20)];
  if (name.endsWith('.mp4')) {
    const start = b.indexOf('tkhd') - 4;
    assert.ok(start >= 0, name);
    const end = start + b.readUInt32BE(start);
    return [b.readUInt32BE(end - 8) / 65536, b.readUInt32BE(end - 4) / 65536];
  }
  for (let i = 2; i < b.length - 9; ) {
    if (b[i] !== 255) break;
    if ([192, 193, 194].includes(b[i + 1])) return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)];
    i += 2 + b.readUInt16BE(i + 2);
  }
  throw Error(name);
}
const sizes = {};
for (const name of fs.readdirSync(dir).sort()) {
  if (name.endsWith('.mp4')) {
    const id = path.parse(name).name;
    sizes[id] = dimensions(id + '.jpg');
    assert.deepEqual(dimensions(name), sizes[id], id);
  }
}
const illustrations = fs.readdirSync(path.join(dir, 'seasons')).filter(name => name.endsWith('.png')).sort();
assert.equal(illustrations.length, 16);
for (const name of illustrations) {
  const id = path.parse(name).name;
  const frame = dimensions('seasons/' + name);
  sizes[id] = frame;
  assert.deepEqual(dimensions('motion/' + id + '.mp4'), frame.map(n => n + n % 2), id);
}
sizes.house = dimensions('house/day.png');
assert.deepEqual(dimensions('../../studio/cafe.png'), sizes.house);
assert.ok(dimensions('../../studio/bay.png')[0] >= 1920);
for (const light of ['night', 'dusk', 'sleep', 'rain'])
  assert.deepEqual(dimensions('house/' + light + '.png'), sizes.house);
for (const [id, [w, h]] of Object.entries(sizes)) assert.ok(w >= 1600 && h > 0, id);
for (const key of ['birds', 'fireplace', 'rain', 'summer-night', 'train', 'waves', 'wind'])
  assert.equal(fs.readFileSync(path.join(dir, key + '.ogg')).toString('ascii', 0, 4), 'OggS');
const js = 'window.MaiSceneSizes=' + JSON.stringify(sizes) + ';\n';
if (process.argv.includes('--write')) fs.writeFileSync(file, js);
else assert.equal(fs.readFileSync(file, 'utf8').replace(/\r/g, ''), js, '请使用 --write 更新场景尺寸');
console.log(
  'Verified',
  Object.keys(sizes).length,
  'frames, matched videos, 5 room plates, cafe, panorama and 7 sound layers'
);
