// 只保存消息指针和回应。原文由 Main 按需读取，临时聊天没有可收藏的消息 ID。
window.maiLetters = (() => {
  const byId = id => document.getElementById(id);
  const menu = byId('letter-menu');
  const preview = byId('quoting');
  const storageKey = 'mai.letters.v1';
  const annotations = new Map();
  const entryKey = ({ sessionId, messageId }) => JSON.stringify([sessionId, messageId]);
  const pointer = ({ sessionId, messageId, createdAt }) => ({ sessionId, messageId, createdAt });
  const reactions = [...menu.querySelectorAll('[data-reaction]')];
  const permitted = new Set(reactions.map(button => button.dataset.reaction));
  try {
    for (const value of JSON.parse(localStorage.getItem(storageKey) || '[]')) {
      if (typeof value?.sessionId === 'string' && typeof value.messageId === 'string') {
        annotations.set(entryKey(value), value);
      }
    }
  } catch { /* 本地偏好不可用不应影响聊天。 */ }
  let selected, quote;

  function flags(node) {
    const value = annotations.get(entryKey(node.dataset));
    const symbol = [value?.saved && '★', permitted.has(value?.reaction) && value.reaction].filter(Boolean).join(' ');
    const action = node.querySelector('.letter-actions');
    if (!action) return;
    action.classList.toggle('marked', !!symbol);
    action.textContent = symbol || '···';
    action.setAttribute('aria-label', (symbol ? symbol + '，' : '') + '消息操作');
  }
  function persist() {
    try { localStorage.setItem(storageKey, JSON.stringify([...annotations.values()])); }
    catch { showNotice('窗口偏好暂时无法保存，重启后可能会丢失。',true); }
  }
  function update(message, changes) {
    const key = entryKey(message);
    const value = { ...annotations.get(key), ...pointer(message), ...changes };
    if (value.saved || value.reaction || value.quote) annotations.set(key, value);
    else annotations.delete(key);
    persist();
    for (const row of document.querySelectorAll('#messages [data-message-id], .letter-result[data-message-id]')) {
      if (entryKey(row.dataset) === key) flags(row);
    }
  }
  function savedIds() {
    return [...annotations.values()].filter(v => v.saved).map(({sessionId,messageId}) => ({sessionId,messageId}));
  }
  function forget(selection) {
    const removed = item => {
      if (!selection) return true;
      if (selection.messageId) return entryKey(item) === entryKey(selection);
      const time = new Date(item.createdAt);
      const end = new Date(selection.to + 'T00:00:00');
      end.setDate(end.getDate() + 1);
      return time >= new Date(selection.from + 'T00:00:00') && time < end;
    };
    for (const [key, value] of annotations) {
      if (value.quote && removed(value.quote)) delete value.quote;
      if (removed(value) || !(value.saved || value.reaction || value.quote)) annotations.delete(key);
    }
    if (quote && removed(quote)) showQuote(null);
    if (selected && removed(selected)) selected = null;
    window.maiComfort?.forgetBookmark?.(removed);
    persist();
  }
  function showMenu(trigger, message, event) {
    if (menu.matches(':popover-open')) menu.hidePopover();
    selected = message;
    const value = annotations.get(entryKey(message));
    for (const button of reactions) button.setAttribute('aria-pressed',String(value?.reaction === button.dataset.reaction));
    byId('letter-star').textContent = value?.saved ? '取消收藏' : '收藏';
    byId('letter-reply').disabled = chatTurnCoordinator.getState().busy;
    byId('letter-delete').disabled = chatTurnCoordinator.getState().busy;
    menu.showPopover({source:trigger});
    const rect = trigger.getBoundingClientRect();
    const x = event?.clientX || rect.left;
    const y = event?.clientY || rect.bottom;
    menu.style.left = Math.max(8, Math.min(x,innerWidth-menu.offsetWidth-8)) + 'px';
    menu.style.top = Math.max(8, y+menu.offsetHeight+8 > innerHeight ? y-menu.offsetHeight-18 : y+3) + 'px';
    byId('letter-star').focus({preventScroll:true});
  }
  function showQuote(value) {
    quote = value;
    preview.hidden = !quote;
    preview.querySelector('span').textContent = quote ? '引用 · ' + quote.text : '';
  }
  preview.querySelector('button').onclick = () => { showQuote(null); messageInput.focus(); };
  menu.onclick = async event => {
    const button = event.target.closest('button');
    if (!button || !selected) return;
    const message = selected;
    const {sessionId,messageId,text} = message;
    menu.hidePopover();
    const value = annotations.get(entryKey(message));
    if (button.dataset.reaction) {
      const reaction = button.dataset.reaction;
      update(message, {reaction:value?.reaction === reaction ? '' : reaction});
    } else if (button.id === 'letter-star') {
      if (!value?.saved && savedIds().length >= 10000) return showNotice('收藏已满，请先移除一些收藏。');
      update(message, {saved:!value?.saved});
    } else if (button.id === 'letter-copy') {
      try { await navigator.clipboard.writeText(text.replaceAll('\u2029','\n')); }
      catch { showNotice('复制失败，请选中文字后再试。',true); }
    } else if (button.id === 'letter-delete') {
      return removeRecords({sessionId,messageId},'删除这条消息' );
    } else if (button.id === 'letter-reply') {
      if (chatTurnCoordinator.getState().busy) return;
      closeHistory();
      window.maiPages.close();
      showQuote(message);
      requestAnimationFrame(() => messageInput.focus());
    }
    if (button.id === 'letter-star' && value?.saved && !around &&
        favoritesFilter.getAttribute('aria-pressed') === 'true' &&
        !historySidebar.classList.contains('history-sidebar--closed')) renderHistory();
  };
  function dayName(date) {
    const today = new Date();
    if (date.toDateString() === today.toDateString()) return '今天';
    today.setDate(today.getDate()-1);
    if (date.toDateString() === today.toDateString()) return '昨天';
    return date.toLocaleDateString('zh-CN',{year:'numeric', month:'long',day:'numeric'});
  }
  function decorate(row, previous, text) {
    const {sessionId,messageId,createdAt} = row.dataset;
    const date = new Date(createdAt);
    if (createdAt && (!previous || date.toDateString() !== new Date(previous).toDateString())) {
      const label = document.createElement('time');
      label.className = 'letter-day';
      label.dateTime = createdAt;
      label.textContent = dayName(date);
      row.prepend(label);
    }
    if (!messageId || !sessionId) return;
    const data = {sessionId,messageId,createdAt,text};
    const trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.className = 'letter-actions';
    trigger.title = '引用、收藏或回应';
    trigger.onclick = () => showMenu(trigger,data);
    row.oncontextmenu = event => {
      if (!getSelection().isCollapsed || event.target.closest('details')) return;
      event.preventDefault();
      showMenu(trigger,data,event);
    };
    row.append(trigger);
    flags(row);
    const original = annotations.get(entryKey(data))?.quote;
    if (original) {
      const link = document.createElement('button');
      link.type = 'button';
      link.className = 'quoted-message';
      link.textContent = '↩ 查看引用的原话';
      link.onclick = () => revealLetter(original.messageId,original.sessionId);
      row.querySelector('.bubble').before(link);
    }
  }
  return {
    decorate, showMenu, savedIds, flags, forget,
    clearQuote() { showQuote(null); },
    takeQuote() { const current = quote; showQuote(null); return current; },
    saveQuote(message, source) { update(message, {quote:pointer(source)}); },
    restoreQuote(source) { if (!quote) showQuote(source); },
    refreshDates() {
      for (const label of document.querySelectorAll('.letter-day')) label.textContent = dayName(new Date(label.dateTime));
    }
  };
})();
