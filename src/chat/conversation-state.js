// 维护 memoryState 中的 sessions 和 activeSessionId。函数直接更新传入状态，保存和广播由调用方负责。
function normalizeActiveSessionId(sessions, requestedId) {
  const requested = String(requestedId || '');
  return sessions.some((session) => session.id === requested)
    ? requested
    : sessions[0]?.id || '';
}

function createConversationState({
  createSession, sessionTitleFromMessages, maxSessions, maxMessages, maxMessageChars = 12000,
  autoContinue = false, canContinueProactively = () => true
}) {
  if (typeof createSession !== 'function' || typeof sessionTitleFromMessages !== 'function') {
    throw new Error('Conversation state requires session creation and title helpers.');
  }

  function getSession(memoryState, sessionId = memoryState.activeSessionId) {
    return memoryState.sessions.find((session) => session.id === sessionId) || null;
  }

  function ensureActiveSession(memoryState, sessionId) {
    const requested = getSession(memoryState, String(sessionId || ''));
    if (requested) {
      memoryState.activeSessionId = requested.id;
      return requested;
    }
    const active = getSession(memoryState);
    if (active) return active;
    if (memoryState.sessions.length >= maxSessions) {
      throw Object.assign(new Error('聊天记录已达到安全上限，请先删除不再需要的历史对话。'), {
        code: 'CHAT_SESSION_LIMIT_REACHED'
      });
    }
    const session = createSession();
    memoryState.sessions.unshift(session);
    memoryState.activeSessionId = session.id;
    return session;
  }

  function activateSession(memoryState, sessionId) {
    const session = getSession(memoryState, String(sessionId || ''));
    if (!session) return null;
    memoryState.activeSessionId = session.id;
    return session;
  }

  function createNewSession(memoryState) {
    const current = getSession(memoryState);
    if (current && current.messages.length === 0) {
      return { session: current, created: false };
    }
    if (memoryState.sessions.length >= maxSessions) {
      throw Object.assign(new Error('聊天记录已达到安全上限，请先删除不再需要的历史对话。'), {
        code: 'CHAT_SESSION_LIMIT_REACHED'
      });
    }
    const session = createSession();
    memoryState.sessions.unshift(session);
    memoryState.activeSessionId = session.id;
    return { session, created: true };
  }

  function renameSession(memoryState, sessionId, title, updatedAt) {
    const session = getSession(memoryState, String(sessionId || ''));
    if (!session) return null;
    session.title = title;
    session.updatedAt = updatedAt;
    return session;
  }

  function deleteSession(memoryState, sessionId) {
    const normalizedId = String(sessionId || '');
    memoryState.sessions = memoryState.sessions.filter((session) => session.id !== normalizedId);
    if (!memoryState.sessions.length) {
      memoryState.sessions = [createSession()];
    }
    memoryState.activeSessionId = normalizeActiveSessionId(memoryState.sessions, memoryState.activeSessionId);
    return getSession(memoryState);
  }

  function clearSessions(memoryState) {
    const session = createSession();
    memoryState.sessions = [session];
    memoryState.activeSessionId = session.id;
    return session;
  }

  // 只在提交阶段创建新段。旧段、原话证据和用户手动建会话的容量限制都不变。
  function appendTarget(memoryState, session, needed, { commit, proactive, allowContinuation = true }) {
    if (!Number.isFinite(maxMessages) || session.messages.length + needed <= maxMessages) return session;
    if (!autoContinue || !allowContinuation || session.id !== memoryState.activeSessionId || needed > maxMessages
      || (proactive && !canContinueProactively())) {
      throw Object.assign(new Error('这段聊天已达到单段安全上限。请新建一段对话后继续，原有历史会完整保留。'), {
        code: 'CHAT_HISTORY_LIMIT_REACHED'
      });
    }
    if (!commit) return session;
    const next = createSession();
    memoryState.sessions.unshift(next);
    memoryState.activeSessionId = next.id;
    return next;
  }

  // 单独删除助手消息后，用户有可能重新发同一句话。连续聊天按消息 ID 区分，
  // 不把本次发送误记成对旧消息的补答。
  function repeatsStoredMessage(session, userMessage) {
    const previous = session.messages.at(-1);
    return previous?.role === 'user' && previous.content === userMessage?.content
      && (!autoContinue || Boolean(userMessage?.id && userMessage.id === previous.id));
  }

  function prepareTurn(memoryState, { sessionId, userMessage, assistantMessage, allowContinuation }, commit) {
    const session = getSession(memoryState, String(sessionId || memoryState.activeSessionId || ''));
    if (!session) {
      throw Object.assign(new Error('这段聊天已不存在，请重新选择历史对话后再发送。'), {
        code: 'CHAT_SESSION_UNAVAILABLE'
      });
    }
    const appendsUser = Boolean(userMessage?.content) && !repeatsStoredMessage(session, userMessage);
    if ([userMessage, assistantMessage].some((message) => (
      typeof message?.content === 'string' && message.content.length > maxMessageChars
    ))) {
      throw Object.assign(new Error('单条聊天消息过长，请缩短后重试；本轮尚未提交。'), {
        code: 'CHAT_MESSAGE_TOO_LARGE'
      });
    }
    return appendTarget(memoryState, session, appendsUser ? 2 : 1, {
      commit, proactive: !userMessage, allowContinuation
    });
  }

  // 预检无副作用，取消请求或模型失败不会留下空段。
  function assertCanAppendTurn(memoryState, turn) {
    return prepareTurn(memoryState, turn, false);
  }

  function appendConversationTurn(memoryState, { sessionId, userMessage, assistantMessage, updatedAt }) {
    const session = prepareTurn(memoryState, { sessionId, userMessage, assistantMessage }, true);
    const useAutomaticTitle = !autoContinue || session.title === sessionTitleFromMessages(session.messages);
    let storedUserMessage = null;
    if (repeatsStoredMessage(session, userMessage)) {
      storedUserMessage = session.messages.at(-1);
    } else if (userMessage?.content) {
      storedUserMessage = userMessage;
      session.messages.push(storedUserMessage);
    }
    session.messages.push(assistantMessage);
    if (useAutomaticTitle) session.title = sessionTitleFromMessages(session.messages);
    session.updatedAt = updatedAt;
    memoryState.sessions = memoryState.sessions
      .sort((left, right) => String(right.updatedAt).localeCompare(String(left.updatedAt)));
    return { session, storedUserMessage };
  }

  // 主动消息绑定发起时的目标；该会话已删除时拒绝写入，避免误写当前会话。
  function appendProactiveMessage(memoryState, { sessionId, message, updatedAt }) {
    const targetId = String(sessionId || memoryState.activeSessionId || '');
    const target = targetId ? getSession(memoryState, targetId) : ensureActiveSession(memoryState);
    if (!target) {
      throw Object.assign(new Error('主动消息对应的聊天已不存在，消息没有写入其他会话。'), {
        code: 'CHAT_SESSION_UNAVAILABLE'
      });
    }
    if (typeof message?.content === 'string' && message.content.length > maxMessageChars) {
      throw Object.assign(new Error('主动消息过长，没有写入聊天记录。'), {
        code: 'CHAT_MESSAGE_TOO_LARGE'
      });
    }
    const session = appendTarget(memoryState, target, 1, { commit: true, proactive: true });
    session.messages.push(message);
    session.updatedAt = updatedAt;
    return session;
  }

  // 原段保留 ID，手动命名不变。自动生成的标题不应继续暴露已删除的原文。
  function deleteMessages(memoryState, matches) {
    let deleted = 0;
    const sessions = memoryState.sessions.map(session => {
      const messages = session.messages.filter(message => !matches(message));
      if (messages.length === session.messages.length) return session;
      deleted += session.messages.length - messages.length;
      const title = session.title === sessionTitleFromMessages(session.messages)
        ? sessionTitleFromMessages(messages) : session.title;
      return { ...session, messages, title };
    });
    if (deleted) memoryState.sessions = sessions;
    return deleted;
  }

  return {
    activateSession,
    appendConversationTurn,
    appendProactiveMessage,
    assertCanAppendTurn,
    clearSessions,
    createNewSession,
    deleteMessages,
    deleteSession,
    ensureActiveSession,
    getSession,
    renameSession
  };
}

module.exports = {
  createConversationState,
  normalizeActiveSessionId
};
