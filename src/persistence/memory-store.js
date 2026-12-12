const { readJsonFile, preserveFileAtomically, ensureFileBackup, writeFileAtomic } = require('./json-persistence');
const path = require('path');
const { normalizeMemoryState } = require('./memory-schema');
const { normalizeMomentReplyText, normalizeMomentText } = require('../life/moments');
const { MEMORY_SCHEMA_VERSION } = require('./memory-limits');
const { rebuildLifeHubFromHistory, rebuildContinuityState, synchronizeLifeHubState } = require('../life/life-hub-rebuild');
const { normalizeAssistantState } = require('../life/life-assistant');
const fs = require('fs');
const { checkpoint, createSessionJournal } = require('./session-journal');

function createMemoryStore({
  data, memoryPath, safeFileTimestamp, rebuildMemoriesFromHistory,
  rebuildSharedLifeFromHistory, assertProductDataWritable
}) {
  // 保留上次提交的不可变文本。仅在回滚时重新解析，避免正常保存的两次深拷贝。
  let rollbackJson = JSON.stringify(data.memory);
  let committedJson;
  let journal;
  let useJournal = false;

  function checkpointMemory() {
    assertProductDataWritable();
    journal?.close();
    checkpoint(memoryPath());
    if (journal) {
      rollbackJson = JSON.stringify(journal.rollback() || JSON.parse(rollbackJson));
      journal = null;
      committedJson = undefined;
    }
  }

  function loadMemory() {
    checkpointMemory();
    useJournal = false;
    committedJson = undefined;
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
      rollbackJson = JSON.stringify(data.memory);
      saveMemory();
      return;
    }

    if (!loaded.exists) {
      data.memory = normalizeMemoryState({});
      rollbackJson = JSON.stringify(data.memory);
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
    rollbackJson = JSON.stringify(normalized);
    if (needsSchemaUpgrade && Number(stored?.version || 0) < 11) {
      if (Number(stored?.version || 0) < 7) rebuildMemoriesFromHistory({ save: false });
      if (Number(stored?.version || 0) < 8) rebuildSharedLifeFromHistory({ save: false });
      rebuildLifeHubFromHistory(data.memory);
      rebuildContinuityState(data.memory);
      data.memory.assistant = normalizeAssistantState(data.memory.assistant, { lifeItems: data.memory.lifeItems });
    }
    if (needsSchemaUpgrade || needsMomentReplyRepair) saveMemory();
    useJournal = fs.statSync(source).size >= 2 * 1024 * 1024;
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
    try {
      assertProductDataWritable();
      synchronizeLifeHubState(data.memory);
      if (useJournal) {
        journal ??= createSessionJournal(memoryPath());
        journal.save(data.memory);
        return;
      }
      const next = JSON.stringify(data.memory, null, 2);
      if (next === committedJson && fs.existsSync(memoryPath())) return;
      writeFileAtomic(memoryPath(), Buffer.from(next, 'utf8'));
      committedJson = rollbackJson = next;
    } catch (error) {
      data.memory = journal?.rollback() || JSON.parse(rollbackJson);
      throw error;
    }
  }

  function markMemorySaved() {
    useJournal = false;
    committedJson = undefined;
    rollbackJson = JSON.stringify(data.memory);
  }

  return {
    loadMemory, saveMemory, markMemorySaved, checkpointMemory
  };
}

module.exports = { createMemoryStore };
