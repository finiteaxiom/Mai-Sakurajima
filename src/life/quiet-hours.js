'use strict';

// 以本地日历计算截止时间。重启后沿用已保存的绝对时刻。
function nextMorning(now = Date.now()) {
  const date = new Date(now);
  date.setDate(date.getDate() + 1);
  date.setHours(8, 0, 0, 0);
  return date.getTime();
}

function followUpDue(base, intervalMinutes, quietUntil) {
  const interval = intervalMinutes * 60000;
  const due = base + interval;
  return due <= quietUntil ? quietUntil + interval : due;
}

function createQuietHours({ settings, save, reschedule, notify }) {
  let timer;
  function sync() {
    clearTimeout(timer);
    const until = Number(settings().quietUntil);
    const left = until - Date.now();
    if (left > 0 && Number.isSafeInteger(until)) {
      timer = setTimeout(sync, Math.min(left, 2147483000));
      timer.unref?.();
      notify(until);
    } else notify(0);
  }
  function set(enabled) {
    const current = settings();
    const previous = current.quietUntil;
    current.quietUntil = enabled ? nextMorning() : 0;
    try { save(); } catch (error) { current.quietUntil = previous; throw error; }
    reschedule();
    sync();
  }
  return { set, sync };
}
module.exports = { createQuietHours, nextMorning, followUpDue };
