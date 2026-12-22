'use strict';
// Old home data is only validated and carried through backups. Never create it on a new installation.
const fs = require('node:fs'),
  path = require('node:path');
const { dateKey } = require('./living-space');
const { createRoomJournal, validateJournal } = require('./room-journal');
const options = {
  theme: ['oak', 'lilac', 'sage', 'spring', 'city', 'winter', 'festival', 'rain'],
  ornament: ['none', 'flowers', 'boat', 'gift'],
  seat: ['sofa', 'bench', 'chair'],
  position: ['left', 'right', 'table'],
  lamp: [true, false],
  curtain: [true, false],
  place: ['house', 'cafe'],
  rug: ['round', 'plain', 'off']
};
const day = (d) => typeof d === 'string' && /^\d{4}-\d\d-\d\d$/.test(d) && dateKey(d + 'T12:00:00') === d;
const allowed = (k, v) => Object.hasOwn(options, k) && options[k].includes(v);
const activities = new Set(['read','tea','rest','water','focus','movie','music','talk','mail','cafe','write']);
const validActivity = (a) => activities.has(a);
function validateHome(v) {
  if (
    v?.version !== 1 ||
    !day(v.first) ||
    !Array.isArray(v.history) ||
    !v.history.every((x) => day(x.day) && validActivity(x.id) && Number.isInteger(x.page)) ||
    !v.decor ||
    Array.isArray(v.decor) ||
    typeof v.decor !== 'object' ||
    !Object.entries(v.decor).every(([k, value]) => allowed(k, value)) ||
    !validActivity(v.activity) ||
    ![v.energy, v.pages, v.minutes, v.last, v.absent].every((x) => Number.isFinite(x) && x >= 0) ||
    !Array.isArray(v.gifts) ||
    !v.gifts.every(day) ||
    !Array.isArray(v.waters) ||
    !v.waters.every(day) ||
    (v.seed && !['mint', 'cosmos', 'lavender'].includes(v.seed)) ||
    (v.planted && !day(v.planted)) ||
    (v.note && (!day(v.note.day) || !Number.isInteger(v.note.index) || v.note.index < 0 || v.note.index > 3))
  )
    throw Error('旧版场景存档异常，已保留原文件');
  return v;
}
function createResidence(directory, memory, guard, now = () => new Date()) {
  const journal = createRoomJournal(directory, memory, guard, now);
  const file = path.join(directory, 'mai-residence.json');
  let state, blocked = false;
  try {
    state = validateHome(JSON.parse(fs.readFileSync(file, 'utf8')));
  } catch (e) {
    blocked = e.code !== 'ENOENT';
  }
  const paths = { journal: journal.file, home: file };
  return {
    journal,
    paths,
    snapshot: () => ({ journal: journal.snapshot(), ...(state && { home: structuredClone(state) }) }),
    prepare(values) {
      if (!values) return [];
      if (
        typeof values !== 'object' ||
        Array.isArray(values) ||
        Object.keys(values).some((k) => !Object.hasOwn(paths, k))
      )
        throw Error('旧版场景备份格式异常');
      return Object.keys(paths)
        .filter((k) => Object.hasOwn(values, k))
        .map((k) => {
          if (k === 'journal' ? journal.blocked : blocked) throw Error('本地旧版场景数据已保护');
          const clean = k === 'journal' ? validateJournal(values[k]) : validateHome(values[k]);
          return { path: paths[k], data: Buffer.from(JSON.stringify(clean)) };
        });
    },
    adopt(values) {
      if (values?.journal) journal.adopt(values.journal);
      if (values?.home) state = structuredClone(values.home);
    }
  };
}
module.exports = { createResidence, validateHome };
