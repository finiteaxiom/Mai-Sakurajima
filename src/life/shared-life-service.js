const { advanceWorldState } = require('./world-engine');
const { normalizeEpisode, normalizeTopic, extractEpisodeCandidates, mergeEpisodes } = require('./shared-life');
const { synchronizeLifeHubState } = require('./life-hub-rebuild');
const { inspectDatabase } = require('../persistence/backup-engine');
const { publicContinuityState: buildPublicContinuityState } = require('./continuity-engine');
const { normalizePerson } = require('./life-hub');
const { makeLocalId } = require('../persistence/local-id');
const { MAX_PEOPLE, MAX_EPISODES } = require('../persistence/memory-limits');
const { evidenceAppearsInSource } = require('../memory/memory-extractor');

function createSharedLifeService({
  data, getChatWindow, saveMemory, getSession, conversationState, publicChatState,
  publicSessions, publicSessionMessages
}) {
  function refreshWorldState(now = Date.now()) {
    data.memory.world = advanceWorldState(data.memory.world, now);
    return data.memory.world;
  }

  function publicEpisodes() {
    return (data.memory.episodes || [])
      .slice()
      .sort((left, right) => (
        Number(right.pinned === true) - Number(left.pinned === true)
        || String(right.sourceCreatedAt || right.createdAt).localeCompare(String(left.sourceCreatedAt || left.createdAt))
      ))
      .map((episode) => ({ ...normalizeEpisode(episode) }));
  }

  function publicTopicThreads() {
    return (data.memory.topicThreads || [])
      .slice()
      .sort((left, right) => (
        Number(['active', 'waiting'].includes(right.status)) - Number(['active', 'waiting'].includes(left.status))
        || String(right.updatedAt).localeCompare(String(left.updatedAt))
      ))
      .map((topic) => ({ ...normalizeTopic(topic) }));
  }

  function publicSharedLifeState() {
    return {
      world: { ...refreshWorldState() },
      episodes: publicEpisodes(),
      topics: publicTopicThreads(),
      meta: { ...(data.memory.sharedLifeMeta || {}) }
    };
  }

  function publicLifeHubState() {
    synchronizeLifeHubState(data.memory);
    const health = inspectDatabase(data.memory);
    data.memory.hubMeta = {
      ...(data.memory.hubMeta || {}),
      lastHealthCheckAt: health.checkedAt
    };
    return {
      world: { ...refreshWorldState() },
      timeline: (data.memory.timeline || []).slice(0, 800).map((entry) => ({ ...entry, source: { ...(entry.source || {}) } })),
      people: (data.memory.people || []).map((person) => ({
        ...person,
        aliases: [...(person.aliases || [])],
        evidence: (person.evidence || []).map((item) => ({ ...item }))
      })),
      digests: (data.memory.memoryDigests || []).slice(0, 120).map((digest) => ({ ...digest, entryIds: [...(digest.entryIds || [])] })),
      health,
      meta: { ...(data.memory.hubMeta || {}) }
    };
  }

  function broadcastLifeHubState() {
    const state = publicLifeHubState();
    if (getChatWindow() && !getChatWindow().isDestroyed()) {
      getChatWindow().webContents.send('chat:life-hub-updated', state);
    }
    return state;
  }

  function publicContinuity() {
    const state = buildPublicContinuityState(data.memory);
    return {
      ...state,
      meta: {
        lastMigratedAt: data.memory.continuityMeta?.lastMigratedAt || ''
      }
    };
  }

  function broadcastContinuityState() {
    const state = publicContinuity();
    if (getChatWindow() && !getChatWindow().isDestroyed()) {
      getChatWindow().webContents.send('chat:continuity-updated', state);
    }
    return state;
  }

  function saveAndBroadcastContinuity() {
    saveMemory();
    broadcastLifeHubState();
    return broadcastContinuityState();
  }

  function addOrUpdatePerson(input = {}, personId = '') {
    const name = String(input.name || '').trim().slice(0, 80);
    const relation = String(input.relation || '').trim().slice(0, 40);
    if (!name || !relation) throw new Error('人物姓名和关系都不能为空。');
    const existing = data.memory.people.find((person) => person.id === String(personId || ''));
    const now = new Date().toISOString();
    if (existing) {
      existing.name = name;
      existing.relation = relation;
      existing.notes = String(input.notes || '').trim().slice(0, 600);
      existing.manual = true;
      existing.confidence = 1;
      existing.updatedAt = now;
    } else {
      data.memory.people.unshift(normalizePerson({
        id: makeLocalId('person'),
        name,
        relation,
        notes: input.notes,
        manual: true,
        confidence: 1,
        firstSeenAt: now,
        lastSeenAt: now,
        createdAt: now,
        updatedAt: now
      }));
    }
    data.memory.people = data.memory.people.slice(0, MAX_PEOPLE);
    saveMemory();
    return broadcastLifeHubState();
  }

  function locateConversationSource(input = {}) {
    const requestedSessionId = String(input.sessionId || input.sourceSessionId || '');
    const requestedMessageId = String(input.messageId || input.sourceMessageId || '');
    const evidence = String(input.evidence || '').replace(/\s+/g, ' ').trim();
    const candidateSessions = requestedSessionId
      ? [getSession(requestedSessionId), ...data.memory.sessions.filter((session) => session.id !== requestedSessionId)].filter(Boolean)
      : data.memory.sessions;
    if (input.readOnly === true) {
      // 旧证据可能只有原文。已有消息标识时不回退到别处的同名原话。
      for (const session of candidateSessions) {
        const message = session.messages.find(item => requestedMessageId
          ? item.id === requestedMessageId
          : evidence && item.role === 'user' && evidenceAppearsInSource(evidence, item.content));
        if (message) return {
          found: true, targetMessageId: message.id, targetSessionId: session.id,
          activeSessionId: data.memory.activeSessionId
        };
      }
      return { found: false, targetMessageId: '', targetSessionId: '', activeSessionId: data.memory.activeSessionId };
    }
    for (const session of candidateSessions) {
      const message = session.messages.find((item) => (
        (requestedMessageId && item.id === requestedMessageId)
        || (evidence && item.role === 'user' && evidenceAppearsInSource(evidence, item.content))
      ));
      if (!message) continue;
      conversationState.activateSession(data.memory, session.id);
      saveMemory();
      return { found: true, targetMessageId: message.id, ...publicChatState(session.id) };
    }
    return { found: false, targetMessageId: '', activeSessionId: data.memory.activeSessionId, sessions: publicSessions(), messages: publicSessionMessages() };
  }

  function broadcastSharedLifeState() {
    const state = publicSharedLifeState();
    if (getChatWindow() && !getChatWindow().isDestroyed()) {
      getChatWindow().webContents.send('chat:shared-life-updated', state);
      getChatWindow().webContents.send('chat:life-hub-updated', publicLifeHubState());
      getChatWindow().webContents.send('chat:continuity-updated', publicContinuity());
    }
    return state;
  }

  function updateEpisodeEntry(id, input = {}) {
    const episode = data.memory.episodes.find((item) => item.id === String(id || ''));
    if (!episode) throw new Error('找不到这段共同回忆。');
    if (typeof input.pinned === 'boolean') episode.pinned = input.pinned;
    if (input.title) episode.title = String(input.title).trim().slice(0, 100);
    if (input.summary) episode.summary = String(input.summary).trim().slice(0, 600);
    episode.updatedAt = new Date().toISOString();
    saveMemory();
    return broadcastSharedLifeState();
  }

  function setTopicStatus(id, status) {
    if (!['active', 'waiting', 'resolved', 'paused'].includes(status)) {
      throw new Error('无效的话题状态。');
    }
    const topic = data.memory.topicThreads.find((item) => item.id === String(id || ''));
    if (!topic) throw new Error('找不到这个话题。');
    topic.status = status;
    topic.updatedAt = new Date().toISOString();
    if (status === 'resolved' || status === 'paused') {
      topic.pendingQuestion = '';
      topic.nextFollowUpAt = 0;
      topic.resolvedAt = status === 'resolved' ? topic.updatedAt : '';
    } else {
      topic.resolvedAt = '';
    }
    saveMemory();
    return broadcastSharedLifeState();
  }

  function rebuildSharedLifeFromHistory(options = {}) {
    const total = { messages: 0, candidates: 0, added: 0, updated: 0, skipped: 0 };
    let episodes = data.memory.episodes || [];
    for (const session of data.memory.sessions) {
      for (const message of Array.isArray(session.messages) ? session.messages : []) {
        if (message?.role !== 'user' || message.contextSource === 'workspace') continue;
        total.messages += 1;
        const candidates = extractEpisodeCandidates(message.content);
        total.candidates += candidates.length;
        if (!candidates.length) continue;
        const merged = mergeEpisodes(episodes, candidates, {
          sourceText: message.content,
          sourceSessionId: session.id,
          sourceMessageId: message.id,
          sourceCreatedAt: message.createdAt,
          max: MAX_EPISODES
        });
        episodes = merged.episodes;
        total.added += merged.stats.added;
        total.updated += merged.stats.updated;
        total.skipped += merged.stats.skipped;
      }
    }
    data.memory.episodes = episodes;
    data.memory.sharedLifeMeta = {
      ...(data.memory.sharedLifeMeta || {}),
      lastRebuiltAt: new Date().toISOString(),
      lastRebuildMessageCount: total.messages
    };
    if (options.save !== false) saveMemory();
    return total;
  }

  return {
    publicSharedLifeState, publicLifeHubState, broadcastLifeHubState, publicContinuity,
    broadcastContinuityState, saveAndBroadcastContinuity, addOrUpdatePerson,
    locateConversationSource, broadcastSharedLifeState, updateEpisodeEntry, setTopicStatus,
    rebuildSharedLifeFromHistory
  };
}

module.exports = { createSharedLifeService };
