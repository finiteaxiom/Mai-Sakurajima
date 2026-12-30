function scrollToLatest() {
  globalThis.window?.maiPresentation?.scrollLatest();
}

function messageTimestamp(value = Date.now()) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return { label: '', iso: '' };
  }
  return {
    label: date.toLocaleString('zh-CN', {
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23'
    }),
    iso: date.toISOString()
  };
}

function visibleHistoryAnchor() {
  const edge = messagesElement.getBoundingClientRect().top;
  const rows = messagesElement.querySelectorAll('[data-history-index]');
  let low = 0, high = rows.length;
  while (low < high) {
    const mid = Math.floor((low + high) / 2);
    if (rows[mid].getBoundingClientRect().bottom <= edge) low = mid + 1;
    else high = mid;
  }
  const row = rows[low];
  return row && { index: Number(row.dataset.historyIndex), offset: row.getBoundingClientRect().top - edge };
}

function groupTimestamp(row, time, previous) {
  if (!time.dateTime || !previous) return;
  const now = new Date(time.dateTime), before = new Date(previous);
  if (now.toDateString() !== before.toDateString() || now < before || now - before >= 900000) return;
  row.classList.add('message--grouped');
  row.tabIndex = 0;
  row.title = time.textContent;
}

function confirmChatMessage(article, role, content, options = {}) {
  const timestamp = messageTimestamp(options.createdAt);
  const time = article.querySelector('time.message-time') || document.createElement('time');
  time.className = 'message-time';
  time.textContent = timestamp.label;
  if (timestamp.iso) time.dateTime = timestamp.iso;
  if (!time.parentNode) article.append(time);
  article.dataset.role = role;
  article.dataset.createdAt = timestamp.iso;
  article.dataset.sessionId = options.sessionId || activeChatSessionId();
  if (options.messageId) article.dataset.messageId = String(options.messageId);
  const previousAt = options.history ? options.previousAt : article.previousElementSibling?.dataset.createdAt;
  if (options.optimistic) return;
  groupTimestamp(article, time, previousAt);
  window.maiLetters?.decorate(article, previousAt, content);
}

function appendBubble(article, content) {
  const bubble = document.createElement('div');
  bubble.className = 'bubble';
  bubble.textContent = content;
  article.insertBefore(bubble, article.querySelector('time.message-time'));
}

function addMessage(role, content, options = {}) {
  if (role === 'assistant' && window.MaiStructuredReply) {
    content = window.MaiStructuredReply.visibleHistoryText(content);
  }
  if (!options.history) {
    window.MaiChatBubbles.finishReply(messagesElement.lastElementChild);
    messagesElement.querySelector('.runtime-welcome')?.remove();
  }
  const article = document.createElement('article');
  article.className = `message message--${role}${options.history ? "" : " message--new"}`;
  if (role === 'assistant') {
    const avatar = document.createElement('img');
    avatar.className = 'message-avatar';
    avatar.alt = '';
    avatar.src = avatarPath('mai');
    article.appendChild(avatar);
  }
  if (options.proactive) {
    article.classList.add('message--proactive');
  }
  const parts = role === 'user' ? window.MaiChatBubbles.userParts(content)
    : window.MaiChatBubbles.replyParts(content, options.prompt);
  for (const part of parts) appendBubble(article, part);
  if (options.history) article.dataset.historyIndex = String(options.index);
  (options.parent || messagesElement).appendChild(article);
  confirmChatMessage(article, role, content, options);
  if (!options.history) scrollToLatest();
  return article;
}

