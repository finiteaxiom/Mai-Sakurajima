'use strict';
const { celebrations } = require('./season-calendar');
const { randomUUID } = require('node:crypto');

function dateKey(value = Date.now()) {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return '';
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map((n) => String(n).padStart(2, '0'))
    .join('-');
}

function validDate(day) {
  return typeof day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(day) && dateKey(day + 'T12:00:00') === day;
}

function normalizeSpace(value) {
  if (value == null) return { letters: [], hearts: [] };
  if (
    (value.birthday != null && !validDate('2000-' + value.birthday)) ||
    !Array.isArray(value.letters) ||
    !Array.isArray(value.hearts) ||
    !value.hearts.every((id) => typeof id === 'string') ||
    !value.letters.every(
      (item) =>
        item &&
        validDate(item.day) &&
        typeof item.id === 'string' &&
        typeof item.body === 'string' &&
        item.body.length <= 2000 &&
        validDate(item.written)
    )
  ) {
    throw new Error('未来信件格式异常，已停止读取以保护原始内容。');
  }
  return {
    ...(value.birthday ? { birthday: value.birthday } : {}),
    letters: value.letters.map((item) => ({ ...item })),
    hearts: [...new Set(value.hearts)]
  };
}

function mutate(memory, input, now = Date.now()) {
  const space = normalizeSpace(memory.livingSpace);
  switch (input?.action) {
    case 'birthday':
      if (input.value === '') delete space.birthday;
      else if (typeof input.value === 'string' && validDate('2000-' + input.value))
        space.birthday = input.value;
      else throw new Error('请填写有效的月日。');
      break;
    case 'write': {
      const body = typeof input.body === 'string' ? input.body.trim() : '';
      if (!body || body.length > 2000 || !validDate(input.day) || input.day <= dateKey(now))
        throw new Error('请选择未来日期并填写 1 至 2000 字。');
      if (space.letters.length >= 200) throw new Error('信箱已满，请先整理旧信。');
      space.letters.push({ id: randomUUID(), written: dateKey(now), day: input.day, body, opened: false });
      break;
    }
    case 'open':
    case 'delete': {
      const item = space.letters.find((entry) => entry.id === input.id);
      if (!item) throw new Error('这封信已不在信箱里。');
      if (input.action === 'delete') space.letters.splice(space.letters.indexOf(item), 1);
      else {
        if (item.day > dateKey(now)) throw new Error('还没到拆信的日子。');
        item.opened = true;
      }
      break;
    }
    case 'heart': {
      const ids = new Set(memory.moments.map((item) => item.id));
      if (!ids.has(input.id)) throw new Error('这条动态已删除。');
      space.hearts = space.hearts.filter((id) => ids.has(id) && id !== input.id);
      if (input.liked === true) space.hearts.push(input.id);
      break;
    }
    default:
      throw new Error('未知的生活空间操作。');
  }
  memory.livingSpace = space;
}

// 只公开日期和已拆开的信。回顾按月主动读取，排除所有带附件的消息。
function publicSpace(memory, now = Date.now()) {
  const { letters, hearts } = normalizeSpace(memory.livingSpace);
  const today = dateKey(now);
  const days = new Set();
  for (const session of memory.sessions) {
    for (const message of session.messages) {
      if (message.role !== 'user' || message.contextSource || !message.createdAt) continue;
      const day = dateKey(message.createdAt);
      if (day && day <= today) days.add(day);
    }
  }
  return {
    ...celebrations(days, today, memory.livingSpace?.birthday),
    keepsakes: keepsakes(memory, days, today),
    birthday: memory.livingSpace?.birthday || '',
    days: days.size,
    hearts,
    letters: letters
      .map(({ id, day, written, opened, body }) => ({
        id,
        day,
        written,
        due: day <= today,
        opened: day <= today && Boolean(opened),
        ...(day <= today && opened ? { body } : {})
      }))
      .sort((a, b) => a.day.localeCompare(b.day))
  };
}

// Only send dates and types to the shelf. Deleting a source removes its keepsake.
function keepsakes(memory, days, today) {
  const dates = [...days].sort();
  memory = require('../memory/visibility').forReel(memory);
  const first = (rows, field) =>
    (rows || [])
      .filter((x) => x.status === 'completed' && x[field])
      .map((x) => dateKey(x[field]))
      .filter((day) => day && day <= today)
      .sort()[0];
  return {
    letter: dates[0],
    bookmark: first(memory.assistant?.focusSessions, 'startedAt'),
    blossom: dates.find((day) => ['03', '04', '05'].includes(day.slice(5, 7))),
    stamp: first(memory.projects, 'updatedAt'),
    photo: (memory.episodes || [])
      .filter((x) => x.pinned && (x.sourceCreatedAt || x.createdAt))
      .map((x) => dateKey(x.sourceCreatedAt || x.createdAt))
      .filter((day) => day && day <= today)
      .sort()[0],
    birthday: dates.find((day) => day.slice(5) === memory.livingSpace?.birthday),
    holiday: dates.find((day) => ['12-24', '12-25', '12-31', '01-01'].includes(day.slice(5))),
    book: dates[0] && dates[0] <= Number(today.slice(0, 4)) - 1 + today.slice(4) ? dates[0] : undefined
  };
}

function monthReel(memory, month) {
  memory = require('../memory/visibility').forReel(memory);
  const annual = typeof month === 'string' && /^\d{4}$/.test(month);
  if (typeof month !== 'string' || !validDate(month + (annual ? '-01-01' : '-01')))
    throw new Error('请选择有效月份。');
  const within = (stamp) => stamp && dateKey(stamp).startsWith(month);
  const focus = (memory.assistant?.focusSessions || []).filter(
    (x) => x.status === 'completed' && within(x.startedAt)
  );
  const highlights = (memory.episodes || []).filter(
    (x) => x.pinned && within(x.sourceCreatedAt || x.createdAt)
  );
  const projects = (memory.projects || []).filter((x) => x.status === 'completed' && within(x.updatedAt));
  const days = new Set();
  for (const session of memory.sessions)
    for (const m of session.messages) {
      if (m.role === 'user' && !m.contextSource && within(m.createdAt)) days.add(dateKey(m.createdAt));
    }
  return {
    ...(annual
      ? {
          annual: true,
          months: [...new Set([...days].map((d) => d.slice(5, 7)))].sort(),
          firstDay: [...days].sort()[0]
        }
      : {}),
    days: days.size,
    minutes: focus.reduce((sum, x) => sum + x.actualMinutes, 0),
    first: focus.sort((a, b) => a.startedAt.localeCompare(b.startedAt))[0]?.label || '',
    highlights: highlights.map((x) => ({
      title: x.title,
      text: x.summary,
      day: dateKey(x.sourceCreatedAt || x.createdAt)
    })),
    completed: projects.map((p) => p.title)
  };
}
module.exports = { dateKey, normalizeSpace, publicSpace, mutate, monthReel };
