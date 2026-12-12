(() => {
  const api = window.maiPet;
  const $ = (selector) => document.querySelector(selector);
  const room = $('#quiet-room');
  const choices = $('#room-choices');
  const scenes = {
    tea: ['清晨的红茶', '茶还热着，慢慢来。'],
    desk: ['午后书桌', '你忙你的，我在旁边看会儿书。'],
    coast: ['湘南海边的晚班电车', '等下一班电车经过，我们再走吧。'],
    rain: ['窗外的雨', '雨一时半会儿停不了。再坐一会儿？'],
    festival: ['夏日烟花', '抬头。下一朵应该快了。'],
    night: ['深夜的房间', '灯先留着。困了就去睡吧。']
  };
  let policy = {},
    manual = '',
    timer = {},
    days = 0;
  let host,
    clip,
    current,
    restart,
    fade,
    clock,
    refresh,
    version = 0;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const poster = (key) => 'url("media/living/' + key + '.jpg")';
  function automatic(date) {
    const hour = date.getHours();
    if (/雨|雷/.test(policy.weather)) return 'rain';
    if (timer.active && timer.mode !== 'rest') return 'desk';
    if (hour < 5 || hour >= 22) return 'night';
    if (hour >= 19) return [6, 7, 8].includes(date.getMonth() + 1) ? 'festival' : 'night';
    if (hour >= 17 || policy.key === 'personal-outing') return 'coast';
    if (hour < 9 || ['lunch', 'slow-morning'].includes(policy.key)) return 'tea';
    return 'desk';
  }
  function target() {
    if ($('#mai-reel[open],#mai-mail[open]')) return null;
    if (room.open) return $('.room-view');
    if ($('.overlay:not(.overlay--hidden):not(#moments-overlay),#image-region[open]')) return null;
    if ($('#moments-overlay:not(.overlay--hidden)')) return $('.scene-coast');
    if ($('#companion-page[open]')) {
      return $('#companion-page iframe:not([hidden])')?.contentDocument?.querySelector(
        '.panel:not(.is-hidden) #study-desk'
      );
    }
    return $('.runtime-welcome .scene-tea');
  }
  const visible = new IntersectionObserver(([entry]) => {
    if (entry.target !== host || !clip) return;
    if (entry.isIntersecting && !restart) clip.play().catch(() => {});
    else clip.pause();
  });
  function clearClip() {
    clearTimeout(restart);
    restart = null;
    visible.disconnect();
    if (!clip) return;
    clip.pause();
    clip.removeAttribute('src');
    clip.load();
    clip.remove();
    clip = null;
  }
  function sync() {
    const now = new Date();
    const next = target();
    const key =
      (room.open && manual) ||
      (next?.id === 'study-desk' ? 'desk' : next?.classList.contains('scene-coast') ? 'coast' : automatic(now));
    const quiet =
      document.hidden ||
      policy.paused ||
      policy.limited ||
      reduced.matches ||
      document.body.dataset.maiMotion !== 'full';
    document.body.classList.toggle('quiet-motion', !!quiet);
    if (room.open) {
      room.querySelector('h2').textContent = scenes[key][0];
      room.querySelector('p').textContent = scenes[key][1];
      const season = ['冬', '春', '夏', '秋'][Math.floor(((now.getMonth() + 1) % 12) / 3)];
      room.dataset.season = season;
      room.querySelector('small').textContent = [
        season + '日',
        policy.weather,
        timer.active ? timer.label : policy.label,
        days && '一起聊过 ' + days + ' 天'
      ]
        .filter(Boolean)
        .join('　·　');
      for (const button of choices.children) button.setAttribute('aria-pressed', button.dataset.key === manual);
    }
    ambience(key);
    if (next !== host || current !== key) {
      clearClip();
      host?.classList.remove('scene-playing');
      host = next;
      current = key;
      if (host) {
        host.style.backgroundImage = poster(key);
        host.dataset.landscape = key;
      }
    }
    if (!host || quiet || policy.generating) {
      clearClip();
      return;
    }
    if (clip) return;
    host.classList.add('scene-playing');
    clip = host.ownerDocument.createElement('video');
    clip.className = 'living-clip';
    clip.muted = true;
    clip.loop = !['coast', 'festival'].includes(key);
    clip.src = 'media/living/' + key + '.mp4';
    clip.addEventListener('ended', () => {
      restart = setTimeout(
        () => {
          restart = null;
          if (host && clip) {
            visible.unobserve(host);
            visible.observe(host);
          }
        },
        key === 'coast' ? 45000 : 18000
      );
    });
    clip.addEventListener('error', () => {
      if (clip?.error) clearClip();
    });
    host.prepend(clip);
    visible.observe(clip.parentElement);
  }
  async function reload() {
    const ticket = ++version;
    clearTimeout(refresh);
    if (document.hidden) return sync();
    try {
      const state = await api.getScene?.();
      if (ticket !== version) return;
      if (state) policy = state;
    } catch {
      policy.limited = true;
    }
    sync();
    refresh = setTimeout(reload, Math.max(1000, Math.min(60000, Date.parse(policy.endsAt) - Date.now() || 60000)));
  }
  // 环境音由用户开启，噪声经过低通滤波与缓慢起伏，退出时释放音频设备。
  let audio,
    filter,
    volume,
    sounding = false;
  function ambience(key) {
    const play = sounding && room.open && !document.hidden && !policy.paused && !$('#mai-reel[open]');
    if (!play && audio) {
      audio.close().catch(() => {});
      audio = null;
    }
    if (play && !audio) {
      audio = new AudioContext();
      const source = audio.createBufferSource();
      source.buffer = audio.createBuffer(1, audio.sampleRate * 5, audio.sampleRate);
      const samples = source.buffer.getChannelData(0);
      for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
      source.loop = true;
      filter = audio.createBiquadFilter();
      volume = audio.createGain();
      volume.gain.value = 0;
      const swell = audio.createOscillator(),
        depth = audio.createGain();
      swell.frequency.value = 0.115;
      depth.gain.value = 0.018;
      swell.connect(depth).connect(volume.gain);
      source.connect(filter).connect(volume).connect(audio.destination);
      source.start();
      swell.start();
    }
    if (play) {
      filter.frequency.setTargetAtTime(
        { rain: 2200, coast: 620, tea: 930, desk: 450, night: 300, festival: 540 }[key],
        audio.currentTime,
        0.35
      );
      volume.gain.setTargetAtTime(key === 'rain' ? 0.045 : 0.085, audio.currentTime, 0.25);
    }
    $('[data-sound]').textContent = '环境音 · ' + (sounding ? '开' : '关');
    $('[data-sound]').setAttribute('aria-pressed', sounding);
  }
  function tick() {
    const seconds = Math.max(0, Math.ceil(((timer.endAt || 0) - Date.now()) / 1000));
    room.querySelector('time').textContent = seconds
      ? [Math.floor(seconds / 60), seconds % 60].map((x) => String(x).padStart(2, '0')).join(':')
      : new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit', hour12: false });
    $('[data-focus]').textContent = seconds ? '结束计时' : '专注 25 分钟';
  }
  function wake() {
    room.classList.remove('resting');
    clearTimeout(fade);
    fade = setTimeout(() => {
      if (
        choices.hidden &&
        !room.querySelector(':focus-visible') &&
        !document.body.classList.contains('quiet-motion')
      )
        room.classList.add('resting');
    }, 5500);
  }
  function expand(show) {
    choices.hidden = !show;
    $('[data-switch]').setAttribute('aria-expanded', show);
    wake();
  }
  for (const key of ['', ...Object.keys(scenes)]) {
    const button = document.createElement('button');
    button.dataset.key = key;
    button.textContent = key ? scenes[key][0].replace('湘南海边的', '') : '跟随时间';
    if (key) button.style.backgroundImage = poster(key);
    button.onclick = () => {
      manual = key;
      expand(false);
      sync();
      $('[data-switch]').focus();
    };
    choices.append(button);
  }
  function open(key = '') {
    manual = key;
    room.showModal();
    expand(false);
    tick();
    sync();
    reload();
    mailbox();
    clock = setInterval(tick, 1000);
    api
      .getTimerState?.()
      .then(updateTimer)
      .catch(() => {});
  }
  function updateTimer(state) {
    timer = state || {};
    tick();
    sync();
  }
  api.onTimerState?.(updateTimer);
  api
    .getTimerState?.()
    .then(updateTimer)
    .catch(() => {});
  $('#room-open').onclick = () => open();
  $('[data-switch]').onclick = () => expand(choices.hidden);
  $('[data-leave]').onclick = () => room.close();
  $('[data-talk]').onclick = () => {
    room.close();
    window.maiPages?.close();
    if ($('#moments-overlay:not(.overlay--hidden)')) $('#close-moments').click();
    $('#message-input').focus();
  };
  $('[data-sound]').onclick = () => {
    sounding = !sounding;
    sync();
  };
  $('[data-focus]').onclick = async (event) => {
    const button = event.currentTarget;
    button.disabled = true;
    try {
      const state = await api.getTimerState();
      if (state.active && !confirm('结束当前的「' + state.label + '」计时？')) return;
      updateTimer(
        state.active
          ? await api.cancelTimer()
          : await api.startTimer({ minutes: 25, mode: 'study', label: '一起专注' })
      );
    } catch {
      room.querySelector('small').textContent = '计时暂时不可用，请稍后再试。';
    } finally {
      button.disabled = false;
    }
  };
  for (const name of ['keydown', 'pointermove', 'pointerdown', 'focusin']) room.addEventListener(name, wake);
  room.addEventListener('close', () => {
    clearInterval(clock);
    clearTimeout(fade);
    sounding = false;
    sync();
  });

  const mail = $('#mai-mail'),
    form = $('#mail-form'),
    date = form.querySelector('input');
  let hearts = new Set(),
    mailVersion = 0;
  function localDate(d) {
    return new Date(+d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  }
  async function mailbox(input) {
    const ticket = ++mailVersion;
    const status = mail.querySelector('[role=status]');
    try {
      const data = input ? await api.changeMailbox(input) : await api.getMailbox?.();
      if (!data || ticket !== mailVersion) return;
      days = data.days;
      hearts = new Set(data.hearts);
      for (const button of document.querySelectorAll('.moment-heart')) like(button);
      const waiting = data.letters.some((x) => x.due && !x.opened);
      $('#room-open').toggleAttribute('data-waiting', waiting);
      for (const button of document.querySelectorAll('[data-mail-open]'))
        button.textContent = waiting ? '有信待拆' : '未来信箱';
      const list = $('#mail-list');
      list.replaceChildren();
      status.textContent =
        input?.action === 'write' ? '已封好，等那一天再见。' : !data.letters.length ? '信箱还是空的。' : '';
      for (const item of data.letters) {
        const article = document.createElement('article'),
          row = document.createElement('div');
        const title = document.createElement('strong'),
          remove = document.createElement('button');
        title.textContent = item.day + (item.opened ? ' · 已拆' : item.due ? ' · 已送达' : ' · 等待送达');
        row.append(title);
        if (item.due && !item.opened) {
          const read = document.createElement('button');
          read.textContent = '拆信';
          read.onclick = () => mailbox({ action: 'open', id: item.id });
          row.append(read);
        }
        remove.textContent = '删除';
        remove.onclick = () => {
          if (confirm('永久删除这封信？')) mailbox({ action: 'delete', id: item.id });
        };
        row.append(remove);
        article.append(row);
        if (item.opened) {
          const body = document.createElement('p');
          body.textContent = item.body;
          article.append(body);
        }
        list.append(article);
      }
      if (room.open) sync();
      return true;
    } catch {
      status.textContent = '操作失败，请检查本地数据状态。';
      return false;
    }
  }
  for (const button of document.querySelectorAll('[data-mail-open]'))
    button.onclick = () => {
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);
      date.min = localDate(tomorrow);
      if (!date.value) date.value = date.min;
      mail.showModal();
      mailbox();
    };
  form.onsubmit = async (event) => {
    event.preventDefault();
    const button = form.querySelector('button');
    button.disabled = true;
    if (await mailbox({ action: 'write', day: date.value, body: form.querySelector('textarea').value })) {
      form.reset();
      date.value = date.min;
    }
    button.disabled = false;
  };
  function like(button) {
    const liked = hearts.has(button.dataset.id);
    button.setAttribute('aria-pressed', liked);
    button.textContent = liked ? '♥' : '♡';
  }
  function postcard(article, moment) {
    const heart = document.createElement('button');
    heart.className = 'moment-heart';
    heart.dataset.id = moment.id;
    heart.setAttribute('aria-label', '喜欢这条动态');
    heart.onclick = async () => {
      heart.disabled = true;
      if ((await mailbox({ action: 'heart', id: moment.id, liked: !hearts.has(moment.id) })) === false)
        heart.textContent = '重试';
      heart.disabled = false;
    };
    like(heart);
    article.querySelector('header, .moment-card__header').append(heart);
    const key = Object.entries({
      rain: /雨/,
      festival: /烟花|花火/,
      coast: /海边|电车|海风/,
      tea: /红茶|早餐/,
      night: /深夜|台灯/,
      desk: /书桌|剧本/
    }).find(([, pattern]) => pattern.test(moment.content))?.[0];
    if (key) {
      const cover = document.createElement('button');
      cover.className = 'souvenir';
      cover.style.backgroundImage = poster(key);
      cover.setAttribute('aria-label', '去看看 · ' + scenes[key][0]);
      cover.onclick = () => open(key);
      article.append(cover);
    }
  }
  window.maiLiving = {
    postcard,
    sync,
    respond(row, emotion) {
      if (['happy', 'shy', 'excited', 'warm'].includes(emotion)) row?.classList.add('warm-reply');
    }
  };
  const observer = new MutationObserver(sync);
  for (const node of document.querySelectorAll('dialog,.overlay,body'))
    observer.observe(node, { attributes: true, attributeFilter: ['open', 'class', 'data-mai-motion'] });
  observer.observe($('#messages'), { childList: true });
  observer.observe($('#companion-page'), {
    attributes: true,
    subtree: true,
    attributeFilter: ['hidden', 'open', 'data-title'],
    childList: true
  });
  document.addEventListener(
    'load',
    (event) => {
      if (event.target.tagName !== 'IFRAME') return;
      const panel = event.target.contentDocument?.querySelector('#study-desk')?.closest('.panel');
      if (panel) observer.observe(panel, { attributes: true, attributeFilter: ['class'] });
      sync();
    },
    true
  );
  api.onScenePolicy?.((state) => {
    policy = { ...policy, ...state };
    sync();
  });
  reduced.addEventListener('change', sync);
  document.addEventListener('visibilitychange', reload);
  window.addEventListener('focus', reload);
  let today = localDate(new Date());
  setInterval(() => {
    if (!document.hidden && localDate(new Date()) !== today) {
      today = localDate(new Date());
      mailbox();
    }
  }, 60000);
  reload();
  mailbox();
})();
