(() => {
  const $ = (s) => document.querySelector(s),
    api = window.maiPet,
    room = $('#quiet-room'),
    panel = $('#day-panel'),
    button = $('#day-toggle');
  const watch = $('#watch'),
    cinema = $('#cinema'),
    result = $('#day-feedback');
  let state = null,
    url = '',
    sequence = 0,
    ritualTimer,
    ritualDone,
    cover = false;
  const giftNames = ['月光书签', '贝壳风铃', '蓝色信笺', '海盐糖', '玻璃星星', '小鲸鱼挂件'];
  const giftName = (day) =>
    giftNames[Math.abs(Math.floor(Date.parse(day + 'T00:00:00Z') / 86400000)) % giftNames.length];
  const noteTexts = [
    '我先去读会儿书。回来以后，记得跟我说一声。',
    '晚饭记得吃。冰箱里的布丁是我的。',
    '窗边的位置给你留着。茶凉了，就再泡一壶。',
    '书签夹在上次那一页了。要一起接着读吗？'
  ];
  const plants = { mint: '薄荷', cosmos: '秋英', lavender: '薰衣草' };
  const options = {
    theme: 'decor',
    ornament: 'trinket',
    lamp: 'lamplight',
    seat: 'seat',
    rug: 'rug',
    position: 'position',
    curtain: 'curtain'
  };
  function apply(v) {
    if (!v) return;
    state = v;
    const cafe = v.decor.place === 'cafe';
    for (const [k, id] of Object.entries(options)) {
      if (!Object.hasOwn(v.decor, k)) continue;
      const el = $('#' + id);
      if (el.type === 'checkbox') el.checked = v.decor[k];
      else el.value = v.decor[k];
    }
    $('#trinket option[value=gift]').disabled = !v.collection.length;
    $('#go-cafe').hidden = cafe && room.classList.contains('in-house');
    $('#life-activity').textContent =
      (cafe ? '湘南咖啡馆' : '海边小屋') +
      ' · ' +
      v.season +
      '日\n' +
      v.label +
      '  /  ' +
      v.mood +
      ' · 最近喜欢' +
      v.interest +
      '\n《' +
      v.book +
      '》 · 第 ' +
      v.page +
      ' 页';
    button.textContent = v.delivery ? '包裹到了' : v.note ? '有张便签' : '今日小屋';
    $('#parcel').hidden = !v.delivery;
    $('#collection').textContent = v.collection.length
      ? '收到的礼物 · ' + v.collection.map((day) => giftName(day) + '（' + day + '）').join('、')
      : '';
    $('#footprints').replaceChildren(
      ...v.events
        .slice()
        .reverse()
        .map((e) => {
          const li = document.createElement('li');
          li.textContent = e.day + '  ' + e.label;
          return li;
        })
    );
    $('#postit').textContent = v.note
      ? v.note.day + '\n\n' + noteTexts[v.note.index] + '\n\n—— 麻衣'
      : '桌角暂时没有新的便签。';
    $('#get-note').hidden = !!v.note;
    $('#dismiss-note').hidden = !v.note;
    $('#growth').textContent = v.seed
      ? v.planted +
        ' 种下的' +
        plants[v.seed] +
        ' · ' +
        ['刚播种', '冒芽了', '长出新叶', '快长大了', v.seed === 'mint' ? '可以摘叶泡茶了' : '开花了'][v.stage]
      : '花盆空着，挑一颗种子吧。';
    $('#planter').dataset.seed = v.seed;
    $('#planter').dataset.stage = v.stage;
    $('#water').disabled = !v.seed || v.watered;
    $('#water').textContent = v.watered ? '今天浇过了' : '浇水';
    $('#plant').textContent = v.seed ? '重新种植' : '播种';
    if (v.blocked) result.textContent = '存档已保护，暂时无法更改。';
    window.maiLiving?.sync();
  }
  async function act(action, args = {}) {
    try {
      const v = await api.home({ action, ...args });
      apply(v);
      return true;
    } catch {
      result.textContent = '这次没有保存成功，请检查小屋存档。';
      return false;
    }
  }
  api.onHome?.((v) => {
    sequence++;
    apply(v);
  });
  function show(open) {
    panel.hidden = !open;
    button.setAttribute('aria-expanded', String(open));
    if (open) {
      $('#day-close').focus();
      $('#studio-toggle').getAttribute('aria-expanded') === 'true' && $('#studio-toggle').click();
    }
  }
  function tab(id) {
    for (const el of panel.querySelectorAll('[data-page]')) el.hidden = el.dataset.page !== id;
    for (const el of panel.querySelectorAll('[data-day]'))
      el.setAttribute('aria-pressed', String(el.dataset.day === id));
    result.textContent = '';
  }
  panel.querySelectorAll('[data-day]').forEach((el) => (el.onclick = () => tab(el.dataset.day)));
  tab('home');
  button.onclick = () => {
    show(panel.hidden);
    if (!panel.hidden) {
      tab(state?.note && !state.delivery ? 'letter' : 'home');
      act('read');
    }
  };
  $('#day-close').onclick = () => {
    show(false);
    button.focus();
  };
  room.addEventListener('pointerdown', (e) => {
    if (
      !panel.hidden &&
      !panel.contains(e.target) &&
      !button.contains(e.target) &&
      !cinema.contains(e.target)
    )
      show(false);
  });
  $('#studio-toggle').addEventListener('click', () => show(false));
  room.addEventListener('cancel', (e) => {
    if (ritualDone) {
      e.preventDefault();
      ritualDone();
      return;
    }
    if (cover) {
      e.preventDefault();
      expand(false);
      return;
    }
    if (!panel.hidden) {
      e.preventDefault();
      show(false);
      button.focus();
    }
  });
  async function travel(place) {
    if (await act('decor', { key: 'place', value: place })) {
      window.maiLiving.go('house');
      show(false);
    }
  }
  $('#go-cafe').onclick = () => travel('cafe');
  $('#go-house').onclick = () => travel('house');
  $('#receive').onclick = async () => {
    const day = state?.delivery;
    if (day && (await act('parcel'))) {
      window.maiLiving.go('house');
      result.textContent = '收到「' + giftName(day) + '」。可以在布置里给礼盒换个位置。';
    }
  };
  panel.querySelectorAll('[data-do]').forEach(
    (el) =>
      (el.onclick = async () => {
        if (await act('activity', { id: el.dataset.do })) {
          window.maiLiving.go('house');
          if (el.dataset.do === 'music' && $('[data-sound]').getAttribute('aria-pressed') !== 'true')
            $('[data-sound]').click();
          show(false);
        }
      })
  );
  $('#plant').onclick = () => {
    if (!state?.seed || confirm('换掉当前植物，重新播种？')) act('plant', { seed: $('#seed').value });
  };
  $('#water').onclick = () => act('water');
  $('#get-note').onclick = () => act('note');
  $('#dismiss-note').onclick = () => act('dismiss');
  for (const [key, id] of Object.entries(options)) {
    const el = $('#' + id);
    el.addEventListener('change', async () => {
      const ok = await act('decor', { key, value: el.type === 'checkbox' ? el.checked : el.value });
      if (!ok) $('#quality-note').textContent = '未保存布置，请重试。';
    });
  }
  function expand(on) {
    cover = on;
    cinema.classList.toggle('expanded', on);
    if (on) show(false);
  }
  $('#pick-film').onclick = () => $('#film-file').click();
  function clear() {
    watch.pause();
    watch.removeAttribute('src');
    watch.load();
    if (url) URL.revokeObjectURL(url);
    url = '';
    cinema.hidden = true;
    expand(false);
    $('#theatre').disabled = $('#clear-film').disabled = true;
    window.maiLiving?.sync();
  }
  function play(file) {
    clear();
    if (!file || !file.size || !/\.(webm|mp4|m4v|mov)$/i.test(file.name)) {
      result.textContent = '请选择非空的本地视频。';
      return;
    }
    url = URL.createObjectURL(file);
    watch.src = url;
    cinema.hidden = false;
    $('#theatre').disabled = $('#clear-film').disabled = false;
    window.maiLiving.go('house');
    watch.play().catch(() => {
      if (url) result.textContent = '请点击播放，或选择本机支持的 MP4 / WebM 视频。';
    });
  }
  $('#film-file').onchange = (e) => {
    const f = e.target.files[0];
    if (f) play(f);
    e.target.value = '';
  };
  $('#clear-film').onclick = clear;
  $('#theatre').onclick = () => expand(true);
  $('#shrink').onclick = () => {
    if (cover) expand(false);
    else clear();
  };
  watch.onplaying = () => {
    if (!room.open || document.hidden) {
      watch.pause();
      return;
    }
    act('movie', { playing: true });
    window.maiLiving.sync();
  };
  watch.onpause = () => {
    act('movie', { playing: false });
    window.maiLiving.sync();
  };
  watch.ondblclick = () => expand(!cover);
  watch.onloadeddata = () => window.maiLiving.sync();
  watch.onerror = () => {
    if (url) {
      clear();
      show(true);
      tab('cinema');
      result.textContent = '这段视频无法解码，请换一个文件。';
    }
  };
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) watch.pause();
  });
  room.addEventListener('close', () => {
    show(false);
    clear();
    ritualDone?.(false);
  });
  window.addEventListener('pagehide', () => {
    if (url) URL.revokeObjectURL(url);
  });
  $('#rituals').checked = localStorage.getItem('mai.ritual') === 'yes';
  $('#rituals').onchange = (e) => localStorage.setItem('mai.ritual', e.target.checked ? 'yes' : 'no');
  function ritual(night) {
    if (ritualDone) return;
    show(false);
    window.maiLiving.go('house');
    watch.pause();
    const stage = $('#ritual');
    stage.hidden = false;
    stage.dataset.phase = night ? 'evening' : 'morning';
    const cafe = state?.decor.place === 'cafe';
    stage.querySelector('p').textContent = night
      ? '书签已经夹好了。晚安，明天见。'
      : cafe ? '早。今天坐窗边吧。' : '早。今天也把窗帘拉开吧。';
    room.classList.toggle('nightfall', night);
    const key = cafe ? 'lamp' : 'curtain';
    $(cafe ? '#lamplight' : '#curtain').checked = night;
    act('decor', { key, value: night });
    window.maiLiving.sync();
    ritualDone = (finish = true) => {
      clearTimeout(ritualTimer);
      stage.hidden = true;
      room.classList.remove('nightfall');
      ritualDone = null;
      if (night && finish && room.open) room.close();
    };
    ritualTimer = setTimeout(ritualDone, document.body.classList.contains('quiet-motion') ? 1200 : 4000);
  }
  $('#sleep-in').onclick = () => ritual(true);
  $('#skip-night').onclick = () => ritualDone?.();
  function checkClock() {
    if (
      !room.open ||
      ritualDone ||
      !$('#rituals').checked ||
      document.hidden ||
      url ||
      document.querySelector('#mai-mail[open],#mai-reel[open]') ||
      !panel.hidden ||
      !$('#studio').hidden
    )
      return;
    const date = new Date(),
      h = date.getHours(),
      part = h >= 22 ? 'night' : h >= 5 && h < 10 ? 'day' : '';
    if (!part) return;
    const stamp = date.toDateString() + part;
    if (localStorage.getItem('mai.lastRitual') === stamp) return;
    localStorage.setItem('mai.lastRitual', stamp);
    ritual(part === 'night');
  }
  room.addEventListener('toggle', () => {
    if (room.open) {
      cinema.hidden = !url;
      checkClock();
    }
  });
  setInterval(checkClock, 60000);
  window.maiLifeRoom = {
    get state() {
      return state;
    },
    load(data) {
      if (!state && data) apply(data);
    },
    settings() {
      return {
        spot: state?.spot,
        activity: state?.activity,
        delivery: state?.delivery,
        stage: state?.stage,
        seed: state?.seed,
        position: $('#position').value,
        seat: $('#seat').value,
        rug: $('#rug').value,
        curtain: $('#curtain').checked,
        video: url && watch.readyState >= 2 ? watch : null,
        cafe: state?.decor.place === 'cafe'
      };
    },
    cinema() {
      show(true);
      tab('cinema');
    },
    project(blob) {
      if (!room.open) window.maiLiving.open('house');
      play(new File([blob], '回忆.webm', { type: 'video/webm' }));
    },
    async move(id) {
      return act('activity', { id });
    }
  };
  if (api.home) {
    const ticket = ++sequence;
    api
      .home({ action: 'read' })
      .then((v) => {
        if (ticket === sequence) apply(v);
      })
      .catch(() => {});
  }
})();
