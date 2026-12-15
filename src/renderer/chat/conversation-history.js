function openHistory() {
  setCompanionInspectorOpen(false);
  settingsOverlay.classList.add('overlay--hidden');
  memoryOverlay.classList.add('overlay--hidden');
  lifeOverlay.classList.add('overlay--hidden');
  momentsOverlay.classList.add('overlay--hidden');
  renderHistory();
  historySidebar.classList.remove('history-sidebar--closed');
  historyScrim.classList.remove('history-scrim--hidden');
}

function closeHistory() {
  historySidebar.classList.add('history-sidebar--closed');
  historyScrim.classList.add('history-scrim--hidden');
}

function historyDate(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return '';
  }
  const today = new Date();
  if (date.toDateString() === today.toDateString()) {
    return date.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
  }
  return date.toLocaleDateString('zh-CN', { month: 'numeric', day: 'numeric' });
}

function collectionIcon(kind) {
  const icon = document.createElement('span');
  icon.setAttribute('aria-hidden', 'true');
  icon.textContent = kind === 'plan' ? '◇' : '○';
  return icon;
}

function renderCompanionPlans() {
  const projects = (Array.isArray(continuityState?.projects) ? continuityState.projects : [])
    .filter((project) => project.status === 'active')
    .slice(0, 4);
  companionPlanList.replaceChildren();
  companionPlanEmpty.hidden = projects.length > 0;
  for (const project of projects) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'sidebar-collection-item';
    button.title = project.outcome || project.title;
    const body = document.createElement('span');
    body.className = 'sidebar-collection-item__body';
    const title = document.createElement('span');
    title.className = 'sidebar-collection-item__title';
    title.textContent = project.title;
    const meta = document.createElement('span');
    meta.className = 'sidebar-collection-item__meta';
    const nextStep = project.steps?.find((step) => step.status !== 'done');
    meta.textContent = nextStep ? `下一步：${nextStep.title}` : (project.outcome || '等待补充下一步');
    const badge = document.createElement('span');
    badge.className = 'sidebar-collection-item__badge';
    badge.textContent = `${Number(project.progress) || 0}%`;
    body.append(title, meta);
    button.append(collectionIcon('plan'), body, badge);
    button.addEventListener('click', async () => {
      await openSharedLife();
      selectSharedLifeTab('projects');
      document.querySelector(`[data-project-id="${CSS.escape(project.id)}"]`)?.scrollIntoView({ block: 'center' });
    });
    companionPlanList.appendChild(button);
  }
}

function orderedConversations() {
  return globalThis.maiComfort?.ordered(runtimeSessions) || runtimeSessions;
}

function renderRecentConversations() {
  const sessions = orderedConversations().filter((session) => session.messageCount > 0).slice(0, 6);
  recentList.replaceChildren();
  recentEmpty.hidden = sessions.length > 0;
  for (const session of sessions) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = `sidebar-collection-item${session.id === activeChatSessionId() ? ' sidebar-collection-item--active' : ''}`;
    button.dataset.chatSessionId = session.id;
    button.title = session.preview || session.title;
    const body = document.createElement('span');
    body.className = 'sidebar-collection-item__body';
    const title = document.createElement('span');
    title.className = 'sidebar-collection-item__title';
    title.textContent = (globalThis.maiComfort?.pinned(session.id) ? '置顶 · ' : '') + (session.title || '新对话');
    const meta = document.createElement('span');
    meta.className = 'sidebar-collection-item__meta';
    meta.textContent = `${historyDate(session.updatedAt)} · ${session.messageCount} 条`;
    body.append(title, meta);
    button.append(collectionIcon('chat'), body);
    button.addEventListener('click', async () => {
      if (session.id === activeChatSessionId()) return;
      try {
      applyChatState(await api.selectChatSession(session.id));
      } catch (error) {
        showNotice(errorText(error));
      }
    });
    button.addEventListener('contextmenu', (event) => openConversationContextMenu(event, session));
    recentList.appendChild(button);
  }
}

