(() => {
  let timer;
  const periods = [[5, 'dawn'], [9, 'day'], [17, 'dusk'], [20, 'night']];
  function syncScene() {
    clearTimeout(timer);
    if (document.hidden) return;
    const now = new Date();
    const hour = now.getHours();
    document.documentElement.dataset.scene = periods.findLast(([start]) => start <= hour)?.[1] || 'night';
    const next = new Date(now);
    next.setHours(periods.find(([start]) => start > hour)?.[0] ?? 29, 0, 0, 0);
    timer = setTimeout(syncScene, next - now);
  }
  document.addEventListener('visibilitychange', syncScene);
  window.addEventListener('focus', syncScene);
  syncScene();
})();
