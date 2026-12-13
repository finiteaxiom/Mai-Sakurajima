'use strict';
// The clock advances only while the app is awake. No chat text goes into this file.
const fs = require('node:fs'),
  path = require('node:path');
const { writeJsonAtomic } = require('../persistence/json-persistence');
const { dateKey } = require('./living-space');
const { dailyThread } = require('./season-calendar');
const { createRoomJournal, validateJournal } = require('./room-journal');
const books = ['海风经过的街道', '黄昏的练习曲', '蓝色书签', '等下一班电车'];
const labels = {
  read: '在窗边读书',
  tea: '泡一杯红茶',
  rest: '靠在沙发上休息',
  water: '给阳台浇水',
  focus: '陪你专注',
  movie: '一起看电影',
  music: '听收音机',
  talk: '陪你聊天',
  mail: '整理信件',
  cafe: '在海边咖啡馆休息',
  write: '在书桌边写字'
};
const places = {
  read: 'window',
  tea: 'desk',
  rest: 'sofa',
  water: 'window',
  focus: 'desk',
  movie: 'sofa',
  music: 'rug',
  talk: 'rug',
  mail: 'mail',
  cafe: 'window',
  write: 'desk'
};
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
const validActivity = (a) => Object.hasOwn(labels, a);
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
    throw Error('小屋存档异常，已保留原文件');
  return v;
}
function createResidence(directory, memory, guard, now = () => new Date(), random = Math.random) {
  const journal = createRoomJournal(directory, memory, guard, now);
  const file = path.join(directory, 'mai-residence.json');
  const initial = () => ({
    version: 1,
    first: dateKey(now()),
    decor: {},
    energy: 78,
    activity: 'read',
    last: 0,
    absent: 0,
    pages: 0,
    minutes: 0,
    gifts: [],
    waters: [],
    history: []
  });
  let milestones = new Set();
  let state = initial(),
    blocked = false,
    watching = false,
    lastPoll = 0,
    forceUntil = 0;
  try {
    state = validateHome(JSON.parse(fs.readFileSync(file, 'utf8')));
  } catch (e) {
    blocked = e.code !== 'ENOENT';
  }
  function commit(v) {
    if (blocked) throw Error('小屋存档已保护');
    guard();
    writeJsonAtomic(file, validateHome(v));
    state = v;
  }
  function event(v, id, d) {
    if (v.activity !== id) v.minutes = 0;
    v.activity = id;
    v.history.push({ day: dateKey(d), id, page: v.pages });
    v.history = v.history.slice(-180);
  }
  function occasion(d) {
    const md = d.slice(5);
    return (
      milestones.has(d) ||
      d === state.first ||
      md === memory().livingSpace?.birthday ||
      md === state.first.slice(5) ||
      ['01-01', '02-14', '07-07', '12-24', '12-25', '12-31'].includes(md)
    );
  }
  function read() {
    const s = state,
      d = dateKey(now()),
      pages = s.pages,
      entry = dailyThread(now());
    const weatherSeason = ['冬', '春', '夏', '秋'][Math.floor(((now().getMonth() + 1) % 12) / 3)];
    const activity = watching ? 'movie' : s.activity === 'movie' ? 'tea' : s.activity;
    const deliveries = [s.first, ...s.history.map((x) => x.day), d].filter(
      (date) => occasion(date) && !s.gifts.includes(date)
    );
    const watered = s.waters.includes(d);
    const last = s.history.at(-1);
    return {
      blocked,
      decor: s.decor,
      activity,
      spot: places[activity],
      label: labels[activity],
      energy: s.energy,
      mood: s.energy < 25 ? '有些困了' : s.energy > 70 ? '心情轻快' : '安静自在',
      schedule: entry.label,
      book: books[Math.floor(pages / 40) % books.length],
      page: 1 + (pages % 40),
      interest:
        s.history.slice(-10).filter((x) => x.id === 'read').length >= 3
          ? '阅读'
          : s.waters.length
            ? '园艺'
            : '音乐',
      season: weatherSeason,
      delivery: deliveries[0] || '',
      collection: s.gifts,
      note: s.note || null,
      seed: s.seed || '',
      stage: Math.min(4, s.waters.length),
      watered,
      planted: s.planted || '',
      last: last?.day,
      events: s.history.slice(-8).map((x) => ({ day: x.day, label: labels[x.id], page: x.page }))
    };
  }
  function tick({ paused, focus, mail, away = false } = {}) {
    const date = now(),
      t = +date,
      d = dateKey(date),
      v = structuredClone(state);
    if (blocked || paused) {
      lastPoll = 0;
      return;
    }
    const elapsed = lastPoll ? Math.floor((t - lastPoll) / 60000) : 0;
    if (!lastPoll || elapsed >= 1 || elapsed < 0) lastPoll = t;
    if (away && !v.absent) v.absent = t;
    if (!away && v.absent) {
      if (t - v.absent > 45 * 60000 && !v.note && v.dismissed !== d)
        v.note = { day: d, index: date.getHours() >= 18 ? 1 : 0 };
      v.absent = 0;
    }
    if (elapsed > 0 && elapsed <= 3) {
      v.minutes += elapsed;
      v.energy = Math.max(
        0,
        Math.min(100, v.energy + elapsed * (['tea', 'rest'].includes(v.activity) ? 3 : -1))
      );
      if (v.activity === 'read') v.pages += elapsed;
    }
    const hour = date.getHours(),
      night = hour < 6 || hour >= 23;
    const current = watching ? 'movie' : focus ? 'focus' : night ? 'rest' : null;
    const plan = dailyThread(date);
    let id = current;
    if (!id && t >= forceUntil) {
      if (v.seed && !v.waters.includes(d) && hour >= 17) {
        id = 'water';
        v.waters.push(d);
      } else if (
        mail &&
        v.history.at(-1)?.id !== 'mail' &&
        !v.history.some((x) => x.day === d && x.id === 'mail')
      )
        id = 'mail';
      else if (v.energy < 20) id = 'rest';
      else if (
        v.minutes >= 12 ||
        !v.last ||
        v.last > t ||
        v.activity === 'focus' ||
        v.activity === 'movie' ||
        v.history.at(-1)?.day !== d
      ) {
        const pool = [
          'read',
          'music',
          'tea',
          'write',
          /reading|work/.test(plan.key) ? 'read' : 'rest',
          v.decor.place === 'cafe' ? 'cafe' : 'tea'
        ].filter((x) => x !== v.activity);
        id = pool[Math.floor(random() * pool.length)];
      }
    }
    if (id && (v.activity !== id || v.history.at(-1)?.day !== d)) event(v, id, date);
    if (JSON.stringify(v) === JSON.stringify(state)) return;
    v.last = t;
    commit(v);
  }
  function act(input = {}) {
    const v = structuredClone(state),
      date = now(),
      d = dateKey(date),
      view = read();
    switch (input.action) {
      case 'read':
        return view;
      case 'decor':
        if (!allowed(input.key, input.value) || (input.value === 'gift' && !v.gifts.length))
          throw Error('布置不可用');
        v.decor[input.key] = input.value;
        if (input.key === 'place') event(v, input.value === 'cafe' ? 'cafe' : 'tea', date);
        break;
      case 'parcel':
        if (!view.delivery) throw Error('暂无新包裹');
        v.gifts.push(view.delivery);
        v.decor.ornament = 'gift';
        event(v, 'mail', date);
        break;
      case 'plant':
        if (!['mint', 'cosmos', 'lavender'].includes(input.seed)) throw Error('种子不可用');
        v.seed = input.seed;
        v.planted = d;
        v.waters = [];
        break;
      case 'water':
        if (!v.seed || view.watered) throw Error('今天不用浇水了');
        v.waters.push(d);
        event(v, 'water', date);
        break;
      case 'note':
        if (!v.note) v.note = { day: d, index: Math.floor(random() * 4) };
        break;
      case 'dismiss':
        v.note = null;
        v.dismissed = d;
        break;
      case 'movie':
        if (input.playing === watching) return view;
        event(v, input.playing === true ? 'movie' : 'tea', date);
        break;
      case 'activity':
        if (!['read', 'tea', 'rest', 'music', 'write', 'talk'].includes(input.id)) throw Error('活动不可用');
        event(v, input.id, date);
        break;
      default:
        throw Error('未知操作');
    }
    v.last = +date;
    commit(v);
    if (input.action === 'movie') watching = input.playing === true;
    if (input.action === 'activity') forceUntil = +date + 180000;
    return read();
  }
  function context(query) {
    if (blocked || !/(你在|今天|昨天|最近|看书|读书|那本|第几页|浇水|咖啡馆|刚才|在忙|读到)/.test(query))
      return '';
    const s = read();
    return (
      '小屋内的实际活动记录（虚拟角色的生活，不推断用户参与）。当前' +
      s.label +
      '，在读《' +
      s.book +
      '》第' +
      s.page +
      '页。最近记录：' +
      s.events.map((e) => e.day + ' ' + e.label).join('、') +
      '。没有记录就不要声称发生过。'
    );
  }
  const paths = { journal: journal.file, home: file };
  return {
    journal,
    read,
    act,
    tick,
    context,
    paths,
    markOccasions(cards) {
      const before = read().delivery;
      milestones = new Set(cards.map((c) => c.day));
      return read().delivery !== before;
    },
    stopMovie() {
      if (watching) act({ action: 'movie', playing: false });
    },
    snapshot: () => ({ journal: journal.snapshot(), home: blocked ? undefined : structuredClone(state) }),
    prepare(values) {
      if (!values) return [];
      if (
        typeof values !== 'object' ||
        Array.isArray(values) ||
        Object.keys(values).some((k) => !Object.hasOwn(paths, k))
      )
        throw Error('小屋备份格式异常');
      return Object.keys(paths)
        .filter((k) => Object.hasOwn(values, k))
        .map((k) => {
          if (k === 'journal' ? journal.blocked : blocked) throw Error('本地小屋数据已保护');
          const clean = k === 'journal' ? validateJournal(values[k]) : validateHome(values[k]);
          return { path: paths[k], data: Buffer.from(JSON.stringify(clean)) };
        });
    },
    adopt(values) {
      milestones.clear();
      if (values?.journal) journal.adopt(values.journal);
      if (values?.home) {
        state = values.home;
        watching = false;
        lastPoll = forceUntil = 0;
      }
    }
  };
}
module.exports = { createResidence, validateHome };
