function renderCompanionContext() {
  const activePlans = (Array.isArray(continuityState?.projects) ? continuityState.projects : [])
    .filter((project) => project.status === 'active');
  contextPlanList.replaceChildren();
  const visiblePlans = activePlans.slice(0, 3);
  contextPlanEmpty.hidden = visiblePlans.length > 0;
  for (const project of visiblePlans) {
    const item = document.createElement('article');
    item.className = 'context-list-item';
    const title = document.createElement('strong');
    title.textContent = project.title;
    const nextStep = project.steps?.find((step) => step.status !== 'done');
    const meta = document.createElement('small');
    meta.textContent = nextStep ? `下一步 · ${nextStep.title}` : project.outcome || '';
    item.append(title);
    if (nextStep || project.outcome) item.append(meta);
    contextPlanList.appendChild(item);
  }

  const todayItems = dailyAgenda.today(lifeState?.items);
  const upcoming = todayItems.find(item => dailyAgenda.due(item) >= new Date()) || todayItems[0];
  lifeButton.hidden = !upcoming;
  if (upcoming) {
    lifeButton.dataset.item = upcoming.id;
    lifeButton.querySelector('span').textContent = '今天 · ' + dailyAgenda.due(upcoming).toLocaleTimeString('zh-CN', {hour:'2-digit', minute:'2-digit'});
    lifeButton.querySelector('strong').textContent = upcoming.title;
  }
  contextOpenSchedule.textContent = todayItems.length > 3 ? `查看全部 ${todayItems.length} 项` : '日程';
  contextTodayList.replaceChildren();
  contextTodayEmpty.hidden = todayItems.length > 0;
  for (const lifeItem of todayItems.slice(0, 3)) {
    const item = document.createElement('article');
    item.className = 'context-list-item';
    const title = document.createElement('strong');
    title.textContent = lifeItem.title;
    const meta = document.createElement('small');
    meta.textContent = `${LIFE_KIND_LABELS[lifeItem.kind] || '待办'} · ${lifeDate(lifeItem.effectiveDueAt || lifeItem.dueAt) || '未设置时间'}`;
    if (dailyAgenda.repeat[lifeItem.recurring]) meta.textContent += ' · ' + dailyAgenda.repeat[lifeItem.recurring];
    item.append(title, meta);
    contextTodayList.appendChild(item);
  }
}

function renderCompanionWorkspace() {
  updateChatTurnControls(chatTurnCoordinator.getState());
  renderPresence();
  renderCompanionContext();
}

function syncCompanionInspectorDrawer() {
  const open = companionInspectorOpen;
  chatApp.classList.toggle('companion-inspector-open', open);
  companionInspectorToggle.setAttribute('aria-expanded', String(open));
  companionContext.setAttribute('aria-hidden', String(!open));
  companionInspectorScrim.classList.toggle('history-scrim--hidden', !open);
  companionInspectorScrim.setAttribute('aria-hidden', String(!open));
}

function setCompanionInspectorOpen(open) {
  companionInspectorOpen = open === true;
  if (companionInspectorOpen) refreshLifeState();
  syncCompanionInspectorDrawer();
}


// 历史段的边界留在 Main。聊天窗口始终只有一个发送目标，回看不切换该目标。
let displayedSession = '';
let thread;
let presenceTimer;
function renderPresence() {
  const world = sharedLifeState?.world;
  const label = world?.currentLabel || '安静陪伴';
  moodLabel.textContent = label;
  moodLabel.title = label;
  document.getElementById('side-day').textContent = new Date().toLocaleDateString('zh-CN', {
    month: 'long', day: 'numeric', weekday: 'short'
  });
  document.getElementById('life-now').textContent = label;
  document.getElementById('now-label').textContent = label;
  clearTimeout(presenceTimer);
  const until = new Date(world?.nextAt || world?.endsAt).getTime() - Date.now();
  if (until > 0) presenceTimer = setTimeout(refreshPresence, Math.min(until + 1000, 86400000));
}
async function refreshPresence() {
  const last = sharedLifeState;
  if (!last?.world || document.hidden) return;
  try {
    const updated = await api.getSharedLife();
    if (last !== sharedLifeState || !updated?.world) return;
    sharedLifeState = updated;
    renderPresence();
    renderCompanionContext();
  } catch { /* 已有作息仍可读，重新聚焦时重试。 */ }
}
document.addEventListener('visibilitychange', refreshPresence);

