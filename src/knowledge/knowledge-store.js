const { readJsonFile, preserveFileAtomically, writeJsonAtomic: persistJsonAtomic } = require('../persistence/json-persistence');
const { defaultKnowledgeState, normalizeKnowledgeState } = require('./knowledge-engine');

function createKnowledgeStore({
  knowledgeService, knowledgePath, safeFileTimestamp, assertProductDataWritable
}) {
  let lastSavedKnowledgeState = structuredClone(knowledgeService.state);

  function loadKnowledge() {
    const source = knowledgePath();
    let loaded;
    try {
      loaded = readJsonFile(source);
      if (loaded.exists && (!loaded.value || typeof loaded.value !== 'object' || Array.isArray(loaded.value))) {
        throw Object.assign(new Error('Knowledge JSON root must be an object.'), { code: 'JSON_SHAPE_ERROR' });
      }
    } catch (error) {
      if (!['JSON_PARSE_ERROR', 'JSON_SHAPE_ERROR'].includes(error?.code)) throw error;
      const recoveryPath = `${source}.unreadable-${safeFileTimestamp()}.backup.json`;
      preserveFileAtomically(source, recoveryPath);
      console.error(`Unreadable Mai knowledge index was preserved at ${recoveryPath}:`, error);
      knowledgeService.state = defaultKnowledgeState();
      lastSavedKnowledgeState = structuredClone(knowledgeService.state);
      saveKnowledge();
      return;
    }
    knowledgeService.state = loaded.exists ? normalizeKnowledgeState(loaded.value) : defaultKnowledgeState();
    lastSavedKnowledgeState = structuredClone(knowledgeService.state);
  }

  function saveKnowledge() {
    const rollbackState = structuredClone(lastSavedKnowledgeState || knowledgeService.state);
    try {
      assertProductDataWritable();
      const normalized = normalizeKnowledgeState(knowledgeService.state);
      persistJsonAtomic(knowledgePath(), normalized);
      knowledgeService.state = normalized;
      lastSavedKnowledgeState = structuredClone(normalized);
    } catch (error) {
      knowledgeService.state = rollbackState;
      throw error;
    }
  }

  function markKnowledgeSaved() {
    lastSavedKnowledgeState = structuredClone(knowledgeService.state);
  }

  return {
    loadKnowledge, saveKnowledge, markKnowledgeSaved
  };
}

module.exports = { createKnowledgeStore };
