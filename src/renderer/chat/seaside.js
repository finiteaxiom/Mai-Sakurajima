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
    calendar: [21.14, 40.43, '日历 · 日程与待办', '#life-button'],
    album: [24.72, 34.29, '照片 · 回忆相册'],
    memory: [45.1, 45.62, '日记 · 长期记忆', '#memory-button'],
    knowledge: [76.13, 47.21, '书架 · 知识库', '#knowledge-button'],
    moments: [58.19, 51.09, '手机 · 私人朋友圈', '#moments-button'],
    mail: [57.4, 64.4, '信箱 · 未来信箱', '[data-mail-open]'],
    wardrobe: [35.76, 39.24, '衣柜 · 桌宠与衣橱', '#sidebar-wardrobe'],
    focus: [61.19, 45.56, '时钟 · 专注计时', '[data-focus]'],
    sound: [60.98, 83.37, '收音机 · 环境音', '[data-sound]'],
    reel: [67.69, 63.45, '电视 · 回忆短片', '[data-reel-open]'],
    window: [59.22, 23.22, '窗户 · 换个地方', '[data-switch]'],
    talk: [53.08, 42.19, '电脑 · 回到聊天', '[data-talk]']
  };
  for (const [id, [x, y, label, target]] of Object.entries(items)) {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.item = id;
    button.setAttribute('aria-label', label);
    button.style.left = x + '%';
    button.style.top = y + '%';
    button.onclick = async () => {
      if (target?.startsWith('[')) {
        room.querySelector(target).click();
        return;
      }
      if (!room.classList.contains('quiet-art')) {
        const motion = view.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.08)' }], {
          duration: 220,
          easing: 'ease-out'
        });
        view.style.transformOrigin = x + '% ' + y + '%';
        await motion.finished;
        if (!room.open || map.hidden) return;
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
    home.textContent = house ? '跟随时间' : '海边小屋';
    home.setAttribute('aria-pressed', String(house));
    const light = window.seasideLight(policy.weather);
    const hour = new Date().getHours();
    room.dataset.sun = hour < 9 ? 'dawn' : hour < 14 ? 'morning' : 'afternoon';
    document.body.dataset.daylight = light;
    if (house) {
      view.style.backgroundImage = 'url("media/living/house/' + light + '.png")';
      room.dataset.light = light;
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
