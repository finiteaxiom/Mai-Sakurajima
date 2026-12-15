'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { writeJsonAtomic } = require('../persistence/json-persistence');
const { forReel, exclusion } = require('../memory/visibility');
const { dateKey } = require('./living-space');

function valid(day) {
  return typeof day === 'string' && /^\d{4}-\d\d-\d\d$/.test(day) && dateKey(day + 'T12:00:00') === day;
}
// Never copy messages, letters, attachments or model text into the daily summary.
function dayFacts(memory, day) {
  if (!valid(day)) throw Error('日期无效');
  const match = (v) => v && dateKey(v) === day;
  const focus = (memory.assistant?.focusSessions || []).filter(
    (x) => x.status === 'completed' && match(x.startedAt)
  );
  memory = forReel(memory);
  const plans = (memory.projects || []).filter((x) => x.status === 'completed' && match(x.updatedAt));
  const stars = (memory.episodes || []).filter((x) => x.pinned && match(x.sourceCreatedAt || x.createdAt));
  const chat = (memory.sessions || []).some((s) =>
    s.messages?.some((m) => m.role === 'user' && !m.contextSource && match(m.createdAt))
  );
  return [
    chat && '今天我们聊过天。',
    focus.length && '一起专注了' + focus.reduce((s, x) => s + Number(x.actualMinutes || 0), 0) + '分钟。',
    plans.length && '更新了已完成的计划「' + String(plans[0].title).slice(0, 80) + '」。',
    stars.length && '有一段标星的回忆「' + String(stars[0].title || '共同事件').slice(0, 80) + '」。'
  ]
    .filter(Boolean)
    .join('');
}
function keepsakeDetail(memory, kind, day) {
  if (!valid(day)) throw Error('日期无效');
  const match = (v) => v && dateKey(v) === day;
  memory = forReel(memory);
  if (kind === 'photo') {
    const e = memory.episodes?.find((e) => e.pinned && match(e.sourceCreatedAt || e.createdAt));
    return (
      e && { title: e.title, text: e.summary, sessionId: e.sourceSessionId, messageId: e.sourceMessageId }
    );
  }
  if (kind === 'stamp') {
    const p = memory.projects?.find((p) => p.status === 'completed' && match(p.updatedAt));
    return (
      p && {
        title: p.title,
        text: [
          p.createdAt && '开始 · ' + dateKey(p.createdAt),
          '更新 · ' + day,
          ...(Array.isArray(p.milestones) ? p.milestones.slice(0, 5).map((m) => m.title) : [])
        ]
          .filter(Boolean)
          .join(' / ')
      }
    );
  }
  if (kind === 'bookmark') {
    const f = memory.assistant?.focusSessions?.find((x) => x.status === 'completed' && match(x.startedAt));
    return f && { title: f.label || '专注', text: (f.actualMinutes || 0) + ' 分钟' };
  }
  if (['book', 'letter', 'blossom', 'birthday', 'holiday'].includes(kind)) {
    const hidden = exclusion(memory.facts, f => f.excludeReel);
    for (const s of memory.sessions || []) {
      const m = s.messages.find((m) => m.role === 'user' && !m.contextSource && match(m.createdAt) && !hidden(m));
      if (m)
        return {
          title: '当时说过的话',
          text: String(m.content || '').slice(0, 160),
          sessionId: s.id,
          messageId: m.id
        };
    }
  }
  return null;
}

function validateJournal(raw) {
  if (
    raw?.version !== 1 ||
    !(raw.enabledFrom === '' || valid(raw.enabledFrom)) ||
    !Array.isArray(raw.deleted) ||
    !raw.deleted.every(valid) ||
    !raw.entries ||
    Array.isArray(raw.entries) ||
    typeof raw.entries !== 'object' ||
    !Object.entries(raw.entries).every(([d, v]) => valid(d) && typeof v === 'string' && v.length <= 3000) ||
    (raw.automatic !== undefined &&
      (!Array.isArray(raw.automatic) ||
        !raw.automatic.every((d) => valid(d) && Object.hasOwn(raw.entries, d))))
  )
    throw Error('日记数据格式异常');
  return raw;
}
function createRoomJournal(directory, memory, guard, now = () => new Date()) {
  const file = path.join(directory, 'mai-room-journal.json');
  let state = { version: 1, enabledFrom: '', entries: {}, deleted: [] },
    blocked = false;
  try {
    state = validateJournal(JSON.parse(fs.readFileSync(file, 'utf8')));
  } catch (e) {
    blocked = e.code !== 'ENOENT';
  }
  function put(next) {
    if (blocked) throw Error('日记文件无法读取，已保留原文。');
    guard();
    writeJsonAtomic(file, next);
    state = next;
  }
  function tick() {
    if (blocked || !state.enabledFrom) return;
    const date = now();
    const end = new Date(date);
    if (date.getHours() < 21) end.setDate(end.getDate() - 1);
    const next = structuredClone(state);
    let changed = false;
    for (let i = 0; i < 7; i++) {
      const day = dateKey(end);
      if (day < state.enabledFrom) break;
      end.setDate(end.getDate() - 1);
      if (next.deleted.includes(day) || (next.entries[day] && !next.automatic?.includes(day))) continue;
      const facts = dayFacts(memory(), day);
      if (facts && next.entries[day] !== facts) {
        next.automatic ??= [];
        if (!next.automatic.includes(day)) next.automatic.push(day);
        next.entries[day] = facts;
        changed = true;
      }
    }
    if (changed) put(next);
  }
  function run({ action = 'read', day = dateKey(now()), text, enabled } = {}) {
    if (blocked) throw Error('日记已保护');
    if (!valid(day) || day > dateKey(now())) throw Error('日期无效');
    if (action === 'switch' && typeof enabled === 'boolean')
      put({ ...state, enabledFrom: enabled ? state.enabledFrom || dateKey(now()) : '' });
    else if (action === 'save' || action === 'delete') {
      const next = structuredClone(state);
      next.automatic = (next.automatic || []).filter((d) => d !== day);
      next.deleted = next.deleted.filter((d) => d !== day);
      if (action === 'delete') {
        delete next.entries[day];
        next.deleted.push(day);
      } else {
        if (typeof text !== 'string' || !text.trim() || text.length > 3000) throw Error('内容无效');
        next.entries[day] = text.trim();
      }
      put(next);
    } else if (action !== 'read') throw Error('操作无效');
    return {
      enabled: !!state.enabledFrom,
      day,
      dates: Object.keys(state.entries).sort().reverse(),
      text: state.entries[day] || '',
      facts: dayFacts(memory(), day)
    };
  }
  return {
    run,
    tick,
    file,
    get blocked() {
      return blocked;
    },
    snapshot: () => (blocked ? undefined : structuredClone(state)),
    adopt(value) {
      state = validateJournal(value);
    }
  };
}
module.exports = { validateJournal, createRoomJournal, keepsakeDetail, dayFacts };
