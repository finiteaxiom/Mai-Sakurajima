// 衣橱窗口：加载和预览候选装扮，只有点击应用才向 Main 请求保存。
(() => {
  'use strict';
  const catalog = window.MaiPetCatalog, sprites = window.MaiPetSprites, api = window.maiWardrobe;
  const byId = id => document.getElementById(id);
  const player = sprites.createPlayer(byId('preview').getContext('2d'), true);
  let selected = 'original', current = 'original', loaded = false, busy = false, generation = 0, paused = false;
  let currentKnown = false;
  let timer;
  let celebrationEnds = 0;
  const unavailable = new Set();
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  function refresh() {
    const wearing = currentKnown && selected === current;
    const currentName = catalog.get(current).name;
    byId('trying-on').hidden = wearing;
    byId('outfit-name').textContent = catalog.get(selected).name;
    byId('current-outfit').textContent = !currentKnown ? '当前穿着尚未读取'
      : wearing ? `当前穿着${currentName}` : `当前${current === 'original' ? '原版' : currentName}`;
    byId('apply').disabled = busy || !loaded || !currentKnown || selected === current || !api;
    byId('apply').textContent = busy ? '正在换装…' : !currentKnown ? '等待读取装扮' : selected === current ? '当前穿着' : '换上这套';
    byId('action').disabled = byId('pause').disabled = byId('replay').disabled = !loaded;
    byId('preview').setAttribute('aria-busy', String(!loaded));
    document.querySelectorAll('.outfit').forEach(button => {
      button.setAttribute('aria-pressed', String(button.dataset.outfit === selected));
      button.querySelector('small').textContent = unavailable.has(button.dataset.outfit) ? '素材不可用'
        : currentKnown && button.dataset.outfit === current ? '当前穿着' : button.dataset.outfit === selected ? '试穿中' : '';
      button.disabled = busy;
    });
  }
  async function select(id) {
    celebrationEnds = 0;
    clearTimeout(timer);
    const request = ++generation; selected = id; loaded = false; refresh();
    const preview = byId('preview'), previous = byId('previous-preview');
    const hasPrevious = !preview.hidden && preview.dataset.ready === 'true';
    previous.getAnimations().forEach(animation => animation.cancel());
    if (hasPrevious) {
      const context = previous.getContext('2d');
      context.clearRect(0, 0, previous.width, previous.height);
      context.drawImage(preview, 0, 0);
    }
    byId('retry').hidden = true;
    const outfit = catalog.get(id);
    byId('outfit-description').textContent = outfit.description;
    byId('action').replaceChildren();
    const actions = [['idle','待机'],['wave','挥手'],['runRight','向右走'],['runLeft','向左走'],['love','摸头回应'],['sleep','困倦'],['outfitPrimary',outfit.primary],['outfitSecondary',outfit.secondary]];
    if (id !== 'original') actions.splice(5, 0, ['lifted','被提起'],['land','落地']);
    for (const [value, name] of actions) byId('action').add(new Option(name, value));
    byId('status').textContent = '正在加载预览…';
    try {
      const asset = await sprites.load(id);
      if (request !== generation) return;
      player.setAsset(asset); loaded = true; unavailable.delete(id);
      sprites.paint(document.querySelector(`[data-outfit="${id}"] canvas`).getContext('2d'), asset, 0, 0);
      player.draw(performance.now(), true);
      preview.hidden = false;
      preview.dataset.ready = 'true';
      if (hasPrevious && !paused && !reduced.matches && !['off','reduced'].includes(document.body.dataset.maiMotion)) {
        previous.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 180 });
        preview.getAnimations().forEach(animation => animation.cancel());
        preview.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 180 });
      }
      byId('status').textContent = currentKnown ? '预览不会改变桌宠的穿着。' : '当前装扮读取失败，暂时只能预览。请重试。';
      byId('retry').hidden = currentKnown;
    } catch {
      if (request !== generation) return;
      byId('preview').hidden = true;
      unavailable.add(id); byId('retry').hidden = false;
      byId('status').textContent = '这套服装暂时无法加载，当前装扮未改变。';
    }
    refresh();
    draw();
  }
  for (const outfit of catalog.outfits) {
    const button = document.createElement('button'); button.type = 'button'; button.className = 'outfit'; button.dataset.outfit = outfit.id;
    const thumb = document.createElement('canvas'); thumb.width = 192; thumb.height = 208; thumb.setAttribute('aria-hidden', 'true');
    const label = document.createElement('span'); label.textContent = outfit.name;
    const badge = document.createElement('small'); button.append(thumb, label, badge);
    button.addEventListener('click', () => { if (!busy) select(outfit.id); }); byId('outfits').append(button);
    sprites.load(outfit.id).then(asset => sprites.paint(thumb.getContext('2d'), asset, 0, 0)).catch(() => { unavailable.add(outfit.id); refresh(); });
  }
  byId('apply').addEventListener('click', async () => {
    if (busy || !loaded || !currentKnown || selected === current || !api) return;
    busy = true; refresh();
    try { const state = await api.set(selected); current = catalog.normalize(state.outfitId);
      if (current === selected && !paused && !reduced.matches && !['off','reduced'].includes(document.body.dataset.maiMotion)) {
        byId('action').value = 'outfitPrimary';
        replay();
        const action = catalog.action(current, 'outfitPrimary');
        celebrationEnds = performance.now() + action.frames.length * action.interval;
      }
      byId('status').textContent = '已保存装扮。若正在拖动桌宠，松手后切换。'; }
    catch { byId('status').textContent = '换装未保存，请检查素材或稍后重试。'; }
    finally { busy = false; refresh(); }
  });
  function replay() { celebrationEnds = 0; player.setAction(byId('action').value, performance.now(), true); player.draw(performance.now(), true); draw(); }
  byId('action').addEventListener('change', () => { celebrationEnds = 0; if (paused) replay(); else { player.setAction(byId('action').value); draw(); } });
  byId('replay').addEventListener('click', replay);
  byId('pause').addEventListener('click', () => { paused = !paused; byId('pause').setAttribute('aria-pressed', String(paused)); byId('pause').textContent = paused ? '继续' : '暂停'; if (!paused) replay(); else clearTimeout(timer); });
  // 内嵌时，返回按钮和 Esc 都由主窗口处理。
  if (window.parent === window) {
    byId('close').addEventListener('click', () => window.close());
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && !event.defaultPrevented && !byId('action').matches(':open')) window.close();
    });
  }
  const unsubscribe = api?.onChanged(state => { current = catalog.normalize(state.outfitId); currentKnown = true; refresh(); });
  window.addEventListener('pagehide', () => unsubscribe?.(), { once: true });
  byId('retry').addEventListener('click', () => currentKnown ? select(selected) : init());
  async function init() {
    try { if (api) { current = catalog.normalize((await api.get()).outfitId); currentKnown = true; } }
    catch { byId('status').textContent = '暂时无法读取当前装扮。'; }
    await select(current);
  }
  function draw() {
    clearTimeout(timer);
    if (paused || !loaded || document.hidden) return;
    const time = performance.now();
    const lowMotion = reduced.matches || ['off', 'reduced'].includes(document.body.dataset.maiMotion);
    if (celebrationEnds && (lowMotion || time >= celebrationEnds)) {
      celebrationEnds = 0;
      byId('action').value = 'idle';
      player.setAction('idle', time, true);
    }
    const interval = player.draw(time, lowMotion);
    if (!lowMotion) timer = setTimeout(draw, Math.ceil(interval));
  }
  reduced.addEventListener('change', draw);
  document.addEventListener('visibilitychange', draw);
  new MutationObserver(draw).observe(document.body, { attributes: true, attributeFilter: ['data-mai-motion'] });
  init();
})();
