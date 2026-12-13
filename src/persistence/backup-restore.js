const fs = require('node:fs');
const { readJsonFile } = require('./json-persistence');
const { prepareBackupRestore } = require('./backup-engine');
const { restoreFileEntries } = require('./restore-files');
const { commitFileSetAtomically } = require('./file-set-transaction');
const { normalizeMemoryState } = require('./memory-schema');
const { normalizeWorkState } = require('../archive/work-store');
const { normalizeKnowledgeState } = require('../knowledge/knowledge-engine');
const { PROVIDER_IDS } = require('../model/model-provider-registry');
const { CUSTOM_WALLPAPER_ID, DEFAULT_WALLPAPER_ID } = require('../pet/wallpaper-catalog');
const { AVATAR_TARGETS, CUSTOM_AVATAR_ID } = require('../pet/avatar-catalog');
const { rebuildLifeHubFromHistory, synchronizeLifeHubState } = require('../life/life-hub-rebuild');

function prepareRestoredState(backup, current, normalizeAppearanceSettings) {
  const plan = prepareBackupRestore(backup, current);
  const restoredMemory = normalizeMemoryState(plan.memory);
  const restoredKnowledge = normalizeKnowledgeState(plan.knowledge);
  const restoredWork = normalizeWorkState(plan.work);
  const requestedAppearance = plan.settings.appearance || {};
  const missingResources = [];
  const hasWallpaper = Boolean(plan.resources?.customWallpaper);
  if (requestedAppearance.wallpaper === CUSTOM_WALLPAPER_ID && !hasWallpaper) missingResources.push('自定义壁纸');
  const normalizedAvatarSelections = { ...(requestedAppearance.avatars || {}) };
  for (const target of AVATAR_TARGETS) {
    const hasAvatar = Boolean(plan.resources?.customAvatars?.[target]);
    if (normalizedAvatarSelections[target] === CUSTOM_AVATAR_ID && !hasAvatar) {
      missingResources.push(target === 'mai' ? '麻衣头像' : '用户头像');
      normalizedAvatarSelections[target] = '';
    }
  }
  const appearanceForNormalization = {
    ...requestedAppearance,
    wallpaper: requestedAppearance.wallpaper === CUSTOM_WALLPAPER_ID && !hasWallpaper
      ? DEFAULT_WALLPAPER_ID
      : requestedAppearance.wallpaper,
    avatars: normalizedAvatarSelections
  };
  const restoredSettings = {
    ...plan.settings,
    model: { ...plan.settings.model, provider: PROVIDER_IDS.EMBEDDED },
    appearance: normalizeAppearanceSettings(appearanceForNormalization)
  };
  if (requestedAppearance.wallpaper === CUSTOM_WALLPAPER_ID && hasWallpaper) {
    restoredSettings.appearance.wallpaper = CUSTOM_WALLPAPER_ID;
  }
  for (const target of AVATAR_TARGETS) {
    if (normalizedAvatarSelections[target] === CUSTOM_AVATAR_ID && plan.resources?.customAvatars?.[target]) {
      restoredSettings.appearance.avatars[target] = CUSTOM_AVATAR_ID;
    }
  }
  rebuildLifeHubFromHistory(restoredMemory);
  synchronizeLifeHubState(restoredMemory);
  return { memory: restoredMemory, settings: restoredSettings, knowledge: restoredKnowledge,
    work: restoredWork, resources: plan.resources || {}, missingResources };
}

function findUnavailableSources(documents) {
  return (Array.isArray(documents) ? documents : [])
    .filter((document) => document.sourcePath)
    .flatMap((document) => {
      try {
        const stat = fs.statSync(document.sourcePath);
        return stat.isFile() ? [] : [{ title: document.title, sourcePath: document.sourcePath, status: 'not-a-file' }];
      } catch (error) {
        return [{ title: document.title, sourcePath: document.sourcePath, status: error?.code === 'EACCES' ? 'access-denied' : 'unavailable' }];
      }
    });
}

// 所有候选数据准备好后再备份并提交。只有磁盘提交成功才发布新状态。
function restoreBackupFile(filePath, {
  userDataDirectory, paths, residence, snapshotUserDataForBackup, normalizeAppearanceSettings,
  beforeCommit, setProtectionState, freezeAfterRollbackFailure, adoptState, refreshViews
}) {
  const loaded = readJsonFile(filePath);
  if (!loaded.exists) throw new Error('所选备份文件不存在。');
  const state = prepareRestoredState(loaded.value, snapshotUserDataForBackup(), normalizeAppearanceSettings);
  const entries = restoreFileEntries(paths, state.memory, state.settings, state.knowledge, state.work, state.resources);
  const extra=loaded.value.payload.residence;
  if(extra&&residence)entries.push(...residence.prepare(extra));
  beforeCommit();
  setProtectionState('restore-in-progress');
  let transaction;
  try {
    transaction = commitFileSetAtomically(userDataDirectory, entries, {
      allowedTargets: [paths.memory, paths.settings, paths.knowledge, paths.work, paths.wallpaper, ...Object.values(paths.avatars), ...Object.values(residence?.paths||{})]
    });
  } catch (error) {
    if (error?.code === 'RESTORE_ROLLBACK_FAILED') return freezeAfterRollbackFailure(error);
    setProtectionState('ready');
    throw error;
  }
  setProtectionState('ready');
  residence?.adopt(extra);
  adoptState(state);
  const unavailableKnowledgeSources = findUnavailableSources(state.knowledge.documents);
  return {
    canceled: false,
    ...refreshViews(),
    missingResources: state.missingResources,
    unavailableKnowledgeSources,
    cleanupWarnings: transaction.cleanupWarnings.map((error) => String(error?.message || error))
  };
}

module.exports = { restoreBackupFile };
