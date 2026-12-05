const { stableId } = require('../life/life-hub');
const { PET_ACTIONS, PET_EMOTIONS } = require('./reply');
const { makeLocalId } = require('../persistence/local-id');

function normalizeStoredMessage(message) {
  if (!message || !['user', 'assistant'].includes(message.role)) {
    return null;
  }
  const content = String(message.content || '').trim();
  if (!content) {
    return null;
  }
  const createdAt = message.createdAt || new Date().toISOString();
  return {
    id: String(message.id || stableId('message', message.role, createdAt, content)).slice(0, 120),
    role: message.role,
    content,
    action: PET_ACTIONS.has(message.action) ? message.action : undefined,
    emotion: PET_EMOTIONS.has(message.emotion) ? message.emotion : undefined,
    proactive: message.proactive === true,
    contextSource: message.contextSource === 'workspace' ? 'workspace' : undefined,
    source: ['girlfriend', 'greeting', 'reminder'].includes(message.source)
      ? message.source
      : undefined,
    createdAt
  };
}

function sessionTitleFromMessages(messages) {
  const firstUserMessage = messages.find((message) => message.role === 'user');
  if (!firstUserMessage) {
    return '新对话';
  }
  const title = String(firstUserMessage.content || '')
    .replace(/\s+/g, ' ')
    .trim();
  return title.length > 26 ? `${title.slice(0, 26)}…` : title || '新对话';
}

function normalizeSession(session, fallbackMessages = []) {
  const messages = (Array.isArray(session?.messages) ? session.messages : fallbackMessages)
    .map(normalizeStoredMessage)
    .filter(Boolean);
  const createdAt = session?.createdAt || messages[0]?.createdAt || new Date().toISOString();
  const updatedAt = session?.updatedAt
    || messages[messages.length - 1]?.createdAt
    || createdAt;
  return {
    id: String(session?.id || makeLocalId('chat')),
    title: String(session?.title || sessionTitleFromMessages(messages)).trim().slice(0, 40) || '新对话',
    createdAt,
    updatedAt,
    messages
  };
}

module.exports = {
  normalizeStoredMessage,
  normalizeSession,
  sessionTitleFromMessages
};
