const { makeLocalId } = require('../persistence/local-id');
const { beginRelationshipWaiting, recordCompanionMessage, applyMindTurn, recordProactiveGreeting, resetMind, markMindUserReturned, recordRelationshipUserReply } = require('../life/companion-state');
const { MAX_CONTACT_COUNT } = require('../settings/chat-settings');
const { localDateKey } = require('../life/intelligence');

function createCompanionTurn({
  conversationState, data, applySharedLifeTurn, saveMemory, broadcastSharedLifeState,
  chatPromptContext, publicLifeItems, WEATHER_CACHE_DURATION_MS, cancelFollowUp
}) {
  function appendProactiveHistory(reply, source = 'girlfriend', sessionId = data.memory.activeSessionId) {
    const now = new Date().toISOString();
    const session = conversationState.appendProactiveMessage(data.memory, {
      sessionId,
      message: {
        id: makeLocalId('message'),
        role: 'assistant',
        content: String(reply.content || '').trim(),
        action: reply.action,
        emotion: reply.emotion,
        proactive: true,
        source,
        createdAt: now
      },
      updatedAt: now
    });
    const timestamp = Date.now();
    const relationship = data.memory.relationship;
    if (session.id !== sessionId && relationship?.waitingSessionId === sessionId) {
      beginRelationshipWaiting(data.memory, { ...relationship, waitingSessionId: session.id }, MAX_CONTACT_COUNT);
    }
    recordCompanionMessage(data.memory, timestamp, MAX_CONTACT_COUNT);
    applyMindTurn(data.memory, {
      reply: {
        ...reply,
        mind: {
          ...(reply?.mind || {}),
          intimacyDelta: Number(reply?.mind?.intimacyDelta) || 0,
          trustDelta: Number(reply?.mind?.trustDelta) || 0
        }
      },
      topic: reply?.mind?.topic,
      now: timestamp
    });
    applySharedLifeTurn('', {
      ...reply,
      mind: {
        ...(reply?.mind || {}),
        topic: reply?.mind?.topic || data.memory.mind.activeTopic,
        pendingQuestion: reply?.mind?.pendingQuestion || data.memory.mind.pendingQuestion
      }
    }, session.id, now);
    if (source === 'greeting') {
      const today = localDateKey(new Date(timestamp));
      recordProactiveGreeting(data.memory, timestamp, today);
    }
    saveMemory();
    broadcastSharedLifeState();
    return session;
  }

  function publicMindState() {
    return chatPromptContext.publicMindState(data.memory);
  }

  function resetMindState() {
    resetMind(data.memory);
    saveMemory();
    return publicLifeState();
  }

  function publicLifeState() {
    const weather = data.memory.reality?.weather;
    return {
      mind: publicMindState(),
      items: publicLifeItems(),
      weather: weather
        ? {
            ...weather,
            stale: Date.now() - Number(weather.fetchedAt || 0) >= WEATHER_CACHE_DURATION_MS
          }
        : null,
      weatherEnabled: data.settings.deepseek.weatherEnabled === true,
      weatherCity: String(data.settings.deepseek.weatherCity || '').trim().slice(0, 80)
    };
  }

  function noteUserReply(options = {}) {
    cancelFollowUp();
    const now = Date.now();
    markMindUserReturned(data.memory, now);
    recordRelationshipUserReply(data.memory, now, MAX_CONTACT_COUNT);
    if (options.save !== false) saveMemory();
  }

  return {
    appendProactiveHistory, publicMindState, resetMindState, publicLifeState, noteUserReply
  };
}

module.exports = { createCompanionTurn };
