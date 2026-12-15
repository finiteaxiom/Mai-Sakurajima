(() => {
  const $ = (s) => document.querySelector(s),
    api = window.maiPet,
    view = $('.room-view'),
    room = $('#quiet-room'),
    panel = $('#studio');
  const toggle = $('#studio-toggle'),
    quality = $('#quality'),
    note = $('#quality-note'),
    wall = $('#wall');
  let active,
    world,
    loading = false,
    failed = false,
    mail = false,
    metricsTimer,
    revision = 0;
  for (const el of panel.querySelectorAll('#quality,#decor,#trinket,#lamplight,[type=range]')) {
    const key = 'mai.studio.' + el.id,
      v = localStorage.getItem(key);
    if (v != null) {
      if (el.type === 'checkbox') el.checked = v === 'true';
      else if (el.tagName !== 'SELECT' || [...el.options].some((o) => o.value === v)) el.value = v;
    }
    el.oninput = () => {
      localStorage.setItem(key, el.type === 'checkbox' ? el.checked : el.value);
      if (el === quality) failed = false;
      window.maiLiving.sync();
    };
  }
  function show(open) {
    panel.hidden = !open;
    toggle.setAttribute('aria-expanded', String(open));
    measure();
    if (open) {
      $('#studio-close').focus();
      api
        .setMovingWallpaper('status')
        .then(async (k) => {
          wall.value = k;
          const info = await api.setMovingWallpaper('screens');
          if (!info?.screens) return;
          const display = $('#wall-display');
          display.replaceChildren(...info.screens.map((s) => new Option(s.label, s.id)));
          display.value = String(info.display);
          $('#wall-restore').checked = info.remember;
        })
        .catch(() => {});
    }
  }
  toggle.onclick = () => show(panel.hidden);
  $('#studio-close').onclick = () => {
    show(false);
    toggle.focus();
  };
  room.addEventListener('cancel', (e) => {
    if (!panel.hidden) {
      e.preventDefault();
      show(false);
      toggle.focus();
    }
  });
  room.addEventListener('close', () => show(false));
  room.addEventListener('pointerdown', (e) => {
    if (!panel.hidden && !panel.contains(e.target) && !toggle.contains(e.target)) show(false);
  });
  for (const button of panel.querySelectorAll('[data-lens]'))
    button.onclick = () => {
      world?.preset(button.dataset.lens);
      show(false);
    };
  function setNote() {
    $('#lenses').hidden = !world;
    $('#decor').disabled = $('#trinket').disabled = $('#lamplight').disabled = !world;
    note.textContent =
      active?.key !== 'house'
        ? '到海边小屋调整镜头和软装。'
        : world
          ? '拖动画面转动视角，滚轮缩放。按住 Alt 显示物件。'
          : failed
            ? '实时画面暂不可用，已使用静态插画。'
            : loading
              ? '正在点亮小屋…'
              : '静态插画 · 实时画面暂停';
  }
  let previous, place;
  function stop() {
    if (world) previous = world.snapshot();
    world?.dispose();
    world = null;
  }
  function fallback() {
    failed = true;
    stop();
    setNote();
  }
  async function reconcile() {
    if (active.key !== 'house' || active.paused || quality.value === 'still' || failed) {
      stop();
      setNote();
      return;
    }
    if (world && place !== window.maiLifeRoom.settings().cafe) stop();
    if (!world && !loading) {
      loading = true;
      setNote();
      try {
        const { createWorld } = await import('./world.mjs');
        if (active.key === 'house' && !active.paused && quality.value !== 'still') {
          place = window.maiLifeRoom.settings().cafe;
          world = createWorld(view, $('#room-actor'), fallback, { previous, cafe: place });
        }
      } catch (error) {
        console.warn('实时画面不可用', error.message);
        fallback();
      } finally {
        loading = false;
      }
    }
    world?.update({
      ...window.maiLifeRoom.settings(),
      snow: /雪/.test(active.policy.weather),
      rain: /雨|雷/.test(active.policy.weather),
      focus: active.timer.active,
      ornament: $('#trinket').value,
      theme: $('#decor').value,
      lamp: $('#lamplight').checked,
      economy: quality.value === 'eco',
      mail
    });
    setNote();
  }
  const display = $('#wall-display'),
    remember = $('#wall-restore');
  display.onchange = remember.onchange = () => {
    if (wall.value !== 'off') wall.onchange();
  };
  wall.onchange = async () => {
    display.disabled = remember.disabled = wall.disabled = true;
    try {
      wall.value = await api.setMovingWallpaper({
        name: wall.value,
        display: display.value ? Number(display.value) : undefined,
        remember: remember.checked
      });
      if (wall.value === 'off') remember.checked = false;
      $('#wall-note').textContent = wall.value === 'off' ? '已关闭。' : '正在所选屏幕播放，退出 Mai 后关闭。';
    } catch {
      wall.value = 'off';
      $('#wall-note').textContent = '无法连接桌面层，原壁纸已保留。';
    } finally {
      display.disabled = remember.disabled = wall.disabled = false;
    }
  };
  async function measure() {
    const id = ++revision;
    clearTimeout(metricsTimer);
    if (panel.hidden || !$('#performance').open) return;
    const m = world?.metrics();
    try {
      const rows = await api.sceneMetrics();
      if (id !== revision) return;
      $('#performance p').textContent =
        (m ? m.fps + ' 帧/秒 · ' + m.width + ' px · ' + m.calls + ' 次绘制\n' : '') +
        rows.map((r) => r.type + ' · CPU ' + r.cpu.toFixed(1) + '% · ' + r.mb + ' MB').join('\n');
      metricsTimer = setTimeout(measure, 2000);
    } catch {
      $('#performance p').textContent = '暂时无法采样。';
    }
  }
  $('#performance').ontoggle = measure;
  const date = $('#note-date'),
    dates = $('#saved-days'),
    notes = $('#notes'),
    auto = $('#auto-note'),
    result = $('#note-result');
  let dirty = false,
    loaded = '',
    pending = false;
  notes.oninput = () => {
    dirty = true;
    result.textContent = '尚未保存';
  };
  async function journal(action = 'read', day = date.value || undefined) {
    if (pending) return;
    if (action === 'read' && dirty && !confirm('放弃尚未保存的日记？')) {
      date.value = loaded;
      dates.value = loaded;
      return;
    }
    if (action === 'delete' && !confirm('删除这一天的日记？自动整理不会再生成它。')) return;
    pending = true;
    const controls = $('#journal').querySelectorAll('textarea,input,button,select');
    controls.forEach((el) => (el.disabled = true));
    try {
      const data = await api.journal({ action, day, text: notes.value, enabled: auto.checked });
      auto.checked = data.enabled;
      if (action !== 'switch') {
        loaded = date.value = data.day;
        $('#note-facts').textContent = '';
        notes.value = data.text;
        dirty = false;
        notes.placeholder = data.facts || '今天有什么想留下的？';
        dates.replaceChildren(new Option('翻看已写的日记', ''), ...data.dates.map((d) => new Option(d, d)));
        dates.value = data.text ? loaded : '';
      }
      result.textContent =
        { save: '已保存', delete: '已删除', switch: auto.checked ? '自动整理已开启' : '自动整理已关闭' }[
          action
        ] || '';
    } catch {
      date.value = loaded;
      if (action === 'switch') auto.checked = !auto.checked;
      result.textContent = '操作失败，请检查日期和内容。';
    } finally {
      pending = false;
      controls.forEach((el) => (el.disabled = false));
    }
  }
  $('#journal').ontoggle = () => {
    if ($('#journal').open && !dirty) journal();
  };
  auto.onchange = () => journal('switch');
  date.onchange = () => journal();
  dates.onchange = () => journal('read', dates.value || undefined);
  $('#draft-note').onclick = async (e) => {
    if (pending || !loaded || (dirty && !confirm('用新手记替换尚未保存的草稿？'))) return;
    const target = loaded,
      old = notes.value;
    e.currentTarget.disabled = true;
    result.textContent = '麻衣正在整理今天的足迹…';
    try {
      const draft = await api.draftNote(target);
      if (loaded !== target || notes.value !== old) return;
      notes.value = draft.text;
      dirty = true;
      $('#note-facts').textContent = '依据 · ' + draft.facts;
      result.textContent = '草稿未保存，请核对内容。';
    } catch {
      result.textContent = '暂时写不出手记，请检查当天是否有记录。';
    } finally {
      $('#draft-note').disabled = false;
    }
  };
  $('#save-note').onclick = () => journal('save');
  $('#delete-note').onclick = () => journal('delete');
  let hint;
  function reveal() {
    room.classList.remove('subtle');
    clearTimeout(hint);
    hint = setTimeout(() => room.classList.add('subtle'), 3300);
  }
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Alt' && room.open) room.classList.add('explore');
  });
  for (const event of ['keyup', 'blur'])
    window.addEventListener(event, () => room.classList.remove('explore'));
  const nook = $('#nook'),
    button = $('#immerse'),
    workspace = nook.parentNode;
  const actor = nook.querySelector('canvas'),
    player = window.MaiPetSprites.createPlayer(actor.getContext('2d'), true);
  const satellite = window.createMaiSatellite(nook, actor);
  let outfit = 'original',
    assetTicket = 0,
    panoramic = false,
    reacting = false;
  function attire(value) {
    const next = window.MaiPetCatalog.normalize(value?.outfitId);
    if (outfit === next) return;
    outfit = next;
    assetTicket++;
    loadedAsset = false;
    layout();
  }
  let frame,
    loadedAsset = false,
    enabled = localStorage.getItem('mai.nook') === 'true',
    response,
    scroll;
  function draw() {
    clearTimeout(frame);
    if (
      loadedAsset !== true ||
      nook.hidden ||
      document.hidden ||
      room.open ||
      $('dialog[open],.overlay:not(.overlay--hidden)')
    ) {
      satellite(null);
      return;
    }
    const still =
      active?.policy.generating ||
      active?.policy.limited ||
      active?.policy.paused ||
      document.body.classList.contains('quiet-motion');
    if (!reacting) player.setAction(actor.dataset.movePose || 'idle', performance.now());
    const delay = player.draw(performance.now(), !!still);
    if (!still) frame = setTimeout(draw, Math.max(60, delay));
  }
  function layout() {
    const on = (enabled || panoramic) && workspace.clientWidth > 0;
    $('#plain-chat').setAttribute('aria-pressed', String(!enabled && !panoramic));
    $('#panorama').setAttribute('aria-pressed', String(panoramic));
    workspace.classList.toggle('panorama', panoramic);
    button.setAttribute('aria-pressed', String(enabled && !panoramic));
    nook.hidden = !on;
    workspace.classList.toggle('immersed', on);
    workspace.classList.toggle('slim-nook', on && !panoramic && workspace.clientWidth < 780);
    if (on && !loadedAsset) {
      loadedAsset = 'loading';
      const ticket = ++assetTicket;
      window.MaiPetSprites.load(outfit)
        .then((asset) => {
          if (assetTicket !== ticket) return;
          player.setAsset(asset);
          loadedAsset = true;
          player.setAction('idle', performance.now(), true);
          layout();
        })
        .catch(() => {
          loadedAsset = false;
        });
    }
    refreshNook();
    if (loadedAsset === true) draw();
  }
  function refreshNook() {
    const home = window.maiLifeRoom.state;
    const still =
      nook.hidden ||
      loadedAsset !== true ||
      room.open ||
      document.hidden ||
      quality.value === 'still' ||
      workspace.classList.contains('slim-nook') ||
      document.body.classList.contains('quiet-motion') ||
      active?.policy.generating ||
      active?.policy.paused ||
      active?.policy.limited ||
      $('dialog[open],.overlay:not(.overlay--hidden)');
    satellite(
      still
        ? null
        : {
            ...window.maiLifeRoom.settings(),
            ...home?.decor,
            focus: active?.timer.active,
            economy: !panoramic || quality.value === 'eco',
            rain: /雨/.test(active?.policy.weather),
            snow: /雪/.test(active?.policy.weather)
          }
    );
  }
  window.maiWardrobe?.onChanged?.(attire);
  window.maiWardrobe
    ?.get?.()
    .then(attire)
    .catch(() => {});
  $('#plain-chat').onclick = () => {
    panoramic = enabled = false;
    localStorage.setItem('mai.nook', 'false');
    layout();
    $('#message-input').focus();
  };
  $('#panorama').onclick = () => {
    panoramic = !panoramic;
    layout();
    $('#message-input').focus();
  };
  button.onclick = () => {
    if (panoramic) {
      panoramic = false;
      enabled = true;
    } else enabled = !enabled;
    localStorage.setItem('mai.nook', enabled);
    layout();
  };
  new ResizeObserver(layout).observe(workspace);
  $('#messages').addEventListener(
    'scroll',
    () => {
      if (!enabled) return;
      nook.classList.add('dim');
      clearTimeout(scroll);
      scroll = setTimeout(() => nook.classList.remove('dim'), 850);
    },
    { passive: true }
  );
  window.maiStudio = {
    mail(value) {
      mail = value;
      if (active) reconcile();
    },
    update(key, policy, timer, paused) {
      if (active?.key !== key) {
        reveal();
        show(false);
      }
      active = { key, policy, timer, paused };
      if (key !== 'house' || policy.paused) $('#watch').pause();
      refreshNook();
      const daily = window.maiLifeRoom.state;
      $('#chapter').textContent = daily
        ? daily.label + ' · ' + daily.schedule + '\n《' + daily.book + '》 第 ' + daily.page + ' 页'
        : policy.activity || policy.label || '';
      nook.classList.toggle('cafe', daily?.decor.place === 'cafe');
      nook.style.backgroundImage =
        daily?.decor.place === 'cafe'
          ? 'url("studio/cafe.png")'
          : 'url("media/living/house/' + window.seasideLight(policy.weather) + '.png")';
      if (loadedAsset === true) draw();
      window.maiAir.paint(key, paused);
      reconcile();
    },
    async interact(id) {
      window.maiAir.chime(id);
      if (!world) return false;
      world.interact(id);
      await new Promise((resolve) => setTimeout(resolve, 380));
      return true;
    },
    reply(emotion) {
      if ((!enabled && !panoramic) || loadedAsset !== true) return;
      reacting = true;
      clearTimeout(response);
      player.setAction(
        ['happy', 'warm', 'excited', 'shy'].includes(emotion)
          ? 'love'
          : emotion === 'sleepy'
            ? 'sleep'
            : 'wave',
        performance.now(),
        true
      );
      draw();
      response = setTimeout(() => {
        reacting = false;
        player.setAction('idle', performance.now(), true);
        draw();
      }, 2500);
    },
    metrics: () => world?.metrics()
  };
})();
