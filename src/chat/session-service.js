const { normalizeStoredMessage } = require('./session-record');
const { readTimeline, deletionPredicate } = require('./chat-timeline');
const { clearRelationshipWaiting } = require('../life/companion-state');
const { MAX_CONTACT_COUNT } = require('../settings/chat-settings');

function createSessionService({
  getMemoryState, conversationState, chatAttachmentGateway, chatRequestLifecycle,
  saveMemory, cancelFollowUp, scheduleGirlfriendFollowUp
}) {
  function getSession(sessionId = getMemoryState().activeSessionId) {
    const memoryState = getMemoryState();
    return conversationState.getSession(memoryState, sessionId);
  }

  function ensureActiveSession(sessionId) {
    const memoryState = getMemoryState();
    return conversationState.ensureActiveSession(memoryState, sessionId);
  }

  function publicSessionMessages(sessionId = getMemoryState().activeSessionId) {
    const session = getSession(sessionId);
    if (!session) {
      return [];
    }
    return session.messages
      .map(normalizeStoredMessage)
      .filter(Boolean);
  }

  function publicSessions() {
    const memoryState = getMemoryState();
    return memoryState.sessions
      .slice()
      .sort((left, right) => String(right.updatedAt).localeCompare(String(left.updatedAt)))
      .map((session) => {
        const latest = session.messages[session.messages.length - 1];
        return {
          id: session.id,
          title: session.title,
          preview: String(latest?.content || '还没有消息').replace(/\s+/g, ' ').slice(0, 72),
          messageCount: session.messages.length,
          createdAt: session.createdAt,
          updatedAt: session.updatedAt,
          active: session.id === memoryState.activeSessionId,
          runtimeMode: 'chat'
        };
      });
  }

  function publicChatState(sessionId = getMemoryState().activeSessionId) {
    const session = ensureActiveSession(sessionId);
    return {
      runtimeMode: 'chat',
      activeSessionId: session.id,
      sessions: publicSessions(),
      messages: publicSessionMessages(session.id),
      lastRun: null
    };
  }

  function getChatTimeline(input) {
    return readTimeline(getMemoryState(), input);
  }

  function deleteChatMessages(input) {
    const state = getMemoryState();
    const matches = deletionPredicate(state, input);
    if (chatRequestLifecycle.activeCount()) throw new Error('请等这轮回复结束后再删除聊天记录。');
    const { sessions, relationship, activeSessionId } = state;
    const waiting = relationship?.waitingSessionId && getSession(relationship.waitingSessionId);
    const resetWaiting = waiting?.messages?.length && matches(waiting.messages.at(-1));
    const deleted = conversationState.deleteMessages(state, matches);
    if (deleted) {
      try {
        if (resetWaiting) clearRelationshipWaiting(state, MAX_CONTACT_COUNT);
        saveMemory();
      } catch (error) {
        state.sessions = sessions;
        if (resetWaiting) state.relationship = relationship;
        throw error;
      }
      if (resetWaiting) cancelFollowUp();
    }
    return { deleted, activeSessionId };
  }

  function resetRelationshipWaiting() {
    const memoryState = getMemoryState();
    clearRelationshipWaiting(memoryState, MAX_CONTACT_COUNT);
    cancelFollowUp();
  }

  function createNewChatSession() {
    const memoryState = getMemoryState();
    const previousSessionId = memoryState.activeSessionId;
    const { session } = conversationState.createNewSession(memoryState);
    if (session.id !== previousSessionId) {
      chatAttachmentGateway.clear();
      chatRequestLifecycle.cancelSession(previousSessionId, 'session_switched');
    }
    resetRelationshipWaiting();
    saveMemory();
    scheduleGirlfriendFollowUp();
    return publicChatState(session.id);
  }

  function selectChatSession(sessionId) {
    const memoryState = getMemoryState();
    const requested = conversationState.getSession(memoryState, sessionId);
    if (!requested) {
      throw new Error('找不到这段历史对话，它可能已经被删除。');
    }
    const previousSessionId = memoryState.activeSessionId;
    if (previousSessionId !== requested.id) {
      chatAttachmentGateway.clear();
      chatRequestLifecycle.cancelSession(previousSessionId, 'session_switched');
    }
    const session = conversationState.activateSession(memoryState, sessionId);
    if (!session) {
      throw new Error('找不到这段历史对话，它可能已经被删除。');
    }
    saveMemory();
    return publicChatState(session.id);
  }

  function renameChatSession(sessionId, title) {
    const memoryState = getMemoryState();
    const session = getSession(String(sessionId || ''));
    if (!session) {
      throw new Error('找不到这段历史对话，它可能已经被删除。');
    }
    const normalizedTitle = String(title || '').trim().replace(/\s+/g, ' ').slice(0, 80);
    if (!normalizedTitle) {
      throw new Error('对话名称不能为空。');
    }
    conversationState.renameSession(memoryState, session.id, normalizedTitle, new Date().toISOString());
    saveMemory();
    return publicChatState();
  }

  function deleteChatSession(sessionId) {
    const memoryState = getMemoryState();
    if (sessionId === memoryState.activeSessionId) chatAttachmentGateway.clear();
    chatRequestLifecycle.cancelSession(sessionId, 'session_deleted');
    conversationState.deleteSession(memoryState, sessionId);
    resetRelationshipWaiting();
    saveMemory();
    scheduleGirlfriendFollowUp();
    return publicChatState();
  }

  function clearChatHistory() {
    const memoryState = getMemoryState();
    chatAttachmentGateway.clear();
    chatRequestLifecycle.cancelAll('history_cleared');
    const session = conversationState.clearSessions(memoryState);
    resetRelationshipWaiting();
    saveMemory();
    scheduleGirlfriendFollowUp();
    return publicChatState(session.id);
  }

  return {
    getSession,
    ensureActiveSession,
    publicSessionMessages,
    publicSessions,
    publicChatState,
    getChatTimeline,
    deleteChatMessages,
    resetRelationshipWaiting,
    createNewChatSession,
    selectChatSession,
    renameChatSession,
    deleteChatSession,
    clearChatHistory
  };
}

module.exports = { createSessionService };
