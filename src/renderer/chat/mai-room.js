// 浮光只替换对话的呈现，消息、附件和专注计时继续使用原有流程。
(() => {
  const $ = id => document.getElementById(id);
  const room = $('mai-room'), art = $('mai-art'), workspace = room.parentElement;
  const scenes = $('mai-landscapes'), air = $('mai-air');
  const living = window.maiLiving;
  const weather = room.querySelector('.glass-weather');
  for (let i = 0; i < 22; i++) {
    const mote = document.createElement('i');
    mote.className = 'mote';
    mote.style.left = (16 + i * 31 % 48) + '%';
    mote.style.top = (8 + i * 19 % 80) + '%';
    mote.style.animationDelay = -i * 2.3 + 's';
    weather.append(mote);
  }
  const output = room.querySelector('output'), focus = $('mai-focus');
  const clock = room.querySelector('time');
  const timeFormat = new Intl.DateTimeFormat('zh-CN', {hour:'2-digit', minute:'2-digit', hourCycle:'h23'});
  let timer = {}, interval, toast, score, repeat, previousScroll;
  const pressed = id => $(id).getAttribute('aria-pressed') === 'true';
  function toggle(id) {
    const active = !pressed(id);
    $(id).setAttribute('aria-pressed', String(active));
    return active;
  }
  function notify(text) {
    clearTimeout(toast);
    output.textContent = text;
    toast = setTimeout(() => { output.textContent = ''; }, 2400);
  }
  function tick() {
    const now = new Date();
    clock.textContent = timeFormat.format(now);
    const left = Math.max(0, Math.ceil(((timer.endAt || 0) - now.getTime()) / 1000));
    focus.querySelector('span').textContent = left
      ? [Math.floor(left/60), left%60].map(n => String(n).padStart(2,'0')).join(':') : '专注';
    focus.title = left ? '结束计时' : '专注 25 分钟';
  }
  room.addEventListener('timer', event => { timer = event.detail; if (!room.hidden) tick(); });
  function stopMusic() {
    clearTimeout(repeat);
    score?.close();
    score = null;
  }
  function playMusic() {
    stopMusic();
    try {
      score = window.startReelScore(0, false, 60, 'journal');
      repeat = setTimeout(playMusic, 60000);
    } catch {
      $('mai-music').setAttribute('aria-pressed', 'false');
      notify('音乐暂时无法播放');
    }
  }
  room.addEventListener('listening', event => {
    if (!event.detail || !pressed('mai-music')) stopMusic();
    else if (!score) playMusic();
  });
  function select(key) {
    art.dataset.place = key;
    $('mai-location').textContent = living.scenes[key][0];
    workspace.dataset.greeting = living.scenes[key][1];
    for (const button of scenes.children) button.setAttribute('aria-pressed', String(button.dataset.scene === key));
    if (scenes.matches(':popover-open')) scenes.hidePopover();
    living.sync();
    $('message-input').focus();
  }
  for (const [key, [name]] of Object.entries(living.scenes)) {
    const button = document.createElement('button');
    button.dataset.scene = key;
    button.textContent = name;
    window.maiSeasons.backdrop(button, key);
    button.onclick = () => select(key);
    scenes.append(button);
  }
  function reveal() {
    workspace.classList.remove('scenery-only');
    $('message-input').focus();
  }
  function setView(active) {
    room.hidden = !active;
    workspace.classList.toggle('visiting-mai', active);
    $('plain-chat').setAttribute('aria-pressed', String(!active));
    $('visit-mai').setAttribute('aria-pressed', String(active));
  }
  $('plain-chat').onclick = () => $('message-input').focus();
  function leave() {
    clearInterval(interval);
    clearTimeout(toast);
    stopMusic();
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    output.textContent = '';
    setView(false);
    workspace.classList.remove('scenery-only');
    delete workspace.dataset.greeting;
    for (const id of ['mai-sound','mai-music']) $(id).setAttribute('aria-pressed','false');
    living.sync();
    $('view-picker').focus();
    $('messages').scrollTop = previousScroll;
  }
  $('visit-mai').onclick = () => {
    if (!room.hidden) return;
    previousScroll = $('messages').scrollTop;
    // 翻到很早的记录时，末尾的气泡可能尚未挂载。先让列表渲染最新一页。
    window.maiPresentation.scrollLatest(true);
    $('messages').dispatchEvent(new Event('scroll'));
    setView(true);
    tick();
    interval = setInterval(tick, 1000);
    const preferred = localStorage.getItem('mai.preferred-place');
    select(art.dataset.place || (Object.hasOwn(living.scenes,preferred) ? preferred : 'station'));
  };
  $('leave-mai').onclick = leave;
  for (const id of ['mai-sound','mai-music','mai-motion']) {
    $(id).onclick = () => {
      const active = toggle(id);
      if (id === 'mai-motion') art.toggleAttribute('data-still', active);
      living.sync();
    };
  }
  $('mai-full').onclick = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch { notify('全屏暂时不可用'); }
  };
  document.addEventListener('fullscreenchange', () => {
    const full = Boolean(document.fullscreenElement);
    $('mai-full').setAttribute('aria-pressed', String(full));
    $('mai-full').title = full ? '退出全屏' : '全屏';
  });
  $('mai-hide').onclick = () => {
    air.hidePopover();
    workspace.classList.add('scenery-only');
    room.tabIndex = -1;
    room.focus({preventScroll:true});
  };
  room.onclick = () => {
    if (workspace.classList.contains('scenery-only')) reveal();
  };
  document.addEventListener('keydown', event => {
    if (room.hidden || event.isComposing || event.defaultPrevented ||
        document.querySelector('dialog:modal,:popover-open,.overlay:not(.overlay--hidden)')) return;
    if (workspace.classList.contains('scenery-only')) {
      if (['Escape','Enter',' '].includes(event.key)) { event.preventDefault(); reveal(); }
    } else if (event.key === 'Escape' && !document.fullscreenElement) {
      event.preventDefault();
      event.stopPropagation();
      leave();
    }
  }, true);
  focus.onclick = () => document.querySelector('[data-focus]').click();
  $('mai-diary').onclick = () => {
    living.open(art.dataset.place);
    if ($('studio').hidden) $('studio-toggle').click();
    $('journal').open = true;
    $('journal').querySelector('summary').focus();
    $('journal').scrollIntoView({block:'start'});
  };
  $('mai-settings').onclick = () => $('settings-button').click();
  $('mai-outfits').onclick = () => $('sidebar-wardrobe').click();
})();
