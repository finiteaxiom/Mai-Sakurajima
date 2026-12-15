const {
  resolveCanonicalFactConflicts,
  canonicalizeMemoryKey,
  normalizeEvidenceTrail,
  normalizeMemoryText
} = require('../memory/memory-engine');
const {
  normalizeTemporalMetadata,
  normalizeTimelineEntry,
  normalizePerson,
  normalizeDigest,
  rebuildTimeline,
  buildDigests
} = require('../life/life-hub');
const {
  normalizeMemoryCorrection,
  memoryCandidateIsBlocked,
  normalizeEpisode,
  normalizeTopic
} = require('../life/shared-life');
const {
  normalizeActiveSessionId
} = require('../chat/conversation-state');
const {
  normalizeLifeItem,
  migrateMindState,
  normalizeBehaviorPatterns
} = require('../life/intelligence');
const {
  normalizeMomentsState
} = require('../life/moments');
const {
  deriveContinuityState
} = require('../life/continuity-engine');
const {
  normalizeAssistantState
} = require('../life/life-assistant');
const {
  normalizeWorldState
} = require('../life/world-engine');
const {
  normalizeRelationshipState
} = require('../life/companion-state');
const {
  MAX_CONTACT_COUNT
} = require('../settings/chat-settings');
const {
  MEMORY_CATEGORIES,
  MAX_LONG_TERM_MEMORIES,
  MAX_MEMORY_CORRECTIONS,
  MAX_LIFE_ITEMS,
  MAX_EPISODES,
  MAX_TOPIC_THREADS,
  MAX_TIMELINE_ENTRIES,
  MAX_PEOPLE,
  MAX_MEMORY_DIGESTS,
  MEMORY_SCHEMA_VERSION,
  MAX_PROJECTS,
  MAX_HABITS
} = require('./memory-limits');
const { makeLocalId } = require('./local-id');
const { normalizeSpace } = require('../life/living-space');
const { normalizeSession } = require('../chat/session-record');

function normalizeLegacyAgentArchive(stored) {
  const source = Array.isArray(stored?.legacyAgentArchive)
    ? stored.legacyAgentArchive
    : Array.isArray(stored?.agentSessions)
      ? stored.agentSessions
      : [];
  return source
    .map((session) => {
      const normalized = normalizeSession(session);
      return {
        ...normalized,
        title: String(session?.title || normalized.title || '旧任务记录').trim().slice(0, 80),
        archivedAt: session?.archivedAt || new Date().toISOString(),
        source: 'retired-agent-v5',
        runs: Array.isArray(session?.runs) ? session.runs.slice(-120) : [],
        taskState: session?.taskState && typeof session.taskState === 'object'
          ? session.taskState
          : null
      };
    })
    .filter((session) => session.messages.length || session.runs.length || session.taskState);
}