function showWelcomeMessage() {
  messagesElement.innerHTML = '';
  conversation = [];
  const welcome = document.createElement('section');
  welcome.className = 'runtime-welcome runtime-welcome--chat';
  const mark = document.createElement('div');
  mark.className = 'companion-scene scene-tea';
  mark.setAttribute('aria-hidden', 'true');
  const title = document.createElement('h2');
  title.textContent = chatConfig.configured ? '你来啦。' : '让我们的第一段对话开始';
  const description = document.createElement('p');
  description.textContent = chatConfig.configured
    ? '今天过得怎么样？'
    : '找不到内置模型。请重新安装完整版 Mai，再回来继续聊天。';
  welcome.append(mark, title, description);
  if (!chatConfig.configured) {
    const suggestions = document.createElement('div');
    suggestions.className = 'runtime-welcome__suggestions';
    const connect = document.createElement('button');
    connect.type = 'button';
    connect.id = 'welcome-diagnostics';
    connect.textContent = '查看诊断';
    connect.addEventListener('click', () => openSettings('diagnostics'));
    suggestions.appendChild(connect);
    welcome.append(suggestions);
  }
  messagesElement.appendChild(welcome);
}

function addPendingMessage(readingImage = false) {
  const article = document.createElement('article');
  article.className = 'message message--assistant message--pending';
  article.setAttribute('role', 'status');
  article.setAttribute('aria-label', readingImage ? '麻衣正在看图，可点击停止' : '麻衣正在输入，可点击停止');
  const bubble = document.createElement('div');
  bubble.className = 'bubble';
  if (readingImage) article.classList.add('reading-photo');
  bubble.textContent = readingImage ? '麻衣正在看图…' : '正在输入…';
  const avatar = document.createElement('img');
  avatar.className = 'message-avatar';
  avatar.alt = '';
  avatar.src = avatarPath('mai');
  article.append(avatar, bubble);
  messagesElement.appendChild(article);
  scrollToLatest();
  return article;
}

let releaseHistoryWindow;

function mountHistoryWindow(rows, draw, position) {
  const list = messagesElement;
  const limit = 96;
  const stride = 32;
  const heights = new Array(rows.length).fill(88);
  const offsets = new Array(rows.length + 1);
  const gap = parseFloat(getComputedStyle(list).rowGap) || 0;
  function measureOffsets() {
    offsets[0] = 0;
    for (let i = 0; i < rows.length; i++) offsets[i+1] = offsets[i] + heights[i];
  }
  measureOffsets();
  const top = document.createElement('div');
  const bottom = document.createElement('div');
  // 最后一条历史记录和实时气泡之间隔着虚拟列表的占位节点。
  bottom.dataset.createdAt = rows.at(-1).createdAt || '';
  for (const spacer of [top, bottom]) {
    spacer.setAttribute('aria-hidden', 'true');
    spacer.style.flex = 'none';
    list.append(spacer);
  }
  const mounted = new Map();
  let start = -1;
  let end = -1;
  function display(first, last) {
    if (first === start && last === end) return;
    for (const [index, node] of mounted) {
      if (index < first || index >= last) {
        node.remove();
        mounted.delete(index);
      }
    }
    let next = bottom;
    for (let i = last - 1; i >= first; i--) {
      if (!mounted.has(i)) {
        const row = draw(i, document.createDocumentFragment());
        next.before(row);
        mounted.set(i, row);
      }
      next = mounted.get(i);
    }
    start = first;
    end = last;
    top.hidden = first === 0;
    bottom.hidden = last === rows.length;
    for (const [index, node] of mounted) {
      const rect = node.getBoundingClientRect();
      if (rect.height) heights[index] = rect.height + gap + parseFloat(getComputedStyle(node).marginTop);
    }
    measureOffsets();
    top.style.height = Math.max(0, offsets[first] - gap) + 'px';
    bottom.style.height = Math.max(0, offsets[rows.length] - offsets[last] - gap) + 'px';
  }
  const clampStart = index => Math.min(rows.length - limit, Math.max(0, index - stride));
  const target = position?.targetId ? rows.findIndex(row => row.id === position.targetId) : -1;
  const anchor = position?.anchor;
  const initial = target >= 0 ? target : position?.follow === false ? anchor?.index ?? 0 : rows.length;
  const first = clampStart(initial);
  display(first, first + limit);
  const offset = node => node.getBoundingClientRect().top - list.getBoundingClientRect().top;
  if (target >= 0) {
    window.maiPresentation.endHistory({preserve:true, follow:false, top:list.scrollTop + offset(mounted.get(target)) - list.clientHeight/3});
  } else if (position?.follow === false && mounted.has(anchor?.index)) {
    window.maiPresentation.endHistory({...position, top:list.scrollTop + offset(mounted.get(anchor.index)) - anchor.offset});
  } else window.maiPresentation.endHistory(position);

  function updateWindow() {
    if (!list.clientHeight || list.closest('.visiting-mai')) return;
    const selection = getSelection();
    const selecting = selection && !selection.isCollapsed && list.contains(selection.anchorNode);
    // 优先保留当前可见消息。拖动滚动条跨过整个窗口时，按累计高度查找落点。
    const visible = visibleHistoryAnchor();
    const node = mounted.get(visible?.index);
    const onScreen = node && visible.offset < list.clientHeight;
    if (onScreen && !selecting && end - start <= limit &&
        (start === 0 || visible.index >= start + 12) && (end === rows.length || visible.index < end - 24)) return;
    let index = visible?.index;
    if (!onScreen) {
      index = offsets.findIndex(height => height > list.scrollTop) - 1;
      if (index < 0) index = rows.length - 1;
    }
    const next = clampStart(index);
    const atBottom = window.maiPresentation.isFollowing();
    const scroll = list.scrollTop;
    display(selecting ? Math.min(next, start) : next, selecting ? Math.max(next + limit, end) : next + limit);
    if (atBottom) list.scrollTop = list.scrollHeight;
    else if (onScreen && node.isConnected) list.scrollTop += offset(node) - visible.offset;
    else list.scrollTop = scroll;
  }
  list.addEventListener('scroll', updateWindow, { passive:true });
  document.addEventListener('selectionchange', updateWindow);
  return () => {
    list.removeEventListener('scroll', updateWindow);
    document.removeEventListener('selectionchange', updateWindow);
  };
}

