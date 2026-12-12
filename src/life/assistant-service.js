const { advanceWorldState } = require('./world-engine');
const { reflectOnFocus, ensureMaiPlan, publicAssistantState: buildPublicAssistantState, applyActivitySample, ensureBriefing, answerAssistantPromise } = require('./life-assistant');
const { readForegroundApplication } = require('./activity-tracker');
const { publicContinuityState: buildPublicContinuityState } = require('./continuity-engine');

function createAssistantService({
  data, publicMindState, publicLifeItems, getChatWindow, saveSettings,
  scheduleKnowledgeRefresh, scheduleProactiveGreeting, isQuitting, productDataWritesAllowed,
  saveMemory
}) {
  const ACTIVITY_SAMPLE_INTERVAL_MS = 15000;

  let activityTrackingTimer = null;

  let lastActivityPersistAt = 0;

  function publicAssistantState() {
    data.memory.world = advanceWorldState(data.memory.world, Date.now());
    const withPlan = ensureMaiPlan(data.memory.assistant, publicMindState(), data.memory.world, Date.now());
    data.memory.assistant = withPlan.state;
    return buildPublicAssistantState(data.memory.assistant, {
      lifeItems: publicLifeItems(),
      mind: publicMindState(),
      world: data.memory.world,
      settings: {
        ...data.settings.assistant,
        activityTrackingEnabled: data.settings.assistant.activityTrackingEnabled === true
      }
    });
  }

  function saveFocusReflection(id, text) {
    data.memory.assistant = reflectOnFocus(data.memory.assistant, id, text);
    saveMemory();
    return broadcastAssistantState();
  }

  function broadcastAssistantState() {
    const state = publicAssistantState();
    const window = getChatWindow();
    if (window && !window.isDestroyed()) window.webContents.send('assistant:state-updated', state);
    return state;
  }

  function validClock(value, fallback) {
    return /^([01]\d|2[0-3]):[0-5]\d$/.test(String(value || '')) ? String(value) : fallback;
  }

  function updateAssistantSettings(input = {}) {
    data.settings.assistant = {
      ...data.settings.assistant,
      morningEnabled: input.morningEnabled !== false,
      morningTime: validClock(input.morningTime, data.settings.assistant.morningTime || '08:00'),
      eveningEnabled: input.eveningEnabled !== false,
      eveningTime: validClock(input.eveningTime, data.settings.assistant.eveningTime || '21:30'),
      activityTrackingEnabled: input.activityTrackingEnabled === true,
      excludedApps: (Array.isArray(input.excludedApps) ? input.excludedApps : data.settings.assistant.excludedApps || [])
        .map((item) => String(item || '').trim().toLocaleLowerCase('zh-CN').slice(0, 100))
        .filter(Boolean).slice(0, 100),
      knowledgeAutoRefresh: input.knowledgeAutoRefresh !== false
    };
    saveSettings();
    scheduleActivityTracking();
    scheduleKnowledgeRefresh();
    scheduleProactiveGreeting(true);
    return broadcastAssistantState();
  }

  async function sampleForegroundApplication() {
    if (data.settings.assistant.activityTrackingEnabled !== true || isQuitting() || !productDataWritesAllowed()) return null;
    const sample = await readForegroundApplication();
    if (!sample?.processName) return null;
    const normalizedName = sample.processName.toLocaleLowerCase('zh-CN').replace(/\.exe$/, '');
    const excluded = new Set((data.settings.assistant.excludedApps || []).map((item) => String(item).toLocaleLowerCase('zh-CN').replace(/\.exe$/, '')));
    if (excluded.has(normalizedName) || ['mai sakurajima', 'mai-sakurajima'].includes(normalizedName)) return null;
    const now = Date.now();
    const previousApp = data.memory.assistant?.appUsage?.current?.app || '';
    data.memory.assistant = applyActivitySample(data.memory.assistant, sample, now);
    if (previousApp !== data.memory.assistant.appUsage.current?.app || now - lastActivityPersistAt >= 60 * 1000) {
      saveMemory();
      lastActivityPersistAt = now;
    }
    broadcastAssistantState();
    return sample;
  }

  function scheduleActivityTracking() {
    clearInterval(activityTrackingTimer);
    activityTrackingTimer = null;
    if (data.settings.assistant.activityTrackingEnabled !== true || isQuitting() || !productDataWritesAllowed()) return;
    sampleForegroundApplication().catch((error) => console.error('Could not sample foreground application:', error));
    activityTrackingTimer = setInterval(() => {
      sampleForegroundApplication().catch((error) => console.error('Could not sample foreground application:', error));
    }, ACTIVITY_SAMPLE_INTERVAL_MS);
  }

  function createAssistantBriefing(type = 'morning', options = {}) {
    const now = Number(options.now) || Date.now();
    const result = ensureBriefing(data.memory.assistant, {
      lifeItems: publicLifeItems(),
      projects: buildPublicContinuityState(data.memory, now).projects,
      habits: buildPublicContinuityState(data.memory, now).habits,
      weather: data.memory.reality?.weather
    }, type === 'review' ? 'review' : 'morning', now);
    data.memory.assistant = result.state;
    saveMemory();
    broadcastAssistantState();
    return result.brief;
  }

  function answerPromise(promiseId, response) {
    const result = answerAssistantPromise(data.memory.assistant, promiseId, response, Date.now());
    if (!result.promise) throw new Error('找不到这条承诺。');
    data.memory.assistant = result.state;
    const { promise } = result;
    if (promise.sourceItemId) {
      const item = data.memory.lifeItems.find((entry) => entry.id === promise.sourceItemId);
      if (item && promise.lastResponse === 'done') {
        item.completed = true;
        item.updatedAt = promise.updatedAt;
      }
    }
    saveMemory();
    return broadcastAssistantState();
  }

  function stopActivityTracking() {
    clearInterval(activityTrackingTimer);
    activityTrackingTimer = null;
  }

  function hasActivityTimer() {
    return activityTrackingTimer !== null;
  }

  return {
    saveFocusReflection, publicAssistantState, broadcastAssistantState, updateAssistantSettings,
    scheduleActivityTracking, createAssistantBriefing, answerPromise, stopActivityTracking,
    hasActivityTimer
  };
}

module.exports = { createAssistantService };
