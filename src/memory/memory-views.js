const { canonicalizeMemoryKey, normalizeEvidenceTrail } = require('./memory-engine');
const { MEMORY_CATEGORIES, MAX_LONG_TERM_MEMORIES } = require('../persistence/memory-limits');
const { publicContinuityState: buildPublicContinuityState } = require('../life/continuity-engine');
const { CONTEXT_WINDOW: EMBEDDED_CONTEXT_WINDOW } = require('../model/embedded-model-provider');

function createMemoryViews({
  data, knowledgeService, MAX_PROMPT_TOKENS, CURRENT_CONVERSATION_TOKEN_BUDGET,
  MEMORY_CONTEXT_TOKEN_BUDGET, HISTORICAL_RECALL_TOKEN_BUDGET, MAX_MEMORY_CONTEXT,
  MAX_CHAT_SESSIONS, MAX_MESSAGES_PER_SESSION, MAX_CONTEXT_MESSAGES
}) {
  function publicMemories() {
    return data.memory.facts
      .slice()
      .sort((left, right) => {
        const pinnedDifference = Number(right.pinned === true) - Number(left.pinned === true);
        if (pinnedDifference !== 0) {
          return pinnedDifference;
        }
        const importanceDifference = Number(right.importance || 0) - Number(left.importance || 0);
        if (importanceDifference !== 0) {
          return importanceDifference;
        }
        return String(right.updatedAt || '').localeCompare(String(left.updatedAt || ''));
      })
      .map((fact) => ({
        id: fact.id,
        text: fact.text,
        key: canonicalizeMemoryKey(fact.key),
        category: MEMORY_CATEGORIES.has(fact.category) ? fact.category : 'other',
        importance: fact.importance,
        pinned: fact.pinned === true,
        ...(fact.excludeReply === true && { excludeReply: true }),
        ...(fact.excludeReel === true && { excludeReel: true }),
        ...(Number.isSafeInteger(fact.quietUntil) && fact.quietUntil > 0 && { quietUntil: fact.quietUntil }),
        source: fact.source === 'manual' ? 'manual' : 'conversation',
        confidence: Math.max(0, Math.min(1, Number(fact.confidence) || 0)),
        evidence: String(fact.evidence || ''),
        sourceSessionId: String(fact.sourceSessionId || ''),
        sourceMessageId: String(fact.sourceMessageId || ''),
        sourceCreatedAt: fact.sourceCreatedAt || '',
        evidenceTrail: normalizeEvidenceTrail(fact.evidenceTrail, {
          evidence: fact.evidence,
          sourceSessionId: fact.sourceSessionId,
          sourceMessageId: fact.sourceMessageId,
          sourceCreatedAt: fact.sourceCreatedAt,
          recordedAt: fact.updatedAt
        }),
        temporalStatus: fact.temporalStatus || 'current',
        validFrom: fact.validFrom || '',
        validTo: fact.validTo || '',
        cause: fact.cause || '',
        effect: fact.effect || '',
        confirmationCount: Math.max(1, Number(fact.confirmationCount) || 1),
        history: Array.isArray(fact.history) ? fact.history.slice(-12) : [],
        useCount: Number(fact.useCount) || 0,
        lastUsedAt: fact.lastUsedAt || '',
        retrievalCount: Number(fact.retrievalCount ?? fact.useCount) || 0,
        lastRetrievedAt: fact.lastRetrievedAt || fact.lastUsedAt || '',
        lastConfirmedAt: fact.lastConfirmedAt || '',
        createdAt: fact.createdAt,
        updatedAt: fact.updatedAt
      }));
  }

  function publicMemoryDiagnostics() {
    const messages = data.memory.sessions.reduce(
      (total, session) => total + (Array.isArray(session.messages) ? session.messages.length : 0),
      0
    );
    const archivedTaskMessages = data.memory.legacyAgentArchive.reduce(
      (total, session) => total + (Array.isArray(session.messages) ? session.messages.length : 0),
      0
    );
    const continuity = buildPublicContinuityState(data.memory);
    return {
      version: data.memory.version,
      facts: data.memory.facts.length,
      pinnedFacts: data.memory.facts.filter((fact) => fact.pinned === true).length,
      rejectedFacts: (data.memory.memoryCorrections || []).length,
      episodes: (data.memory.episodes || []).length,
      openTopics: (data.memory.topicThreads || []).filter((topic) => ['active', 'waiting'].includes(topic.status)).length,
      timelineEntries: (data.memory.timeline || []).length,
      people: (data.memory.people || []).length,
      memoryDigests: (data.memory.memoryDigests || []).length,
      projects: continuity.projects.length,
      habits: continuity.habits.length,
      focusSessions: (data.memory.assistant?.focusSessions || []).length,
      knowledgeLibraries: knowledgeService.state.libraries.length,
      knowledgeDocuments: knowledgeService.state.documents.length,
      memoryReviewItems: continuity.reviews.length,
      sessions: data.memory.sessions.length,
      messages,
      archivedTaskSessions: data.memory.legacyAgentArchive.length,
      archivedTaskMessages,
      contextWindowTokens: EMBEDDED_CONTEXT_WINDOW,
      maxPromptTokens: MAX_PROMPT_TOKENS,
      currentConversationTokenBudget: CURRENT_CONVERSATION_TOKEN_BUDGET,
      memoryContextTokenBudget: MEMORY_CONTEXT_TOKEN_BUDGET,
      historicalRecallTokenBudget: HISTORICAL_RECALL_TOKEN_BUDGET,
      maxStoredFacts: MAX_LONG_TERM_MEMORIES,
      maxMemoryFactsPerRequest: MAX_MEMORY_CONTEXT,
      maxStoredSessions: MAX_CHAT_SESSIONS,
      maxStoredMessagesPerSession: MAX_MESSAGES_PER_SESSION,
      maxContextMessagesPerRequest: MAX_CONTEXT_MESSAGES,
      lastRebuiltAt: data.memory.memoryMeta?.lastRebuiltAt || '',
      lastRebuildMessageCount: Number(data.memory.memoryMeta?.lastRebuildMessageCount) || 0
    };
  }

  return {
    publicMemories, publicMemoryDiagnostics
  };
}

module.exports = { createMemoryViews };