function normalizeMemoryState(stored) {
  const facts = resolveCanonicalFactConflicts((Array.isArray(stored?.facts) ? stored.facts : [])
    .map((fact) => ({
      id: String(fact?.id || makeLocalId('memory')),
      text: normalizeMemoryText(fact?.text),
      key: canonicalizeMemoryKey(fact?.key),
      category: MEMORY_CATEGORIES.has(fact?.category) ? fact.category : 'other',
      importance: Math.max(1, Math.min(5, Math.round(Number(fact?.importance) || 3))),
      pinned: fact?.pinned === true,
        ...(fact?.excludeReply === true && { excludeReply: true }),
        ...(fact?.excludeReel === true && { excludeReel: true }),
        ...(Number.isSafeInteger(fact?.quietUntil) && fact.quietUntil > 0 && { quietUntil: fact.quietUntil }),
      source: fact?.source === 'manual' ? 'manual' : 'conversation',
      confidence: Math.max(0, Math.min(1, Number(fact?.confidence) || (fact?.source === 'manual' ? 1 : 0.75))),
      evidence: String(fact?.evidence || '').replace(/\s+/g, ' ').trim().slice(0, 240),
      sourceSessionId: String(fact?.sourceSessionId || '').slice(0, 120),
      sourceMessageId: String(fact?.sourceMessageId || '').slice(0, 120),
      sourceCreatedAt: fact?.sourceCreatedAt || fact?.createdAt || '',
      evidenceTrail: normalizeEvidenceTrail(fact?.evidenceTrail, {
        evidence: fact?.evidence,
        sourceSessionId: fact?.sourceSessionId,
        sourceMessageId: fact?.sourceMessageId,
        sourceCreatedAt: fact?.sourceCreatedAt || fact?.createdAt,
        recordedAt: fact?.updatedAt || fact?.createdAt
      }),
      temporalStatus: normalizeTemporalMetadata(fact, fact?.sourceCreatedAt || fact?.createdAt).status,
      validFrom: normalizeTemporalMetadata(fact, fact?.sourceCreatedAt || fact?.createdAt).validFrom,
      validTo: normalizeTemporalMetadata(fact, fact?.sourceCreatedAt || fact?.createdAt).validTo,
      cause: normalizeTemporalMetadata(fact, fact?.sourceCreatedAt || fact?.createdAt).cause,
      effect: normalizeTemporalMetadata(fact, fact?.sourceCreatedAt || fact?.createdAt).effect,
      confirmationCount: Math.max(1, Math.round(Number(fact?.confirmationCount) || 1)),
      history: (Array.isArray(fact?.history) ? fact.history : [])
        .map((entry) => ({
          text: normalizeMemoryText(entry?.text),
          evidence: String(entry?.evidence || '').replace(/\s+/g, ' ').trim().slice(0, 240),
          temporalStatus: ['current', 'historical', 'future', 'uncertain'].includes(entry?.temporalStatus)
            ? entry.temporalStatus
            : 'historical',
          validFrom: entry?.validFrom || '',
          validTo: entry?.validTo || entry?.replacedAt || '',
          cause: String(entry?.cause || '').slice(0, 240),
           effect: String(entry?.effect || '').slice(0, 240),
           confirmationCount: Math.max(1, Math.round(Number(entry?.confirmationCount) || 1)),
           evidenceTrail: normalizeEvidenceTrail(entry?.evidenceTrail, {
             evidence: entry?.evidence,
             sourceSessionId: entry?.sourceSessionId,
             sourceMessageId: entry?.sourceMessageId,
             sourceCreatedAt: entry?.sourceCreatedAt,
             recordedAt: entry?.replacedAt
           }),
           replacedAt: entry?.replacedAt || ''
        }))
        .filter((entry) => entry.text)
        .slice(-12),
      useCount: Math.max(0, Math.round(Number(fact?.useCount) || 0)),
      lastUsedAt: fact?.lastUsedAt || '',
      retrievalCount: Math.max(0, Math.round(Number(fact?.retrievalCount ?? fact?.useCount) || 0)),
      lastRetrievedAt: fact?.lastRetrievedAt || fact?.lastUsedAt || '',
      lastConfirmedAt: fact?.lastConfirmedAt || fact?.updatedAt || fact?.createdAt || '',
      createdAt: fact?.createdAt || new Date().toISOString(),
      updatedAt: fact?.updatedAt || fact?.createdAt || new Date().toISOString()
    }))
    .filter((fact) => fact.text.length >= 3)
    .slice(0, MAX_LONG_TERM_MEMORIES));
  const memoryCorrections = (Array.isArray(stored?.memoryCorrections) ? stored.memoryCorrections : [])
    .map(normalizeMemoryCorrection)
    .filter((item) => item.targetKey || item.targetTextKey || item.targetDigest)
    .slice(-MAX_MEMORY_CORRECTIONS);
  const activeFacts = facts.filter((fact) => !memoryCandidateIsBlocked(fact, memoryCorrections));

  let sessions = (Array.isArray(stored?.sessions) ? stored.sessions : [])
    .map((session) => normalizeSession(session));

  if (!sessions.length && Array.isArray(stored?.history) && stored.history.length) {
    sessions = [normalizeSession({
      id: makeLocalId('chat'),
      title: '从旧版本恢复的对话'
    }, stored.history)];
  }

  if (!sessions.length) {
    sessions = [normalizeSession({ id: makeLocalId('chat'), title: '新对话' })];
  }

  const requestedActiveId = String(stored?.activeSessionId || '');
  const activeSessionId = normalizeActiveSessionId(sessions, requestedActiveId);

  const legacyAgentArchive = normalizeLegacyAgentArchive(stored);

  const lifeItems = (Array.isArray(stored?.lifeItems) ? stored.lifeItems : [])
    .map((item) => {
      const normalized = normalizeLifeItem(item);
      return {
        ...normalized,
        id: normalized.id || makeLocalId('life')
      };
    })
    .filter((item) => item.title && item.dueAt)
    .slice(0, MAX_LIFE_ITEMS);

  const storedWeather = stored?.reality?.weather;
  const weather = storedWeather && typeof storedWeather === 'object'
    ? {
        city: String(storedWeather.city || '').slice(0, 80),
        locationName: String(storedWeather.locationName || '').slice(0, 100),
        temperature: Number(storedWeather.temperature),
        apparentTemperature: Number(storedWeather.apparentTemperature),
        weatherCode: Number(storedWeather.weatherCode),
        description: String(storedWeather.description || '').slice(0, 60),
        windSpeed: Number(storedWeather.windSpeed),
        fetchedAt: Math.max(0, Number(storedWeather.fetchedAt) || 0)
      }
    : null;

  const mind = migrateMindState(stored?.mind, stored?.version);
  const normalizedMoments = normalizeMomentsState(stored, stored?.version, Date.now());
  const episodes = (Array.isArray(stored?.episodes) ? stored.episodes : [])
    .map((episode) => normalizeEpisode(episode))
    .filter((episode) => episode.title && episode.summary)
    .slice(0, MAX_EPISODES);
  const topicThreads = (Array.isArray(stored?.topicThreads) ? stored.topicThreads : [])
    .map((topic) => normalizeTopic(topic))
    .filter((topic) => topic.title)
    .slice(0, MAX_TOPIC_THREADS);
  const timeline = (Array.isArray(stored?.timeline) ? stored.timeline : [])
    .map((entry) => normalizeTimelineEntry(entry))
    .filter((entry) => entry.title)
    .slice(0, MAX_TIMELINE_ENTRIES);
  const people = (Array.isArray(stored?.people) ? stored.people : [])
    .map((person) => normalizePerson(person))
    .filter((person) => person.name && person.relation)
    .slice(0, MAX_PEOPLE);
  const memoryDigests = (Array.isArray(stored?.memoryDigests) ? stored.memoryDigests : [])
    .map((digest) => normalizeDigest(digest))
    .filter((digest) => digest.title && digest.content)
    .slice(0, MAX_MEMORY_DIGESTS);
  const continuity = deriveContinuityState({
    projects: stored?.projects,
    habits: stored?.habits,
    facts: activeFacts,
    continuityMeta: stored?.continuityMeta
  });
  const assistant = normalizeAssistantState(stored?.assistant, { lifeItems });

  const normalizedState = {
    ...(stored && typeof stored === 'object' ? stored : {}),
    version: MEMORY_SCHEMA_VERSION,
    livingSpace: normalizeSpace(stored?.livingSpace),
    facts: activeFacts,
    memoryCorrections,
    sessions,
    activeSessionId,
    legacyAgentArchive,
    mind,
    behaviorPatterns: normalizeBehaviorPatterns(stored?.behaviorPatterns),
    world: normalizeWorldState(stored?.world, Date.now()),
    episodes,
    topicThreads,
    sharedLifeMeta: {
      lastRebuiltAt: stored?.sharedLifeMeta?.lastRebuiltAt || '',
      lastRebuildMessageCount: Math.max(0, Number(stored?.sharedLifeMeta?.lastRebuildMessageCount) || 0)
    },
    timeline,
    people,
    memoryDigests,
    projects: continuity.projects.slice(0, MAX_PROJECTS),
    habits: continuity.habits.slice(0, MAX_HABITS),
    assistant,
    continuityMeta: {
      lastMigratedAt: stored?.continuityMeta?.lastMigratedAt || '',
      dismissedProjectOrigins: (Array.isArray(stored?.continuityMeta?.dismissedProjectOrigins)
        ? stored.continuityMeta.dismissedProjectOrigins : []).map(String).slice(-1000),
      dismissedHabitOrigins: (Array.isArray(stored?.continuityMeta?.dismissedHabitOrigins)
        ? stored.continuityMeta.dismissedHabitOrigins : []).map(String).slice(-1000)
    },
    hubMeta: {
      lastRebuiltAt: stored?.hubMeta?.lastRebuiltAt || '',
      lastRebuildMessageCount: Math.max(0, Number(stored?.hubMeta?.lastRebuildMessageCount) || 0),
      lastHealthCheckAt: stored?.hubMeta?.lastHealthCheckAt || ''
    },
    lifeItems,
    moments: normalizedMoments.moments,
    momentsMeta: normalizedMoments.momentsMeta,
    memoryMeta: {
      lastRebuiltAt: stored?.memoryMeta?.lastRebuiltAt || '',
      lastRebuildMessageCount: Math.max(0, Number(stored?.memoryMeta?.lastRebuildMessageCount) || 0)
    },
    reality: { weather },
    relationship: normalizeRelationshipState(stored?.relationship, MAX_CONTACT_COUNT)
  };
  normalizedState.timeline = rebuildTimeline(normalizedState, { max: MAX_TIMELINE_ENTRIES });
  normalizedState.memoryDigests = buildDigests(normalizedState.timeline, normalizedState.memoryDigests)
    .slice(0, MAX_MEMORY_DIGESTS);
  delete normalizedState.agentSessions;
  delete normalizedState.activeAgentSessionId;
  return normalizedState;
}

module.exports = { normalizeMemoryState };
