// 窗口偏好只保存标识。文字、临时对话、场景提示都留在本页内存中。
(() => {
  const $ = id => document.getElementById(id);
  const read = key => {
    try { const rows = JSON.parse(localStorage.getItem(key)); return Array.isArray(rows) ? rows : []; }
    catch { return []; }
  };
  const pins = new Set(read('mai.pins'));
  const favorites = new Set(read('mai.favorites'));
  const save = (key, set) => localStorage.setItem(key, JSON.stringify([...set]));
  const toggle = (set, id) => set.has(id) ? set.delete(id) : set.add(id);
  const sessionMenu = $('session-options');
  const room = $('quiet-room');
  const tools = $('room-tools');
  const choices = $('room-choices');
  const chip = $('place-chip');
  let place = '';
  const clearPlace = () => { place = ''; chip.hidden = true; chip.textContent = ''; };
  window.maiComfort = {
    pinned: id => pins.has(id),
    ordered(rows) {
      const byId = new Map(rows.map(row => [row.id, row]));
      return [...pins].map(id => byId.get(id)).filter(Boolean).concat(rows.filter(row => !pins.has(row.id)));
    },
    bookmark: id => localStorage.getItem('mai.read.' + id),
    updatePin(id) { $('session-pin-label').textContent = pins.has(id) ? '取消置顶' : '置顶对话'; },
    offerPlace(name) {
      clearPlace();
      chip.textContent = '带上「' + name + '」';
      chip.hidden = false;
      chip.onclick = () => {
        if (place) clearPlace();
        else { place = name; chip.textContent = name + ' ×'; }
        messageInput.focus();
      };
    },
    clearPlace,
    takePlace() { const value = place; clearPlace(); return value; }
  };
  function forgetSession(id) {
    pins.delete(id);
    localStorage.removeItem('mai.read.' + id);
    sessionDrafts.delete(id);
    sessionScroll.delete(id);
    save('mai.pins', pins);
  }
  window.maiComfort.forget = forgetSession;
  function togglePin(id) {
    if (!id) return;
    toggle(pins, id);
    save('mai.pins', pins);
    closeConversationContextMenu();
    renderHistory();
    renderRecentConversations();
  }
  $('session-pin').onclick = () => togglePin(conversationContextSessionId);
  const title = $('active-session-title');
  const more = $('session-more');
  const currentSession = () => runtimeSessions.find(row => row.id === activeChatSessionId() && row.messageCount > 0);
  $('current-pin').onclick = () => togglePin(currentSession()?.id);
  $('current-rename').onclick = () => renameConversationSession(currentSession());
  $('current-delete').onclick = () => deleteConversationSession(currentSession());
  const compact = matchMedia('(max-width: 780px)');
  compact.addEventListener('change', () => sessionMenu.hidePopover());
  workspaceSidebarToggle.addEventListener('click', () => sessionMenu.hidePopover());
  title.tabIndex = 0;
  title.setAttribute('role', 'button');
  title.setAttribute('aria-controls', sessionMenu.id);
  title.title = '会话选项、临时聊聊与主动联系';
  title.onclick = more.onclick = event => {
    if (sessionMenu.togglePopover({ source: event.currentTarget }))
      sessionMenu.querySelector('button:not([hidden])').focus();
  };
  title.onkeydown = event => {
    if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); title.click(); }
  };
  for (const [menu, trigger] of [[sessionMenu,title],[$('view-options'),$('view-picker')],[tools,$('scene-more')]]) {
    menu.addEventListener('beforetoggle', e => {
      const anchor = menu === sessionMenu && !compact.matches && chatApp.classList.contains('sidebar-collapsed') ? more : trigger;
      if (menu === sessionMenu) {
        const session = currentSession();
        $('current-pin').hidden = $('current-rename').hidden = $('current-delete').hidden = !session;
        $('current-pin').textContent = pins.has(session?.id) ? '取消置顶' : '置顶对话';
        title.setAttribute('aria-expanded', 'false');
        more.setAttribute('aria-expanded', 'false');
      }
      anchor.setAttribute('aria-expanded', String(e.newState === 'open'));
      if (e.newState !== 'open') return;
      const box = anchor.getBoundingClientRect();
      menu.style.maxHeight = Math.max(90, innerHeight - box.bottom - 20) + 'px';
      menu.style.left = Math.max(8, Math.min(innerWidth - 236, anchor === more ? box.right - 220 : box.left)) + 'px';
      menu.style.top = box.bottom + 6 + 'px';
    });
    menu.addEventListener('click', e => { if (e.target.closest('button')) menu.hidePopover(); });
  }
  $('show-info').onclick = () => $('companion-inspector-toggle').click();
  $('low-power').onclick = e => {
    const on = document.body.classList.toggle('eco-session');
    e.currentTarget.setAttribute('aria-pressed', String(on));
    window.maiLiving.sync();
  };
  const key = () => 'mai.read.' + activeChatSessionId();
  sessionMenu.addEventListener('beforetoggle', () => {
    $('jump-place').hidden = $('unmark-place').hidden = !localStorage.getItem(key());
  });
  $('mark-place').onclick = () => {
    const edge = messagesElement.getBoundingClientRect();
    const row = [...messagesElement.querySelectorAll('[data-message-id]')].find(node => {
      const rect = node.getBoundingClientRect();
      return rect.bottom > edge.top && rect.top < edge.bottom;
    });
    if (!row) return showNotice('当前没有可以标记的消息。');
    localStorage.setItem(key(), row.dataset.messageId);
    showNotice('已标记当前可见的第一条消息。');
  };
  $('unmark-place').onclick = () => { localStorage.removeItem(key()); showNotice('已移除阅读书签。'); };
  $('jump-place').onclick = async () => {
    if (chatTurnCoordinator.getState().busy) return showNotice('请在回复结束后回到书签。');
    try {
      const state = await api.getChatState();
      if (state.activeSessionId !== activeChatSessionId() || chatTurnCoordinator.getState().busy) return;
      const targetId = localStorage.getItem(key());
      if (!state.messages.some(m => m.id === targetId)) return showNotice('这条消息已不在当前记录中。');
      loadHistory(state.messages, { targetId });
    } catch { showNotice('暂时无法读取书签。'); }
  };

  let until = 0;
  const quiet = $('toggle-quiet');
  function reflect(value) {
    until = Number(value) || 0;
    const active = until > Date.now();
    title.classList.toggle('rest-hours', active);
    quiet.textContent = active ? '恢复联系 · 已暂停至 ' + new Date(until).toLocaleString('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'}) : '安静到明早 8 点';
  }
  quiet.hidden = !api.quietHours;
  api.onQuietChanged?.(reflect);
  api.quietHours?.().then(reflect).catch(() => { quiet.hidden = true; });
  sessionMenu.addEventListener('beforetoggle', () => reflect(until));
  window.addEventListener('focus', () => reflect(until));
  quiet.onclick = async () => {
    try { reflect(await api.quietHours(until <= Date.now())); showNotice(until ? '主动联系已暂停，定时提醒照常。' : '已恢复原来的联系偏好。'); }
    catch { showNotice('无法保存，请稍后重试。'); }
  };

  const modal = $('temporary-chat');
  const log = modal.querySelector('section'), input = modal.querySelector('textarea');
  const status = modal.querySelector('small'), send = modal.querySelector('form button');
  let generation = 0, waiting = false;
  const thread = [];
  function reset() {
    generation++;
    if (waiting) api.cancelChatRequest('temporary').catch(() => {});
    thread.length = 0;
    log.replaceChildren();
    input.value = status.textContent = '';
    waiting = false;
    send.textContent = '发送';
  }
  $('temporary-open').onclick = () => { reset(); modal.showModal(); input.focus(); };
  $('temporary-end').onclick = () => modal.close();
  modal.addEventListener('close', () => { if (!modal.open) reset(); });
  input.onkeydown = e => {
    if (e.key !== 'Enter' || e.shiftKey || e.isComposing) return;
    e.preventDefault();
    if (!waiting) modal.querySelector('form').requestSubmit();
  };
  function add(role, content) {
    const line = document.createElement('p');
    line.className = role;
    line.textContent = content;
    log.append(line);
    log.scrollTop = log.scrollHeight;
    return line;
  }
  modal.querySelector('form').onsubmit = async e => {
    e.preventDefault();
    if (waiting) {
      try { await api.cancelChatRequest('temporary'); } catch { status.textContent = '暂时无法停止'; }
      return;
    }
    const content = input.value.trim();
    if (!content) return;
    const ticket = ++generation;
    const message = { role:'user', content };
    waiting = true;
    send.textContent = '停止';
    status.textContent = '麻衣正在想…';
    input.value = '';
    input.focus();
    const pending = add('user', content);
    try {
      const reply = await api.sendChat({ temporary: true, messages: [...thread.slice(-24), message] });
      if (ticket !== generation || !modal.open) return;
      if (!reply.content) {
        pending.remove();
        status.textContent = '已停止';
        if (!input.value) input.value = content;
        return;
      }
      thread.push(message, {role:'assistant', content:reply.content});
      add('assistant', reply.content);
      status.textContent = '';
    } catch {
      if (ticket !== generation) return;
      pending.remove();
      status.textContent = '临时回复未完成，请检查本机模型后重试。';
      if (!input.value) input.value = content;
    } finally {
      if (ticket === generation) { waiting = false; send.textContent = '发送'; }
    }
  };

  const levels = ['base-level','far-level'].map($);
  const mixes = [['轻声', 12, 5], ['均衡', 23, 11], ['远景', 12, 24]];
  const selectedMix = () => mixes.findIndex(m => levels.every((level, i) => Number(level.value) === m[i+1]));
  function showMix() {
    $('sound-preset').textContent = '声音搭配 · ' + (mixes[selectedMix()]?.[0] || '自定义');
  }
  showMix();
  levels.forEach(level => level.addEventListener('input', showMix));
  $('sound-preset').onclick = () => {
    const mix = mixes[(selectedMix()+1) % mixes.length];
    levels.forEach((level,i) => { level.value = mix[i+1]; level.dispatchEvent(new Event('input')); });
  };
  const placeButtons = [...choices.querySelectorAll('button[data-key]')];
  function sortPlaces() {
    const groups = new Map(['我的收藏','四季风景','日常生活'].map(name => [name, []]));
    for (const button of placeButtons) {
      const key = button.dataset.key;
      if (!key) continue;
      const favorite = favorites.has(key);
      button.classList.toggle('favorite-place', favorite);
      const group = favorite ? '我的收藏'
        : window.maiSeasons.scenic(key) ? '四季风景' : '日常生活';
      groups.get(group).push(button);
    }
    choices.replaceChildren(placeButtons[0]);
    for (const [name, buttons] of groups) {
      if (!buttons.length) continue;
      const section = document.createElement('section');
      section.setAttribute('aria-label', name);
      const title = document.createElement('strong');
      title.textContent = name;
      section.append(title, ...buttons);
      choices.append(section);
    }
  }
  sortPlaces();
  const here = () => window.maiLiving.currentPlace();

  tools.addEventListener('beforetoggle', () => {
    $('place-favorite').textContent = favorites.has(here()) ? '取消收藏' : '收藏这里';
    $('place-default').textContent = localStorage.getItem('mai.preferred-place') === here() ? '恢复跟随时间' : '下次还来这里';
  });
  $('place-favorite').onclick = () => {
    toggle(favorites, here());
    save('mai.favorites', favorites);
    sortPlaces();
  };
  $('place-default').onclick = () => {
    if (localStorage.getItem('mai.preferred-place') === here()) localStorage.removeItem('mai.preferred-place');
    else localStorage.setItem('mai.preferred-place', here());
  };
  $('scene-pause').onclick = e => {
    const paused = room.classList.toggle('paused-scene');
    e.currentTarget.textContent = paused ? '恢复画面' : '暂停画面';
    window.maiLiving.sync();
  };
  $('scene-hide').onclick = () => {
    if (!choices.hidden) room.querySelector('[data-switch]').click();
    room.focus();
    room.classList.add('only-landscape');
  };
  function reveal(e) {
    if (!room.classList.contains('only-landscape')) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    room.classList.remove('only-landscape','resting');
    $('scene-hide').focus();
  }
  room.addEventListener('click', reveal, true);
  room.addEventListener('keydown', reveal, true);
  room.addEventListener('cancel', reveal, true);
  room.addEventListener('close', () => room.classList.remove('only-landscape'));
  const summary = document.createElement('p');
  summary.className = 'settings-description';
  const panel = $('settings-panel-companion');
  panel.querySelector('.settings-description').after(summary);
  function cadence() {
    const text = [];
    if ($('proactive-enabled').checked) text.push('主动聊天至少间隔 ' + $('proactive-interval-minutes').value + ' 分钟，每天最多 ' + $('proactive-daily-limit').value + ' 条');
    if ($('girlfriend-enabled').checked) text.push('未回复时每隔 ' + $('girlfriend-interval-minutes').value + ' 分钟关心一次，每轮最多 ' + $('girlfriend-max-follow-ups').value + ' 条');
    summary.textContent = text.length ? text.join('。') + '。安静和专注时会延后。' : '已关闭主动聊天和未回复追问。';
  }
  panel.addEventListener('input', cadence);
  new MutationObserver(cadence).observe(panel, { attributes:true, attributeFilter:['hidden'] });
  window.maiComfort.cadence = cadence;
  cadence();
  const weather = $('weather-city').closest('label');
  $('weather-enabled').closest('label').after(weather);
})();
