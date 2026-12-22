(() => {
  const $ = (selector) => document.querySelector(selector);
  const room = $('#quiet-room'),
    view = $('.room-view');
  const shelf = document.createElement('details');
  shelf.className = 'keepsakes';
  const title = document.createElement('summary');
  title.textContent = '纪念物';
  const list = document.createElement('div');
  shelf.append(title, list);
  $('#studio').insertBefore(shelf, $('#performance'));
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
    for (const [key, label] of Object.entries(names)) {
      if (!records[key] || hidden.has(key)) continue;
      const row = document.createElement('details'),
        head = document.createElement('summary'),
        date = document.createElement('time'),
        hide = document.createElement('button');
      head.textContent = label;
      date.textContent = records[key];
      hide.textContent = '隐藏';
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
  function update(key, policy, paused) {
    room.classList.toggle('quiet-art', !!paused);
    const light = window.seasideLight(policy.weather);
    document.body.dataset.daylight = light;
    window.maiAir.paint(key, paused);
    weather.dataset.effect = key;
  }
  window.maiSeaside = { update, collect };
})();
