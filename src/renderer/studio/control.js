(() => {
  const $ = (s) => document.querySelector(s),
    api = window.maiPet,
    room = $('#quiet-room'),
    panel = $('#studio');
  const toggle = $('#studio-toggle'),
    wall = $('#wall');
  let metricsTimer, revision = 0;
  for (const el of panel.querySelectorAll('[type=range]')) {
    const key = 'mai.studio.' + el.id,
      v = localStorage.getItem(key);
    if (v != null) el.value = v;
    el.oninput = () => {
      localStorage.setItem(key, el.value);
      window.maiLiving.sync();
    };
  }
  function show(open) {
    panel.hidden = !open;
    toggle.setAttribute('aria-expanded', String(open));
    measure();
    if (open) {
      $('#journal').open = true;
      panel.scrollTop = 0;
      $('#studio-close').focus();
      if (!api.setMovingWallpaper) return;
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
  toggle.onclick = () => {
    $('#room-tools').hidePopover();
    show(panel.hidden);
  };
  $('#studio-close').onclick = () => {
    show(false);
    $('#scene-more').focus();
  };
  room.addEventListener('cancel', (e) => {
    if (!panel.hidden) {
      e.preventDefault();
      show(false);
      $('#scene-more').focus();
    }
  });
  room.addEventListener('close', () => show(false));
  room.addEventListener('pointerdown', (e) => {
    if (!panel.hidden && !panel.contains(e.target) && !toggle.contains(e.target)) show(false);
  });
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
    try {
      const rows = await api.sceneMetrics();
      if (id !== revision) return;
      $('#performance p').textContent =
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
})();
