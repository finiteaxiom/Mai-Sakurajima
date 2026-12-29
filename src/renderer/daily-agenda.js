// 与周历共用 Main 算出的本次到期日，按本机自然日分组。
const dailyAgenda = (() => {
  const due = item => new Date(item.effectiveDueAt || item.dueAt);
  const sameDay = (a, b) => a.toDateString() === b.toDateString();
  const repeat = { daily: '每天', weekly: '每周', monthly: '每月', yearly: '每年' };
  function today(items, date = new Date()) {
    return (items || []).filter(item => !item.completed && sameDay(due(item), date))
      .sort((a, b) => due(a) - due(b));
  }
  function watchDay(onChange) {
    let prior = new Date();
    let timer;
    function check() {
      const now = new Date();
      clearTimeout(timer);
      // Use local midnight. A day need not be exactly 24 hours long.
      const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
      timer = setTimeout(check, next - now + 100);
      if (sameDay(prior, now)) return;
      const previous = prior;
      prior = now;
      onChange(previous);
    }
    check();
    window.addEventListener('focus', check);
    window.addEventListener('pagehide', () => {
      clearTimeout(timer);
      window.removeEventListener('focus', check);
    }, { once: true });
  }
  return { due, sameDay, today, repeat, watchDay };
})();
