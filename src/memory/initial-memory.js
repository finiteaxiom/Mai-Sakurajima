const { MEMORY_SCHEMA_VERSION } = require('../persistence/memory-limits');
const { defaultMindState } = require('../life/intelligence');
const { defaultWorldState } = require('../life/world-engine');
const { defaultAssistantState } = require('../life/life-assistant');

function createInitialMemory() {
  return {
    version: MEMORY_SCHEMA_VERSION,
    facts: [],
    memoryCorrections: [],
    sessions: [],
    activeSessionId: '',
    legacyAgentArchive: [],
    mind: defaultMindState(),
    behaviorPatterns: [],
    world: defaultWorldState(),
    episodes: [],
    topicThreads: [],
    sharedLifeMeta: {
      lastRebuiltAt: '',
      lastRebuildMessageCount: 0
    },
    timeline: [],
    people: [],
    memoryDigests: [],
    projects: [],
    habits: [],
    assistant: defaultAssistantState(),
    continuityMeta: {
      lastMigratedAt: ''
    },
    hubMeta: {
      lastRebuiltAt: '',
      lastRebuildMessageCount: 0,
      lastHealthCheckAt: ''
    },
    lifeItems: [],
    moments: [],
    momentsMeta: {
      lastPostAt: 0,
      nextPostAt: 0
    },
    memoryMeta: {
      lastRebuiltAt: '',
      lastRebuildMessageCount: 0
    },
    reality: {
      weather: null
    },
    relationship: {
      waitingSince: 0,
      waitingSessionId: '',
      lastUserMessageAt: 0,
      lastCompanionMessageAt: 0,
      followUpCount: 0
    }
  };
}

module.exports = { createInitialMemory };
