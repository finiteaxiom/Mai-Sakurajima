(() => {
  const api = window.maiPet;
  const $ = (selector) => document.querySelector(selector);
  const room = $('#quiet-room');
  const choices = $('#room-choices');
  const scenes = {
    ...window.maiSeasons.art,
    house: ['海边小屋', '点一点屋里的物件。'],
    train: ['深夜列车', '等过了隧道，就能看到灯了。'],
    aquarium: ['蓝色水族馆', '那条鲸鲨好像又绕回来了。'],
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
  const seasons = window.maiSeasons;
  let special = '';
  function automatic(date) {
    const hour = date.getHours();
    const month = date.getMonth() + 1;
    if (timer.active && timer.mode !== 'rest') return 'desk';
    if (special === '生日快乐' || special.includes('周年') || special === '跨年的钟声') return 'festival';
    if (special === '冬夜的灯') return 'lights';
    if (/雪/.test(policy.weather)) return 'snow';
    if (/雨|雷/.test(policy.weather)) return 'rain';
    if (hour < 5 || hour >= 22) return 'night';
    if (hour >= 19)
      return [6, 7, 8].includes(month)
        ? date.getDate() % 2
          ? 'lanterns'
          : 'festival'
        : month === 12
          ? 'lights'
          : 'night';
    if (hour < 9 || ['lunch', 'slow-morning'].includes(policy.key)) return 'tea';
    if (hour >= 18) return 'coast';
    if (hour >= 15 || policy.key === 'personal-outing' || (date.getDay() === 0 && hour >= 10)) {
      const pair = [
        ['snow', 'snow'],
        ['station', 'campus'],
        ['beach', 'lanterns'],
        ['ginkgo', 'library']
      ][Math.floor((month % 12) / 3)];
      return pair[date.getDate() % 2];
    }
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
    return $('#mai-room').hidden ? $('.runtime-welcome .scene-tea') : $('#mai-art');
  }
  const visible = new IntersectionObserver((entries) => {
    const entry = entries.at(-1);
    const video = clip;
    if (!video || entry.target !== host) return;
    if (entry.isIntersecting && !restart) {
      video.play().catch((error) => {
        if (video === clip && error.name !== 'AbortError') clearClip();
      });
    } else video.pause();
  });
  let clipStart;
  function clearClip() {
    clearTimeout(clipStart);
    clearTimeout(restart);
    restart = null;
    visible.disconnect();
    host?.classList.remove('scene-playing');
    if (!clip) return;
    if (clip.hasAttribute('src')) {
      clip.pause();
      clip.removeAttribute('src');
      clip.load();
    }
    clip.remove();
    clip = null;
  }
  function sync() {
    const now = new Date();
    const next = target();
    const glass = next?.id === 'mai-art';
    const key =
      (glass && next.dataset.place) ||
      (room.open && manual) ||
      (next?.id === 'study-desk'
        ? 'desk'
        : next?.classList.contains('scene-coast')
          ? 'coast'
          : automatic(now));
    const quiet =
      document.hidden || document.body.classList.contains('eco-session') ||
      (room.open && room.classList.contains('paused-scene')) ||
      policy.paused ||
      policy.limited ||
      (glass && next.hasAttribute('data-still')) ||
      reduced.matches ||
      document.body.dataset.maiMotion !== 'full';
    document.body.classList.toggle('quiet-motion', !!quiet);
    seasons.sync(key, Boolean(quiet || policy.generating || !choices.hidden), timer, policy, special);
    if (room.open) {
      $('[data-promise]').hidden = !policy.due || timer.active;
      $('[data-promise]').textContent = '有个约定到期了 · 查看';
      room.querySelector('h2').textContent = key==='house'&&window.maiLifeRoom.settings().cafe?'湘南咖啡馆':scenes[key][0];
      room.querySelector('.room-caption p').textContent =
        !manual && special ? '今天给你留了封信。要拆开看看吗？' : scenes[key][1];
      room.dataset.occasion = !manual && special ? special : '';
      if (!manual && special) room.querySelector('h2').textContent = special;
      const season = ['冬', '春', '夏', '秋'][Math.floor(((now.getMonth() + 1) % 12) / 3)];
      room.dataset.season = season;
      room.querySelector('.room-caption small').textContent = [
        season + '日',
        policy.weather,
        timer.active ? timer.label : policy.label,
        days && '一起聊过 ' + days + ' 天'
      ]
        .filter(Boolean)
        .join('　·　');
      const place = key === 'house' && window.maiLifeRoom.settings().cafe ? 'cafe' : key;
      for (const button of choices.querySelectorAll('[data-key]')) {
        button.toggleAttribute('data-current', button.dataset.key === place);
        button.setAttribute('aria-pressed', button.dataset.key === (manual ? place : ''));
      }
    }
    if (next !== host || current !== key) {
      clearClip();
      host?.classList.add('still-season');
      host = next;
      current = key;
      if (host) {
        if (glass) {
          seasons.backdrop(host, key);
          const [width, height] = window.MaiSceneSizes[key];
          host.style.setProperty('--ratio', width / height);
        } else seasons.landscape(host, key);
        host.dataset.landscape = key;
      }
    }
    window.maiSeaside.update(
      room.open ? key : '',
      policy,
      timer,
      quiet || policy.generating || next !== $('.room-view') || !choices.hidden
    );
    const home = !$('#mai-room').hidden;
    const audible = !document.hidden && !policy.paused && !$('#mai-reel[open]') && $('#watch').paused;
    if (home) $('#mai-room').dispatchEvent(new CustomEvent('listening', {detail: glass && audible}));
    ambience(key, glass, audible);
    if (host) host.classList.toggle('still-season', Boolean(quiet || policy.generating));
    if (!host || key === 'house' || quiet || policy.generating || (!glass && !room.open && seasons.scenic(key))) {
      clearClip();
      return;
    }
    if (clip) return;
    const video = host.ownerDocument.createElement('video');
    clip = video;
    video.className = 'living-clip';
    video.muted = true;
    video.loop = glass || room.open || !['coast', 'festival'].includes(key);
    video.setAttribute('aria-hidden', 'true');
    video.addEventListener('playing', () => {
      if (video === clip) host.classList.add('scene-playing');
    }, { once: true });
    video.addEventListener('ended', () => {
      if (video !== clip || video.loop) return;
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
    video.addEventListener('error', () => {
      if (video === clip) clearClip();
    });
    // Keep the poster underneath and seasonal particles above the character.
    (host.querySelector('.season-art') || host).prepend(video);
    // Show the illustration immediately. Avoid allocating decoders for fleeting visits.
    const source = 'media/living/' + (glass || room.open ? 'motion/' : '') + key + '.mp4';
    clipStart = setTimeout(() => {
      if (clip !== video) return;
      video.src = source;
      visible.observe(host);
    }, 240);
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
    refresh = setTimeout(
      reload,
      Math.max(1000, Math.min(60000, Date.parse(policy.endsAt) - Date.now() || 60000))
    );
  }
  let sounding = false;
  function ambience(key, glass, audible) {
    const home = glass && $('#mai-sound').getAttribute('aria-pressed') === 'true';
    window.maiSeasons.listen(key, (home || (sounding && room.open)) && audible);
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
        choices.hidden && !room.querySelector(':popover-open') &&
        !room.querySelector(':focus-visible') &&
        !document.body.classList.contains('quiet-motion')
      )
        room.classList.add('resting');
    }, 5500);
  }
  function expand(show) {
    choices.hidden = !show;
    sync();
    $('[data-switch]').setAttribute('aria-expanded', show);
    wake();
    if (show) choices.querySelector('[aria-pressed=true]')?.focus();
    else if (choices.contains(document.activeElement)) $('[data-switch]').focus();
  }
  room.addEventListener('cancel', event => {
    if (event.defaultPrevented || choices.hidden) return;
    event.preventDefault();
    expand(false);
    $('[data-switch]').focus();
  });
  for (const key of ['', ...Object.keys(scenes), 'cafe']) {
    const button = document.createElement('button');
    button.dataset.key = key;
    button.textContent = key === 'cafe' ? '湘南咖啡馆' : key ? scenes[key][0].replace('湘南海边的', '') : '跟随时间';
    if (key === 'cafe') button.style.backgroundImage = 'url("studio/cafe.png")';
    else if (key) seasons.backdrop(button, key);
    button.onclick = () => {
      if (key === 'cafe' || key === 'house') {
        if (window.maiLifeRoom.settings().cafe !== (key === 'cafe')) {
          $('#go-' + key).click();
          return;
        }
        manual = 'house';
      } else manual = key;
      expand(false);
      if (!document.body.classList.contains('quiet-motion')) {
        $('.room-view').animate([{opacity:0.72},{opacity:1}], {duration:230, easing:'ease-out'});
      }
      $('[data-switch]').focus();
    };
    choices.append(button);
  }
  function open(key = '') {
    const preferred = localStorage.getItem('mai.preferred-place');
    const selected = key || preferred;
    manual = selected === 'cafe' ? 'house' : Object.hasOwn(scenes, selected) ? selected : '';
    if (room.open) { expand(false); return; }
    room.showModal();
    if (!key && manual === 'house' && window.maiLifeRoom.settings().cafe !== (selected === 'cafe'))
      $('#go-' + selected).click();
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
    $('#mai-room').dispatchEvent(new CustomEvent('timer', { detail: timer }));
    tick();
    sync();
  }
  api.onTimerState?.(updateTimer);
  api
    .getTimerState?.()
    .then(updateTimer)
    .catch(() => {});
  $('[data-promise]').onclick = () => {
    room.close();
    window.maiPages.open('promises');
  };
  $('[data-home]').onclick = () => {
    if (window.maiLifeRoom.settings().cafe) { $('#go-house').click(); return; }
    manual = 'house';
    expand(false);
  };
  $('#room-open').onclick = () => open();
  $('[data-switch]').onclick = () => expand(choices.hidden);
  $('[data-leave]').onclick = () => room.close();
  $('[data-talk]').onclick = () => {
    window.maiComfort?.offerPlace(current === 'house' && window.maiLifeRoom.settings().cafe ? '湘南咖啡馆' : scenes[current][0]);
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
      const target = room.open ? '.room-caption small' : '#mai-room output';
      $(target).textContent = '计时暂时不可用，请稍后再试。';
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
      window.maiStudio.mail(data.letters.some(letter=>letter.due&&!letter.opened));
      window.maiSeaside.collect(data.keepsakes);
      days = data.days;
      special = data.special || '';
      const birthday = $('#birthday-form input');
      if (!mail.open || birthday.dataset.saved !== data.birthday) birthday.value = data.birthday || '';
      birthday.dataset.saved = data.birthday || '';
      $('#special-dates p').textContent = data.first
        ? '最早保留的聊天在 ' + data.first + '，最长连续聊天 ' + data.longest + ' 天。'
        : '开始聊天后，这里会记下你们相遇的日子。';
      $('#time-cards').replaceChildren(
        ...(data.cards || []).map((card) => {
          const details = document.createElement('details'),
            summary = document.createElement('summary'),
            body = document.createElement('p');
          summary.textContent = '麻衣来信 · ' + card.title + '　' + card.day;
          body.textContent = card.body;
          details.append(summary, body);
          return details;
        })
      );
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
      sync();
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
  $('#birthday-form').onsubmit = async (event) => {
    event.preventDefault();
    const value = $('#birthday-form input').value.trim();
    const ok = await mailbox({ action: 'birthday', value });
    mail.querySelector('[role=status]').textContent = ok
      ? value
        ? '生日已记下。'
        : '已清除生日。'
      : '请检查月日格式和本地数据。';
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
      station: /樱花|站台/,
      campus: /校园|放学/,
      ginkgo: /银杏|落叶/,
      library: /图书馆|小说/,
      lights: /圣诞/,
      snow: /雪/,
      lanterns: /夏日祭|灯笼/,
      beach: /海滩|沙滩/,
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
      seasons.backdrop(cover, key);
      cover.setAttribute('aria-label', '去看看 · ' + scenes[key][0]);
      cover.onclick = () => open(key);
      article.append(cover);
    }
  }
  window.maiLiving = {
    scenes, open, currentPlace: () => current, go(key){manual=key;expand(false);sync()},postcard,
    sync,
    respond(row, emotion) {
      document.body.dataset.replyTone = ['happy', 'shy', 'excited', 'warm'].includes(emotion)
        ? 'warm'
        : ['sleepy', 'tired'].includes(emotion)
          ? 'sleep'
          : emotion === 'serious'
            ? 'still'
            : 'calm';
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