function loadHistory(history, position) {
  releaseHistoryWindow?.();
  releaseHistoryWindow = null;
  const valid = message => ['user', 'assistant'].includes(message.role) && message.content;
  const rows = Array.isArray(history) ? history.filter(valid) : [];
  if (!rows.length) showWelcomeMessage();
  const context = Array.isArray(position?.context) ? position.context.filter(valid) : rows;
  conversation = context
    .slice(-MAX_RENDER_CONTEXT_MESSAGES)
    .map((message) => ({ role: message.role, content: message.content }));
  if (!rows.length) return;
  globalThis.window?.maiPresentation?.beginHistory();
  messagesElement.innerHTML = '';
  function draw(index, parent) {
    const message = rows[index];
    return addMessage(message.role, message.content, {
      history: true, proactive: message.proactive === true, createdAt: message.createdAt,
      messageId: message.id, sessionId: message.sessionId, index, parent, previousAt: rows[index - 1]?.createdAt,
      prompt: rows[index - 1]?.role === 'user' ? rows[index - 1].content : ''
    });
  }
  if (rows.length <= 96) {
    rows.forEach((_, index) => draw(index));
    const target = position?.targetId && [...messagesElement.querySelectorAll('[data-message-id]')].find(node => node.dataset.messageId === position.targetId);
    globalThis.window?.maiPresentation?.endHistory(target ? {
      preserve: true, follow: false,
      top: messagesElement.scrollTop + target.getBoundingClientRect().top - messagesElement.getBoundingClientRect().top - messagesElement.clientHeight / 3
    } : position);
  } else {
    releaseHistoryWindow = mountHistoryWindow(rows, draw, position);
  }
  const latestAssistant = context.findLast((message) => message.role === 'assistant');
  if (latestAssistant) {
    setMood(latestAssistant);
  }
}