async function readChatState() {
  return api.getChatTimeline ? api.getChatTimeline({limit:160}) : api.getChatState();
}
function applyChatState(state) {
  return chatTurnCoordinator.applyChatState(state);
}
function projectChatState(state) {
  const id = state.activeSessionId;
  const old = displayedSession;
  displayedSession = id;
  if (old && id !== old) {
    ++attachmentSelection;
    pendingAttachment = null;
    choosingAttachment = false;
    renderChatAttachment();
    window.maiComfort?.clearPlace();
  }
  const messages = state.messages || [];
  messageInput.placeholder = messages.length ? '' : '想和麻衣聊些什么？';
  const staying = old === id && !window.maiPresentation.isFollowing();
  thread = { messages, older:state.hasOlder, loading:false };
  loadHistory(messages, {targetId:state.targetMessageId, preserve:staying, follow:!staying,
    anchor:staying ? visibleHistoryAnchor() : null, top:messagesElement.scrollTop});
  renderCompanionWorkspace();
  renderHistory();
}

// 只在向上翻到顶部时拉取上一页。保留可见行的像素偏移和后续实时气泡。
async function earlierLetters() {
  const page = thread;
  const view = chatTurnCoordinator.getState();
  if (!page?.older || page.loading || view.busy || messagesElement.scrollTop > 90 ||
      !messagesElement.clientHeight || messagesElement.closest('.visiting-mai') || window.maiPresentation.isFollowing()) return;
  page.loading = true;
  try {
    const more = await api.getChatTimeline({before:page.messages[0].cursor,limit:120});
    if (thread !== page || !chatTurnCoordinator.isViewCurrent(view) || chatTurnCoordinator.getState().busy ||
        messagesElement.scrollTop > 180 || !getSelection()?.isCollapsed) return;
    const anchor = visibleHistoryAnchor();
    if (!anchor) return;
    page.older = more.hasOlder;
    page.messages = more.messages.concat(page.messages);
    const live = [...messagesElement.querySelectorAll('.message:not([data-history-index])')];
    const context = conversation;
    loadHistory(page.messages, { context, preserve:true, follow:false,
      anchor:{index:anchor.index+more.messages.length, offset:anchor.offset} });
    messagesElement.append(...live);
  } catch (error) {
    showNotice(errorText(error),true);
  } finally { page.loading = false; }
}
document.getElementById('messages').addEventListener('scroll', earlierLetters, {passive:true});