function renderCompanionContext() {
  const activePlans = (Array.isArray(continuityState?.projects) ? continuityState.projects : [])
    .filter((project) => project.status === 'active');
  const activeSession = runtimeSessions.find((session) => session.id === activeChatSessionId());
  contextMessageCount.textContent = String(activeSession?.messageCount || conversation.length || 0);
  contextMemoryCount.textContent = String(memories.length);
  contextPlanCount.textContent = String(activePlans.length);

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
    meta.textContent = nextStep ? `下一步 · ${nextStep.title}` : `${Number(project.progress) || 0}% 已完成`;
    const progress = document.createElement('div');
    progress.className = 'context-mini-progress';
    const bar = document.createElement('i');
    bar.style.width = `${Math.max(0, Math.min(100, Number(project.progress) || 0))}%`;
    progress.appendChild(bar);
    item.append(title, meta, progress);
    contextPlanList.appendChild(item);
  }

  const todayItems = (Array.isArray(lifeState?.items) ? lifeState.items : [])
    .filter((item) => item.completed !== true)
    .sort((left, right) => String(left.effectiveDueAt || left.dueAt || '9999').localeCompare(String(right.effectiveDueAt || right.dueAt || '9999')))
    .slice(0, 3);
  contextTodayList.replaceChildren();
  contextTodayEmpty.hidden = todayItems.length > 0;
  for (const lifeItem of todayItems) {
    const item = document.createElement('article');
    item.className = 'context-list-item';
    const title = document.createElement('strong');
    title.textContent = lifeItem.title;
    const meta = document.createElement('small');
    meta.textContent = `${LIFE_KIND_LABELS[lifeItem.kind] || '待办'} · ${lifeDate(lifeItem.effectiveDueAt || lifeItem.dueAt) || '未设置时间'}`;
    item.append(title, meta);
    contextTodayList.appendChild(item);
  }
}

function renderCompanionWorkspace() {
  const turnState = chatTurnCoordinator.getState();
  const chatTurnPending = Boolean(turnState.activeTurnToken);
  sendButton.textContent = turnState.cancellationPending ? '取消中…' : chatTurnPending ? '停止' : '发送';
  sendButton.setAttribute('aria-label', turnState.cancellationPending ? '正在取消当前回复' : chatTurnPending ? '停止当前回复' : '发送');
  sendButton.disabled = turnState.cancellationPending;
  const activeSession = runtimeSessions.find((session) => session.id === activeChatSessionId());
  const title = activeSession?.title || '新对话';
  activeSessionTitle.textContent = title;
  conversationModelBadge.textContent = '本地 · Qwen3.5-4B';
  conversationMemoryBadge.textContent = chatConfig.memoryEnabled === false ? '记忆已关闭' : '记忆已开启';
  setCapabilityChips(['长期记忆', '现实时间', '主动关心']);
  renderCompanionPlans();
  renderRecentConversations();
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
  syncCompanionInspectorDrawer();
}

function renderHistory() {
  historyList.replaceChildren();
  const visibleSessions = orderedConversations();
  historyEmpty.classList.toggle('history-empty--hidden', visibleSessions.length > 0);
  clearHistoryButton.disabled = visibleSessions.length === 0;
  for (const session of visibleSessions) {
    const item = document.createElement('article');
    item.className = `history-item${session.id === activeChatSessionId() ? ' history-item--active' : ''}`;
    item.tabIndex = 0;
    item.setAttribute('role', 'button');
    item.dataset.chatSessionId = session.id;
    const main = document.createElement('div');
    main.className = 'history-item__main';
    const title = document.createElement('p');
    title.className = 'history-item__title';
    title.textContent = (globalThis.maiComfort?.pinned(session.id) ? '置顶 · ' : '') + (session.title || '新对话');
    const preview = document.createElement('p');
    preview.className = 'history-item__preview';
    preview.textContent = session.preview || '还没有消息';
    const meta = document.createElement('span');
    meta.className = 'history-item__meta';
    meta.textContent = `${historyDate(session.updatedAt)} · ${session.messageCount} 条`;
    main.append(title, preview, meta);
    const actions = document.createElement('div');
    actions.className = 'history-item__actions';
    const renameButton = document.createElement('button');
    renameButton.className = 'history-item__control history-item__rename';
    renameButton.type = 'button';
    renameButton.textContent = '✎';
    renameButton.title = '重命名这段对话';
    renameButton.setAttribute('aria-label', `重命名“${session.title || '这段对话'}”`);
    renameButton.addEventListener('click', async (event) => { event.stopPropagation(); await renameConversationSession(session, 'chat'); });
    const deleteButton = document.createElement('button');
    deleteButton.className = 'history-item__control history-item__delete';
    deleteButton.type = 'button';
    deleteButton.textContent = '×';
    deleteButton.title = '删除这段历史';
    deleteButton.setAttribute('aria-label', `删除“${session.title || '这段对话'}”`);
    deleteButton.addEventListener('click', async (event) => { event.stopPropagation(); await deleteConversationSession(session, 'chat'); });
    actions.append(renameButton, deleteButton);
    const selectSession = async () => {
      if (session.id === activeChatSessionId()) { closeHistory(); return; }
      try { applyChatState(await api.selectChatSession(session.id)); closeHistory(); }
      catch (error) { showNotice(errorText(error)); }
    };
    item.addEventListener('click', selectSession);
    item.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); selectSession(); }
    });
    item.addEventListener('contextmenu', (event) => openConversationContextMenu(event, session));
    item.append(main, actions);
    historyList.appendChild(item);
  }
}

