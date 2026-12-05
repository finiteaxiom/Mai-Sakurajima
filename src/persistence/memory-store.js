const { readJsonFile, preserveFileAtomically, ensureFileBackup, writeJsonAtomic: persistJsonAtomic } = require('./json-persistence');
const path = require('path');
const { normalizeMemoryState } = require('./memory-schema');
const { normalizeMomentReplyText, normalizeMomentText } = require('../life/moments');
const { MEMORY_SCHEMA_VERSION } = require('./memory-limits');
const { rebuildLifeHubFromHistory, rebuildContinuityState, synchronizeLifeHubState } = require('../life/life-hub-rebuild');
const { normalizeAssistantState } = require('../life/life-assistant');
const fs = require('fs');

function createMemoryStore({
  data, memoryPath, safeFileTimestamp, rebuildMemoriesFromHistory,
  rebuildSharedLifeFromHistory, assertProductDataWritable
}) {
  let lastSavedMemoryState = structuredClone(data.memory);

  function loadMemory() {
    const source = memoryPath();
    let loaded;
    try {
      loaded = readJsonFile(source);
      if (loaded.exists && (!loaded.value || typeof loaded.value !== 'object' || Array.isArray(loaded.value))) {
        throw Object.assign(new Error('Memory JSON root must be an object.'), { code: 'JSON_SHAPE_ERROR' });
      }
    } catch (error) {
      if (!['JSON_PARSE_ERROR', 'JSON_SHAPE_ERROR'].includes(error?.code)) throw error;
      const recoveryPath = path.join(path.dirname(source), `mai-pet-memory.unreadable-${safeFileTimestamp()}.backup.json`);
      preserveFileAtomically(source, recoveryPath);
      console.error(`Unreadable memory database was preserved at ${recoveryPath}:`, error);
      data.memory = normalizeMemoryState({});
      lastSavedMemoryState = structuredClone(data.memory);
      saveMemory();
      return;
    }

    if (!loaded.exists) {
      data.memory = normalizeMemoryState({});
      lastSavedMemoryState = structuredClone(data.memory);
      return;
    }

    const stored = loaded.value;
    const needsMomentReplyRepair = (Array.isArray(stored?.moments) ? stored.moments : [])
      .some((moment) => (Array.isArray(moment?.comments) ? moment.comments : [])
        .some((comment) => (
          comment?.role === 'assistant'
          && normalizeMomentReplyText(comment.content, 600) !== normalizeMomentText(comment.content, 600)
        )));
    const normalized = normalizeMemoryState(stored);
    const needsSchemaUpgrade = Number(stored?.version || 0) < MEMORY_SCHEMA_VERSION;
    if (needsSchemaUpgrade) backupMemoryBeforeUpgrade(Number(stored?.version || 0));
    data.memory = normalized;
    lastSavedMemoryState = structuredClone(normalized);
    if (needsSchemaUpgrade && Number(stored?.version || 0) < 11) {
      if (Number(stored?.version || 0) < 7) rebuildMemoriesFromHistory({ save: false });
      if (Number(stored?.version || 0) < 8) rebuildSharedLifeFromHistory({ save: false });
      rebuildLifeHubFromHistory(data.memory);
      rebuildContinuityState(data.memory);
      data.memory.assistant = normalizeAssistantState(data.memory.assistant, { lifeItems: data.memory.lifeItems });
    }
    if (needsSchemaUpgrade || needsMomentReplyRepair) saveMemory();
  }

  function backupMemoryBeforeUpgrade(version) {
    const source = memoryPath();
    try { fs.statSync(source); } catch (error) {
      if (error?.code === 'ENOENT') return null;
      throw error;
    }
    const backup = path.join(
      path.dirname(source),
      `mai-pet-memory.before-v${MEMORY_SCHEMA_VERSION}-from-v${Math.max(0, version)}.backup.json`
    );
    return ensureFileBackup(source, backup);
  }

  function saveMemory() {
    const rollbackState = structuredClone(lastSavedMemoryState || data.memory);
    try {
      assertProductDataWritable();
      synchronizeLifeHubState(data.memory);
      persistJsonAtomic(memoryPath(), data.memory);
      lastSavedMemoryState = structuredClone(data.memory);
    } catch (error) {
      data.memory = rollbackState;
      throw error;
    }
  }

  function markMemorySaved() {
    lastSavedMemoryState = structuredClone(data.memory);
  }

  return {
    loadMemory, saveMemory, markMemorySaved
  };
}

module.exports = { createMemoryStore };
