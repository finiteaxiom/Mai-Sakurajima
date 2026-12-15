function closeConversationContextMenu() {
  conversationContextSessionId = '';
  conversationContextMenu.classList.add('conversation-context-menu--hidden');
}

function openConversationContextMenu(event, session) {
  event.preventDefault();
  event.stopPropagation();
  conversationContextSessionId = String(session?.id || '');
  if (!conversationContextSessionId) return;

  globalThis.maiComfort?.updatePin(session.id);
  const fallback = session.name || '这段对话';
  conversationContextDeleteLabel.textContent = '删除对话';
  conversationContextRename.setAttribute('aria-label', `重命名“${session.title || fallback}”`);
  conversationContextDelete.setAttribute('aria-label', `删除“${session.title || fallback}”`);
  conversationContextMenu.classList.remove('conversation-context-menu--hidden');
  conversationContextMenu.style.left = '0px';
  conversationContextMenu.style.top = '0px';

  const triggerRect = event.currentTarget?.getBoundingClientRect?.();
  const menuRect = conversationContextMenu.getBoundingClientRect();
  const requestedX = event.clientX > 0 ? event.clientX : (triggerRect?.left || 12) + 24;
  const requestedY = event.clientY > 0 ? event.clientY : (triggerRect?.top || 12) + 18;
  const left = Math.max(8, Math.min(requestedX, window.innerWidth - menuRect.width - 8));
  const top = Math.max(8, Math.min(requestedY, window.innerHeight - menuRect.height - 8));
  conversationContextMenu.style.left = `${Math.round(left)}px`;
  conversationContextMenu.style.top = `${Math.round(top)}px`;
  requestAnimationFrame(() => conversationContextRename.focus());
}

function conversationContextSession() {
  return runtimeSessions.find((session) => session.id === conversationContextSessionId) || null;
}

async function renameConversationSession(session) {
  if (!session) return false;
  const values = await openInputDialog({
    title: '重命名对话',
    description: '名称会同步显示在最近对话与聊天历史中。',
    submitLabel: '重命名',
    fields: [{
      name: 'title',
      label: '对话名称',
      value: session.title || '新对话',
      maxLength: 80
    }]
  });
  if (!values || values.title === session.title) return false;
  try {
    applyChatState(await api.renameChatSession(session.id, values.title));
    showNotice('对话名称已更新。');
    return true;
  } catch (error) {
    showNotice(errorText(error));
    return false;
  }
}

async function deleteConversationSession(session) {
  if (!session) return false;
  const detail = '长期记忆不会受影响。';
  if (!window.confirm(`确定删除“${session.title || '这段对话'}”吗？${detail}`)) {
    return false;
  }
  try {
    applyChatState(await api.deleteChatSession(session.id));
    globalThis.maiComfort?.forget(session.id);
    showNotice('这段历史对话已删除，长期记忆仍然保留。');
    return true;
  } catch (error) {
    showNotice(errorText(error));
    return false;
  }
}