// 搜索和回看使用独立的只读窗口，聊天的输入、流式回复和附件始终留在原位。
const letterSearch = document.getElementById('letter-search');
const keywordInput = document.getElementById('letter-keyword');
const startInput = document.getElementById('letter-start');
const endInput = document.getElementById('letter-end');
const dateFields = document.getElementById('letter-dates');
const favoritesFilter = document.getElementById('only-favorites');
const filterDates = document.getElementById('pick-dates');
let lookupSequence = 0;
let around = null;
function setDates(open) {
  dateFields.hidden = !open;
  filterDates.setAttribute('aria-expanded',String(open));
}
function openHistory(starsOnly = false) {
  setCompanionInspectorOpen(false);
  historySidebar.classList.remove('history-sidebar--closed');
  historyScrim.classList.remove('history-scrim--hidden');
  letterSearch.reset();
  favoritesFilter.setAttribute('aria-pressed',String(starsOnly === true));
  historySidebar.querySelector('details').open = false;
  queueMicrotask(() => keywordInput.focus());
}
function closeHistory() {
  ++lookupSequence;
  around = null;
  historySidebar.classList.add('history-sidebar--closed');
  historyScrim.classList.add('history-scrim--hidden');
  historyList.replaceChildren();
}
function searchStatus(message = '') {
  historyEmpty.textContent = message;
  historyEmpty.hidden = !message;
}
function historyAction(label, callback) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'letter-page';
  button.textContent = label;
  button.onclick = callback;
  historyList.append(button);
  return button;
}
async function revealLetter(id, sessionId) {
  if (!id) return;
  if (historySidebar.classList.contains('history-sidebar--closed')) {
    setCompanionInspectorOpen(false);
    historySidebar.classList.remove('history-sidebar--closed');
    historyScrim.classList.remove('history-scrim--hidden');
    historySidebar.querySelector('details').open = false;
  }
  around = {around:id,sessionId};
  await renderHistory();
}
function dateFilter() {
  if (dateFields.hidden) return {};
  const from = startInput.value || endInput.value;
  const to = endInput.value || from;
  if (to < from) throw new Error('结束日期不能早于开始日期。');
  return {from,to};
}
async function renderHistory(page) {
  if (historySidebar.classList.contains('history-sidebar--closed')) return;
  const request = ++lookupSequence;
  try {
    const starred = favoritesFilter.getAttribute('aria-pressed') === 'true';
    const filter = around || {keyword:keywordInput.value.trim(), ...dateFilter(),
      ids:starred ? window.maiLetters.savedIds() : undefined};
    const result = await api.getChatTimeline({ limit:40, ...filter, ...page });
    if (request !== lookupSequence) return;
    historyList.replaceChildren();
    const rows = result.messages;
    searchStatus(rows.length ? '' : around ? '原消息已不在记录中。' : '没有找到相关消息。');
    if (around) historyAction('← 回到查找结果', () => { around = null; renderHistory(); });
    const paging = (older) => {
      if (!rows.length || !(older ? result.hasOlder : result.hasNewer)) return;
      historyAction(older ? '更早的消息' : '更新的消息', () => renderHistory(
        older ? {before:rows[0].cursor} : {after:rows.at(-1).cursor}));
    };
    paging(!!around);
    let target;
    for (const message of around ? rows : rows.slice().reverse()) {
      const text = message.role === 'assistant' ? window.MaiStructuredReply.visibleHistoryText(message.content) : message.content;
      const row = document.createElement('section');
      row.className = 'letter-result';
      row.dataset.messageId = message.id;
      row.dataset.sessionId = message.sessionId;
      const open = document.createElement('button');
      open.type = 'button';
      const meta = document.createElement('small');
      meta.textContent = (message.role === 'assistant' ? '麻衣' : '我') + ' · ' +
        new Date(message.createdAt).toLocaleString('zh-CN',{year:'numeric',month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'});
      const line = document.createElement('span');
      line.textContent = text;
      open.append(meta,line);
      if (around) {
        row.classList.add('in-context');
        if (message.id === around.around && (!around.sessionId || message.sessionId === around.sessionId)) {
          row.classList.add('located');
          target = open;
        }
      }
      open.onclick = () => revealLetter(message.id, message.sessionId);
      const more = document.createElement('button');
      more.type = 'button';
      more.textContent = '···';
      more.setAttribute('aria-label','消息操作');
      more.onclick = () => window.maiLetters.showMenu(more, {sessionId:message.sessionId,messageId:message.id,createdAt:message.createdAt,text});
      row.oncontextmenu = e => { e.preventDefault(); more.click(); };
      more.className = "letter-actions";
      row.append(open,more);
      window.maiLetters.flags(row);
      historyList.append(row);
    }
    paging(!around);
    historyList.scrollTop = 0;
    target?.scrollIntoView({block:'center'});
    if (target || page) (target || historyList.querySelector('button'))?.focus({preventScroll:true});
  } catch (error) {
    if (request === lookupSequence) {
      historyList.replaceChildren();
      searchStatus(errorText(error));
    }
  }
}
letterSearch.onsubmit = e => { e.preventDefault(); around = null; renderHistory(); };
letterSearch.onreset = () => {
  around = null;
  setDates(false);
  favoritesFilter.setAttribute('aria-pressed','false');
  queueMicrotask(() => renderHistory());
};
favoritesFilter.onclick = () => {
  favoritesFilter.setAttribute('aria-pressed', String(favoritesFilter.getAttribute('aria-pressed') !== 'true'));
  letterSearch.requestSubmit();
};
filterDates.onclick = () => {
  setDates(dateFields.hidden);
  if (dateFields.hidden) letterSearch.requestSubmit();
  else startInput.focus();
};
keywordInput.onsearch = () => letterSearch.requestSubmit();
startInput.onchange = endInput.onchange = () => letterSearch.requestSubmit();

let editingRecords = false;
async function removeRecords(selection, description) {
  if (editingRecords || choosingAttachment) return;
  const report = message => historySidebar.classList.contains('history-sidebar--closed') ? showNotice(message) : searchStatus(message);
  if (chatTurnCoordinator.getState().busy) return report('请等麻衣回复完再删除。');
  if (!confirm(description + '？聊天记录删除后无法撤销，长期记忆和已有备份会保留。')) return;
  editingRecords = true;
  updateChatTurnControls(chatTurnCoordinator.getState());
  try {
    if (selection) await api.deleteChatMessages(selection);
    else await api.clearChatHistory();
    window.maiLetters.forget(selection);
    around = null;
    const state = await readChatState();
    if (!chatTurnCoordinator.getState().busy) applyChatState(state);
    if (!selection) closeHistory();
  } catch (error) { report(errorText(error)); }
  finally { editingRecords = false; updateChatTurnControls(chatTurnCoordinator.getState()); }
}
function clearAllHistory() { return removeRecords(null, '清空全部聊天记录'); }
document.getElementById('delete-dates').onclick = () => {
  if (dateFields.hidden || !startInput.value || !endInput.value) {
    setDates(true);
    startInput.focus();
    return searchStatus('请选择开始和结束日期。同一天可填两次。');
  }
  if (startInput.value > endInput.value) return searchStatus('请检查日期范围。');
  return removeRecords({from:startInput.value, to:endInput.value},
    '删除 ' + startInput.value + ' 至 ' + endInput.value + ' 所有聊天记录（包括未匹配当前搜索的消息）');
};
