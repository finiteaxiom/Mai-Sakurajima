const { buildDigests, rebuildPeopleFromSessions, rebuildTimeline } = require('./life-hub');
const { normalizeAssistantState } = require('./life-assistant');
const { deriveContinuityState } = require('./continuity-engine');
const {
  MAX_PROJECTS, MAX_HABITS, MAX_TIMELINE_ENTRIES, MAX_MEMORY_DIGESTS, MAX_PEOPLE, MEMORY_SCHEMA_VERSION
} = require('../persistence/memory-limits');

function rebuildContinuityState(memoryState) {
  const continuity = deriveContinuityState(memoryState);
  memoryState.projects = continuity.projects.slice(0, MAX_PROJECTS);
  memoryState.habits = continuity.habits.slice(0, MAX_HABITS);
  memoryState.continuityMeta = {
    ...(memoryState.continuityMeta || {}),
    lastMigratedAt: memoryState.continuityMeta?.lastMigratedAt || new Date().toISOString()
  };
  return continuity;
}

function synchronizeLifeHubState(memoryState) {
  rebuildContinuityState(memoryState);
  memoryState.assistant = normalizeAssistantState(memoryState.assistant, { lifeItems: memoryState.lifeItems });
  memoryState.timeline = rebuildTimeline(memoryState, { max: MAX_TIMELINE_ENTRIES });
  memoryState.memoryDigests = buildDigests(memoryState.timeline, memoryState.memoryDigests)
    .slice(0, MAX_MEMORY_DIGESTS);
  memoryState.version = MEMORY_SCHEMA_VERSION;
}

function rebuildLifeHubFromHistory(memoryState) {
  const rebuiltPeople = rebuildPeopleFromSessions(memoryState.people, memoryState.sessions, { max: MAX_PEOPLE });
  memoryState.people = rebuiltPeople.people;
  memoryState.timeline = rebuildTimeline(memoryState, { max: MAX_TIMELINE_ENTRIES });
  memoryState.memoryDigests = buildDigests(memoryState.timeline, memoryState.memoryDigests)
    .slice(0, MAX_MEMORY_DIGESTS);
  memoryState.hubMeta = {
    ...(memoryState.hubMeta || {}),
    lastRebuiltAt: new Date().toISOString(),
    lastRebuildMessageCount: rebuiltPeople.stats.messages
  };
  return {
    ...rebuiltPeople.stats,
    timeline: memoryState.timeline.length,
    digests: memoryState.memoryDigests.length
  };
}

module.exports = { rebuildContinuityState, synchronizeLifeHubState, rebuildLifeHubFromHistory };
