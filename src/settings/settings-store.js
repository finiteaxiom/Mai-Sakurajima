const { readJsonFile, preserveFileAtomically, writeJsonAtomic: persistJsonAtomic, ensureFileBackup } = require('../persistence/json-persistence');
const { PROVIDER_IDS } = require('../model/model-provider-registry');
const { PROACTIVE_POLICIES } = require('../life/intelligence');
const { GIRLFRIEND_INTENSITIES } = require('./contact-policies');
const { migratePlaintextApiKey } = require('../persistence/api-key-storage');
const { safeStorage, app } = require('electron');
const path = require('path');

function createSettingsStore({
  data, settingsPath, safeFileTimestamp, normalizeAppearanceSettings,
  assertProductDataWritable, invalidateWeatherSettings, workStore
}) {
  let legacyAgentWorkspacePath = '';

  let lastSavedSettings = structuredClone(data.settings);

  function loadSettings() {
    let loaded;
    try {
      loaded = readJsonFile(settingsPath());
      if (loaded.exists && (!loaded.value || typeof loaded.value !== 'object' || Array.isArray(loaded.value))) {
        throw Object.assign(new Error('Settings JSON root must be an object.'), { code: 'JSON_SHAPE_ERROR' });
      }
    } catch (error) {
      if (!['JSON_PARSE_ERROR', 'JSON_SHAPE_ERROR'].includes(error?.code)) throw error;
      const recoveryPath = `${settingsPath()}.unreadable-${safeFileTimestamp()}.backup.json`;
      preserveFileAtomically(settingsPath(), recoveryPath);
      console.error(`Unreadable Mai settings were preserved at ${recoveryPath}:`, error);
      lastSavedSettings = structuredClone(data.settings);
      saveSettings();
      return;
    }
    if (!loaded.exists) {
      lastSavedSettings = structuredClone(data.settings);
      return;
    }

    const stored = loaded.value;
    const storedDeepSeek = stored.deepseek || {};
    legacyAgentWorkspacePath = typeof stored?.agent?.workspacePath === 'string' ? stored.agent.workspacePath.trim().slice(0, 2000) : '';
    data.settings = {
      ...data.settings,
      ...stored,
      deepseek: {
        ...data.settings.deepseek,
        ...(stored.deepseek || {})
      },
      reminder: {
        ...data.settings.reminder,
        ...(stored.reminder || {})
      },
      assistant: {
        ...data.settings.assistant,
        ...(stored.assistant || {})
      },
      model: {
        ...data.settings.model,
        ...(stored.model || {}),
        provider: PROVIDER_IDS.EMBEDDED
      },
      appearance: {
        ...data.settings.appearance,
        ...(stored.appearance || {}),
        avatars: {
          ...data.settings.appearance.avatars,
          ...(stored.appearance?.avatars || {})
        }
      }
    };
    data.settings.appearance = normalizeAppearanceSettings(data.settings.appearance);
    const legacyProactive = PROACTIVE_POLICIES[storedDeepSeek.proactiveFrequency]
      || PROACTIVE_POLICIES.balanced;
    const legacyGirlfriend = GIRLFRIEND_INTENSITIES[storedDeepSeek.girlfriendIntensity]
      || GIRLFRIEND_INTENSITIES.caring;
    if (!Number.isFinite(Number(storedDeepSeek.proactiveIntervalMinutes))) {
      data.settings.deepseek.proactiveIntervalMinutes = legacyProactive.intervalMinutes;
    }
    if (!Number.isFinite(Number(storedDeepSeek.proactiveDailyLimit))) {
      data.settings.deepseek.proactiveDailyLimit = legacyProactive.dailyLimit;
    }
    if (!Number.isFinite(Number(storedDeepSeek.girlfriendIntervalMinutes))) {
      data.settings.deepseek.girlfriendIntervalMinutes = legacyGirlfriend.firstDelayMinutes;
    }
    if (!Number.isFinite(Number(storedDeepSeek.girlfriendMaxFollowUps))) {
      data.settings.deepseek.girlfriendMaxFollowUps = legacyGirlfriend.maxFollowUps;
    }
    const hadRetiredSetting = (
      Object.prototype.hasOwnProperty.call(stored, 'outfit')
      || Object.prototype.hasOwnProperty.call(stored, 'outfitCatalogVersion')
      || Object.prototype.hasOwnProperty.call(stored, 'affection')
    );
    delete data.settings.outfit;
    delete data.settings.outfitCatalogVersion;
    delete data.settings.affection;
    lastSavedSettings = structuredClone(data.settings);

    let saveNormalizedSettings = hadRetiredSetting;
    const keyMigration = migratePlaintextApiKey(data.settings, safeStorage);
    if (keyMigration.changed) saveNormalizedSettings = true;
    if (saveNormalizedSettings) saveSettings();
  }

  function saveSettings() {
    const rollbackState = structuredClone(lastSavedSettings || data.settings);
    try {
      assertProductDataWritable();
      persistJsonAtomic(settingsPath(), data.settings);
      if (weatherSettingsKey(lastSavedSettings) !== weatherSettingsKey(data.settings)) {
        invalidateWeatherSettings();
      }
      lastSavedSettings = structuredClone(data.settings);
    } catch (error) {
      data.settings = rollbackState;
      throw error;
    }
  }

  function weatherSettingsKey(value) {
    const deepseek = value?.deepseek || {};
    return JSON.stringify([
      deepseek.weatherEnabled === true,
      String(deepseek.weatherCity || '').trim()
    ]);
  }

  function migrateLegacyAgentWorkspace() {
    workStore.load();
    const legacyPath = String(legacyAgentWorkspacePath || '').trim();
    if (!legacyPath) return;
    const existing = workStore.snapshot().projects;
    if (!existing.some((project) => project.workspacePath === legacyPath)) {
      try {
        const backup = path.join(app.getPath('userData'), 'mai-pet-deepseek-settings.before-work-projects.backup.json');
        ensureFileBackup(settingsPath(), backup);
        workStore.createProject({ name: existing.length ? '迁移的 Work 项目' : '默认项目', workspacePath: legacyPath });
      } catch (error) {
        console.error('Could not migrate the legacy Work workspace:', error);
        throw error;
      }
    }
    legacyAgentWorkspacePath = '';
    if (data.settings.agent) delete data.settings.agent.workspacePath;
    saveSettings();
  }

  function markSettingsSaved() {
    lastSavedSettings = structuredClone(data.settings);
  }

  return {
    loadSettings, saveSettings, migrateLegacyAgentWorkspace, markSettingsSaved
  };
}

module.exports = { createSettingsStore };
