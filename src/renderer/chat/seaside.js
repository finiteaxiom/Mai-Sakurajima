(() => {
  const $ = (selector) => document.querySelector(selector);
  const room = $('#quiet-room'),
    view = $('.room-view'),
    home = $('[data-home]');
  const map = document.createElement('div');
  map.className = 'house-map';
  map.hidden = true;
  room.append(map);
  const items = {
    calendar: ['日历 · 日程与待办', '#life-button'],
    album: ['照片 · 回忆相册'],
    memory: ['日记 · 长期记忆', '#memory-button'],
    knowledge: ['书架 · 知识库', '#knowledge-button'],
    moments: ['手机 · 私人朋友圈', '#moments-button'],
    mail: ['信箱 · 未来信箱', '[data-mail-open]'],
    wardrobe: ['衣柜 · 桌宠与衣橱', '#sidebar-wardrobe'],
    focus: ['时钟 · 专注计时', '[data-focus]'],
    sound: ['收音机 · 环境音', '[data-sound]'],
    reel: ['电视 · 放映室', '[data-reel-open]'],
    window: ['窗户 · 换个地方', '[data-switch]'],
    talk: ['电脑 · 回到聊天', '[data-talk]']
  };
  let clickVersion = 0;
  room.addEventListener('close', () => clickVersion++);
  for (const [id, [label, target]] of Object.entries(items)) {
    const [x, y] = window.MaiRoomData.pins[id];
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.item = id;
    button.setAttribute('aria-label', label);
    button.style.left = x + '%';
    button.style.top = y + '%';
    button.onclick = async () => {
      const version = ++clickVersion;
      await window.maiStudio.interact(id);
      if (version !== clickVersion || !room.open || map.hidden) return;
      if (id === 'reel') {
        window.maiLifeRoom.cinema();
        return;
      }
      if (target?.startsWith('[')) {
        room.querySelector(target).click();
        return;
      }
      if (!view.classList.contains('live-world') && !room.classList.contains('quiet-art')) {
        const motion = view.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.08)' }], {
          duration: 220,
          easing: 'ease-out'
        });
        view.style.transformOrigin = x + '% ' + y + '%';
        await motion.finished;
        if (version !== clickVersion || !room.open || map.hidden) return;
      }
      room.close();
      window.maiPages?.close();
      if (id === 'album') {
        await openSharedLife();
        selectSharedLifeTab('episodes');
      } else $(target).click();
    };
    map.append(button);
  }
  const shelf = document.createElement('details');
  shelf.className = 'keepsakes';
  const title = document.createElement('summary');
  title.textContent = '纪念物';
  const list = document.createElement('div');
  shelf.append(title, list);
  room.append(shelf);
  shelf.hidden = true;
  const names = {
    letter: '信笺 · 第一次聊天',
    bookmark: '书签 · 第一次完成专注',
    blossom: '樱花 · 春天的对话',
    stamp: '印章 · 已完成计划的最早更新',
    photo: '相片 · 最早的星标回忆',
    birthday: '生日 · 那天的聊天',
    holiday: '冬夜 · 节日来信',
    book: '年册 · 相识满一年，始于'
  };
  const hiddenKey = 'mai.hiddenKeepsakes';
  const hidden = new Set(
    (localStorage.getItem(hiddenKey) || '').split(',').filter((k) => Object.hasOwn(names, k))
  );
  let records = {};
  function collect(data) {
    records = data || {};
    list.replaceChildren();
    map.querySelectorAll('[data-treasure]').forEach((node) => node.remove());
    const places = {
      letter: [50, 50],
      bookmark: [74, 39],
      blossom: [22, 54],
      stamp: [19, 45],
      photo: [28, 30],
      birthday: [32, 64],
      holiday: [69, 36],
      book: [77, 55]
    };
    for (const [key, label] of Object.entries(names)) {
      if (!records[key] || hidden.has(key)) continue;
      const row = document.createElement('details'),
        head = document.createElement('summary'),
        date = document.createElement('time'),
        hide = document.createElement('button');
      head.textContent = label;
      date.textContent = records[key];
      hide.textContent = '隐藏';
      const artifact = document.createElement('button');
      artifact.dataset.treasure = key;
      artifact.dataset.origin = places[key].join(',');
      row.ontoggle = async () => {
        if (!row.open || row.querySelector('p')) return;
        const p = document.createElement('p');
        row.append(p);
        try {
          const info = await window.maiPet.keepsake(key, records[key]);
          p.textContent = info ? [info.title, info.text].filter(Boolean).join(' · ') : '原记录已不在这里。';
          if (info?.messageId) {
            const link = document.createElement('button');
            link.textContent = '查看原话';
            link.onclick = () => {
              room.close();
              locateOriginalSource(info);
            };
            row.append(link);
          }
        } catch {
          p.textContent = '暂时无法读取记录。';
        }
      };
      artifact.setAttribute('aria-label', label + ' · ' + records[key]);
      artifact.style.left = places[key][0] + '%';
      artifact.style.top = places[key][1] + '%';
      artifact.onclick = () => {
        shelf.open = true;
        row.open = true;
        head.focus();
      };
      map.append(artifact);
      hide.onclick = () => {
        hidden.add(key);
        save();
      };
      row.append(head, date, hide);
      list.append(row);
    }
    if (!list.childElementCount) list.textContent = '还没有展示中的纪念物。';
    if (hidden.size) {
      const reset = document.createElement('button');
      reset.textContent = '恢复隐藏的纪念物';
      reset.onclick = () => {
        hidden.clear();
        save();
      };
      list.append(reset);
    }
  }
  function save() {
    localStorage.setItem(hiddenKey, [...hidden].join(','));
    collect(records);
  }
  const weather = document.createElement('div');
  weather.className = 'sea-weather';
  view.append(weather);
  for (let i = 0; i < 40; i++) {
    const drop = document.createElement('i');
    drop.style.left = ((17 * i) % 100) + '%';
    drop.style.animationDelay = -(i * 1.57) + 's';
    drop.style.animationDuration = 2 + (i % 5) + 's';
    weather.append(drop);
  }
  function update(key, policy, timer, paused) {
    const house = key === 'house',
      visible = house && $('#room-choices').hidden;
    room.classList.toggle('in-house', house);
    room.classList.toggle('quiet-art', !!paused);
    room.classList.toggle('studying', !!timer.active);
    map.hidden = shelf.hidden = !visible;
    if (!visible) shelf.open = false;
    home.textContent = house ? '跟随时间' : window.maiLifeRoom.settings().cafe ? '湘南咖啡馆' : '海边小屋';
    home.setAttribute('aria-pressed', String(house));
    const light = window.seasideLight(policy.weather);
    const hour = new Date().getHours();
    room.dataset.sun = hour < 9 ? 'dawn' : hour < 14 ? 'morning' : 'afternoon';
    document.body.dataset.daylight = light;
    if (house) {
      const cafe = window.maiLifeRoom.settings().cafe;
      room.classList.toggle('in-cafe', cafe);
      view.style.backgroundImage = cafe
        ? 'url("studio/cafe.png")'
        : 'url("media/living/house/' + light + '.png")';
      room.dataset.light = light;
    }
    window.maiStudio.update(key, policy, timer, !!paused);
    if (house && !view.classList.contains('live-world')) {
      const { pins } = window.maiLifeRoom.settings().cafe ? window.MaiCafeData : window.MaiRoomData;
      for (const el of map.querySelectorAll('[data-item]')) {
        const [x, y] = pins[el.dataset.item];
        el.style.left = x + '%';
        el.style.top = y + '%';
      }
    }
    weather.dataset.effect =
      key === 'rain'
        ? 'rain'
        : key === 'coast'
          ? 'coast'
          : house
            ? /雪/.test(policy.weather)
              ? 'snow'
              : light === 'rain'
                ? 'rain'
                : 'sun'
            : '';
  }
  window.maiSeaside = { update, collect };
})();