// 用 Main 的完整快照重画会话；调用方通过协调器同步替换视图身份。
const sessionScroll = new Map();
const sessionDrafts = new Map();
let displayedSession = '';
function projectChatState(state) {
  const next = String(state?.activeSessionId || '');
  if (displayedSession) {
    sessionScroll.delete(displayedSession);
    const anchor = visibleHistoryAnchor();
    sessionScroll.set(displayedSession, { anchor, preserve: true, top: messagesElement.scrollTop, follow: globalThis.window?.maiPresentation?.isFollowing() });
    if (sessionScroll.size > 64) sessionScroll.delete(sessionScroll.keys().next().value);
  }
  if (!displayedSession || next !== displayedSession) messageInput.placeholder = '想和麻衣聊些什么？';
  const changed = displayedSession && next !== displayedSession;
  closeConversationContextMenu();
  if (changed) {
    if (messageInput.value) sessionDrafts.set(displayedSession, { value: messageInput.value, start: messageInput.selectionStart, end: messageInput.selectionEnd });
    else sessionDrafts.delete(displayedSession);
    const draft = sessionDrafts.get(next);
    messageInput.value = draft?.value || '';
    messageInput.setSelectionRange?.(draft?.start || 0, draft?.end || 0);
    globalThis.maiComfort?.clearPlace();
    sessionDrafts.delete(next);
    resizeInput();
    ++attachmentSelection;
    choosingAttachment = false;
    pendingAttachment = null;
    renderChatAttachment();
  }
  displayedSession = next;
  runtimeSessions = Array.isArray(state?.sessions) ? state.sessions : [];
  loadHistory(Array.isArray(state?.messages) ? state.messages : [], { ...sessionScroll.get(next), targetId: state?.targetMessageId || (changed || !sessionScroll.has(next) ? globalThis.maiComfort?.bookmark(next) : undefined) });
  if (changed) globalThis.window?.maiPresentation?.animateView(messagesElement);
  renderHistory();
  renderCompanionWorkspace();
}

function applyChatState(state) {
  return chatTurnCoordinator.applyChatState(state);
}

async function beginNewChat() {
  if (chatTurnCoordinator.getState().busy) { showNotice('请等麻衣回复完这一条消息。'); return; }
  try {
    applyChatState(await api.newChatSession());
    closeHistory();
    hideNotice();
    showNotice('已开始一段新的对话，旧对话和长期记忆都还在。');
    messageInput.focus();
  } catch (error) { showNotice(errorText(error)); }
}

async function clearAllHistory() {
  if (!window.confirm('确定清空全部聊天历史吗？长期记忆会保留，此操作无法撤销。')) return;
  clearHistoryButton.disabled = true;
  try {
    const previous = runtimeSessions.slice();
    applyChatState(await api.clearChatHistory());
    for (const session of previous) globalThis.maiComfort?.forget(session.id);
    sessionScroll.clear();
    sessionDrafts.clear();
    closeHistory();
    showNotice('聊天历史已清空，长期记忆仍然保留。');
  } catch (error) { showNotice(errorText(error)); }
  finally { clearHistoryButton.disabled = false; }
}
