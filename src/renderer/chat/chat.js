// 聊天窗口入口，绑定 DOM 与会话事件。
const api = window.maiPet;
const messagesElement = document.getElementById('messages');
const composer = document.getElementById('composer');
const messageInput = document.getElementById('message-input');
const sendButton = document.getElementById('send-button');
const notice = document.getElementById('notice');
const settingsButton = document.getElementById('settings-button');
const memoryButton = document.getElementById('memory-button');
const assistantButton = document.getElementById('assistant-button');
const lifeButton = document.getElementById('life-button');
const sharedLifeButton = document.getElementById('shared-life-button');
const momentsButton = document.getElementById('moments-button');
const historyButton = document.getElementById('history-button');
const newChatButton = document.getElementById('new-chat-button');
const knowledgeButton = document.getElementById('knowledge-button');
const workspaceSidebarToggle = document.getElementById('workspace-sidebar-toggle');
const workspaceSearchButton = document.getElementById('workspace-search-button');
const companionInspectorToggle = document.getElementById('companion-inspector-toggle');
const companionInspectorScrim = document.getElementById('companion-inspector-scrim');
const chatApp = document.querySelector('.chat-app');
const wallpaperLayer = document.getElementById('wallpaper-layer');
const wallpaperGrid = document.getElementById('wallpaper-grid');
const wallpaperSelectionLabel = document.getElementById('wallpaper-selection-label');
const chooseCustomWallpaperButton = document.getElementById('choose-custom-wallpaper');
const clearCustomWallpaperButton = document.getElementById('clear-custom-wallpaper');
let wallpaperLoadGeneration = 0;
let companionInspectorOpen = false;
const maiAvatarButton = document.getElementById('mai-avatar-button');
const userAvatarButton = document.getElementById('user-avatar-button');
const userAvatar = document.getElementById('user-avatar');
const avatarPickerOverlay = document.getElementById('avatar-picker-overlay');
const avatarPickerTitle = document.getElementById('avatar-picker-title');
const avatarPickerDescription = document.getElementById('avatar-picker-description');
const avatarGrid = document.getElementById('avatar-grid');
const chooseCustomAvatarButton = document.getElementById('choose-custom-avatar');
const clearCustomAvatarButton = document.getElementById('clear-custom-avatar');
const closeAvatarPickerButton = document.getElementById('close-avatar-picker');
const activeSessionTitle = document.getElementById('active-session-title');
const conversationModelBadge = document.getElementById('conversation-model-badge');
const conversationMemoryBadge = document.getElementById('conversation-memory-badge');
const attachmentChip = document.getElementById('chat-attachment');
const attachFileButton = document.getElementById('attach-file');
const companionContext = document.getElementById('companion-context');
const companionPlanList = document.getElementById('companion-plan-list');
const companionPlanEmpty = document.getElementById('companion-plan-empty');
const recentList = document.getElementById('recent-list');
const recentEmpty = document.getElementById('recent-empty');
const contextMessageCount = document.getElementById('context-message-count');
const contextMemoryCount = document.getElementById('context-memory-count');
const contextPlanCount = document.getElementById('context-plan-count');
const contextCapabilityGrid = document.getElementById('context-capability-grid');
const contextPlanList = document.getElementById('context-plan-list');
const contextPlanEmpty = document.getElementById('context-plan-empty');
const contextTodayList = document.getElementById('context-today-list');
const contextTodayEmpty = document.getElementById('context-today-empty');
const contextOpenPlans = document.getElementById('context-open-plans');
const contextOpenSchedule = document.getElementById('context-open-schedule');
const openCompanionCenterButton = document.getElementById('open-companion-center-button');
const historySidebar = document.getElementById('history-sidebar');
const historyScrim = document.getElementById('history-scrim');
const closeHistoryButton = document.getElementById('close-history');
const sidebarNewChatButton = document.getElementById('sidebar-new-chat');
const clearHistoryButton = document.getElementById('clear-history');
const historyList = document.getElementById('history-list');
const historyEmpty = document.getElementById('history-empty');
const historyTitle = document.getElementById('history-title');
const historyDescription = document.getElementById('history-description');
const settingsOverlay = document.getElementById('settings-overlay');
const memoryOverlay = document.getElementById('memory-overlay');
const lifeOverlay = document.getElementById('life-overlay');
const sharedLifeOverlay = document.getElementById('shared-life-overlay');
const momentsOverlay = document.getElementById('moments-overlay');
const closeSettingsButton = document.getElementById('close-settings');
const closeMemoryButton = document.getElementById('close-memory');
const doneMemoryButton = document.getElementById('done-memory');
const closeSharedLifeButton = document.getElementById('close-shared-life');
const closeLifeButton = document.getElementById('close-life');
const doneLifeButton = document.getElementById('done-life');
const closeMomentsButton = document.getElementById('close-moments');
const memoryEnabledInput = document.getElementById('memory-enabled');
const proactiveEnabledInput = document.getElementById('proactive-enabled');
const proactiveIntervalMinutesInput = document.getElementById('proactive-interval-minutes');
const proactiveDailyLimitInput = document.getElementById('proactive-daily-limit');
const girlfriendEnabledInput = document.getElementById('girlfriend-enabled');
const momentsEnabledInput = document.getElementById('moments-enabled');
const girlfriendIntervalMinutesInput = document.getElementById('girlfriend-interval-minutes');
const girlfriendMaxFollowUpsInput = document.getElementById('girlfriend-max-follow-ups');
const weatherEnabledInput = document.getElementById('weather-enabled');
const weatherCityInput = document.getElementById('weather-city');
const appearanceThemeInput = document.getElementById('appearance-theme');
const appearanceGlassInput = document.getElementById('appearance-glass');
const appearanceDensityInput = document.getElementById('appearance-density');
const appearanceTransparencyInput = document.getElementById('appearance-transparency');
const appearanceTransparencyValue = document.getElementById('appearance-transparency-value');
const appearanceScaleInput = document.getElementById('appearance-scale');
const appearanceScaleValue = document.getElementById('appearance-scale-value');
const appearanceMotionInput = document.getElementById('appearance-motion');
const appearancePreview = document.getElementById('appearance-preview');
const settingsStatus = document.getElementById('settings-status');
const saveSettingsButton = document.getElementById('save-settings');
const previewGreetingButton = document.getElementById('preview-greeting');
const previewGirlfriendButton = document.getElementById('preview-girlfriend');
const clearMemoryButton = document.getElementById('clear-memory');
const rebuildMemoryButton = document.getElementById('rebuild-memory');
const addMemoryButton = document.getElementById('add-memory');
const memoryTextInput = document.getElementById('memory-text');
const memoryCategorySelect = document.getElementById('memory-category');
const memoryImportanceSelect = document.getElementById('memory-importance');
const memoryList = document.getElementById('memory-list');
const memoryEmpty = document.getElementById('memory-empty');
const memorySummary = document.getElementById('memory-summary');
const sharedLifeSummary = document.getElementById('shared-life-summary');
const worldLocation = document.getElementById('world-location');
const worldActivity = document.getElementById('world-activity');
const worldDetail = document.getElementById('world-detail');
const worldNext = document.getElementById('world-next');
const timelineTab = document.getElementById('timeline-tab');
const searchTab = document.getElementById('search-tab');
const projectsTab = document.getElementById('projects-tab');
const habitsTab = document.getElementById('habits-tab');
const reviewTab = document.getElementById('review-tab');
const peopleTab = document.getElementById('people-tab');
const digestsTab = document.getElementById('digests-tab');
const episodesTab = document.getElementById('episodes-tab');
const topicsTab = document.getElementById('topics-tab');
const maintenanceTab = document.getElementById('maintenance-tab');
const timelinePanel = document.getElementById('timeline-panel');
const searchPanel = document.getElementById('search-panel');
const projectsPanel = document.getElementById('projects-panel');
const habitsPanel = document.getElementById('habits-panel');
const reviewPanel = document.getElementById('review-panel');
const peoplePanel = document.getElementById('people-panel');
const digestsPanel = document.getElementById('digests-panel');
const episodesPanel = document.getElementById('episodes-panel');
const topicsPanel = document.getElementById('topics-panel');
const maintenancePanel = document.getElementById('maintenance-panel');
const timelineList = document.getElementById('timeline-list');
const continuitySearchInput = document.getElementById('continuity-search-input');
const continuitySearchType = document.getElementById('continuity-search-type');
const runContinuitySearchButton = document.getElementById('run-continuity-search');
const continuitySearchSummary = document.getElementById('continuity-search-summary');
const continuitySearchList = document.getElementById('continuity-search-list');
const continuitySearchEmpty = document.getElementById('continuity-search-empty');
const projectTitleInput = document.getElementById('project-title');
const projectOutcomeInput = document.getElementById('project-outcome');
const projectTargetInput = document.getElementById('project-target');
const projectPrioritySelect = document.getElementById('project-priority');
const addProjectButton = document.getElementById('add-project');
const projectsSummary = document.getElementById('projects-summary');
const projectsList = document.getElementById('projects-list');
const projectsEmpty = document.getElementById('projects-empty');
const habitTitleInput = document.getElementById('habit-title');
const habitFrequencySelect = document.getElementById('habit-frequency');
const habitTargetInput = document.getElementById('habit-target');
const habitReminderTimeInput = document.getElementById('habit-reminder-time');
const addHabitButton = document.getElementById('add-habit');
const habitsSummary = document.getElementById('habits-summary');
const habitsList = document.getElementById('habits-list');
const habitsEmpty = document.getElementById('habits-empty');
const reviewSummary = document.getElementById('review-summary');
const reviewList = document.getElementById('review-list');
const reviewEmpty = document.getElementById('review-empty');
const peopleList = document.getElementById('people-list');
const digestsList = document.getElementById('digests-list');
const episodesList = document.getElementById('episodes-list');
const topicsList = document.getElementById('topics-list');
const timelineEmpty = document.getElementById('timeline-empty');
const peopleEmpty = document.getElementById('people-empty');
const digestsEmpty = document.getElementById('digests-empty');
const episodesEmpty = document.getElementById('episodes-empty');
const topicsEmpty = document.getElementById('topics-empty');
const rebuildSharedLifeButton = document.getElementById('rebuild-shared-life');
const personNameInput = document.getElementById('person-name');
const personRelationInput = document.getElementById('person-relation');
const personNotesInput = document.getElementById('person-notes');
const addPersonButton = document.getElementById('add-person');
const healthTitle = document.getElementById('health-title');
const healthSummary = document.getElementById('health-summary');
const healthDetails = document.getElementById('health-details');
const checkDatabaseButton = document.getElementById('check-database');
const createBackupButton = document.getElementById('create-backup');
const restoreBackupButton = document.getElementById('restore-backup');
const exportDataButton = document.getElementById('export-data');
const repairDatabaseButton = document.getElementById('repair-database');
const connectionDot = document.getElementById('connection-dot');
const connectionLabel = document.getElementById('connection-label');
const moodLabel = document.getElementById('mood-label');
const relationshipStage = document.getElementById('relationship-stage');
const mindMood = document.getElementById('mind-mood');
const intimacyBar = document.getElementById('intimacy-bar');
const trustBar = document.getElementById('trust-bar');
const energyBar = document.getElementById('energy-bar');
const intimacyValue = document.getElementById('intimacy-value');
const trustValue = document.getElementById('trust-value');
const energyValue = document.getElementById('energy-value');
const activeTopic = document.getElementById('active-topic');
const pendingQuestion = document.getElementById('pending-question');
const weatherSummary = document.getElementById('weather-summary');
const weatherDetail = document.getElementById('weather-detail');
const refreshWeatherButton = document.getElementById('refresh-weather');
const lifeTitleInput = document.getElementById('life-title-input');
const lifeKindSelect = document.getElementById('life-kind');
const lifeDueAtInput = document.getElementById('life-due-at');
const lifeRecurringSelect = document.getElementById('life-recurring');
const addLifeItemButton = document.getElementById('add-life-item');
const lifeList = document.getElementById('life-list');
const lifeEmpty = document.getElementById('life-empty');
const resetMindButton = document.getElementById('reset-mind');
const momentsList = document.getElementById('moments-list');
const momentsEmpty = document.getElementById('moments-empty');
const momentsAutoStatus = document.getElementById('moments-auto-status');
const momentsStatus = document.getElementById('moments-status');
const generateMomentButton = document.getElementById('generate-moment');
const portrait = document.getElementById('portrait');
const inputDialogOverlay = document.getElementById('input-dialog-overlay');
const inputDialogTitle = document.getElementById('input-dialog-title');
const inputDialogDescription = document.getElementById('input-dialog-description');
const inputDialogForm = document.getElementById('input-dialog-form');
const inputDialogFields = document.getElementById('input-dialog-fields');
const inputDialogError = document.getElementById('input-dialog-error');
const inputDialogClose = document.getElementById('input-dialog-close');
const inputDialogCancel = document.getElementById('input-dialog-cancel');
const inputDialogSubmit = document.getElementById('input-dialog-submit');
const conversationContextMenu = document.getElementById('conversation-context-menu');
const conversationContextRename = document.getElementById('conversation-context-rename');
const conversationContextDelete = document.getElementById('conversation-context-delete');
const conversationContextDeleteLabel = document.getElementById('conversation-context-delete-label');

const MOOD_LABELS = {
  neutral: '安静陪伴',
  happy: '心情很好',
  curious: '对你很好奇',
  shy: '有点害羞',
  concerned: '认真关心你',
  angry: '有一点生气',
  sleepy: '开始犯困',
  focused: '专注模式'
};

const LIFE_KIND_LABELS = {
  todo: '待办',
  appointment: '约定',
  anniversary: '纪念日'
};

const PORTRAIT_ACTIONS = new Set(['idle', 'wave', 'jump', 'love', 'angry', 'sleep', 'lazy', 'study', 'work', 'snack']);

const MAX_RENDER_CONTEXT_MESSAGES = 1600;

let chatConfig = {
  configured: false,
  model: 'Qwen3.5-4B',
  memoryEnabled: true,
  proactiveGreetingEnabled: true,
  proactiveIntervalMinutes: 45,
  proactiveDailyLimit: 5,
  girlfriendModeEnabled: false,
  girlfriendIntervalMinutes: 20,
  girlfriendMaxFollowUps: 4,
  momentsEnabled: true,
  weatherEnabled: false,
  weatherCity: ''
};
let conversation = [];
let memories = [];
let memoryDiagnostics = null;
let sharedLifeState = { world: null, episodes: [], topics: [], meta: {} };
let lifeHubState = { world: null, timeline: [], people: [], digests: [], health: null, meta: {} };
let continuityState = { projects: [], habits: [], reviews: [], summary: {}, meta: {} };
let lifeState = {
  mind: null,
  items: [],
  weather: null,
  weatherEnabled: false,
  weatherCity: ''
};
let momentsState = {
  moments: [],
  meta: {},
  automaticEnabled: true
};
const momentRepliesInFlight = new Set();
let runtimeSessions = [];
let pendingAttachment = null;
let attachmentSelection = 0;
let choosingAttachment = false;
let activeAvatarTarget = null;
let portraitReactionTimer = null;
let inputDialogState = null;
let conversationContextSessionId = '';

function activeChatSessionId() {
  return chatTurnCoordinator.getState().sessionId;
}

function updateChatTurnControls(state) {
  if (!state || state.disposed) return;
  attachFileButton.disabled = state.busy || choosingAttachment;
  sendButton.disabled = state.cancellationPending;
  sendButton.textContent = state.cancellationPending ? '取消中…' : state.activeTurnToken ? '停止' : '发送';
  sendButton.setAttribute('aria-label', state.cancellationPending
    ? '正在取消当前回复'
    : state.activeTurnToken ? '停止当前回复' : '发送');
}

// 当前聊天轮次的投影：DOM 回调在这里注入，协调器可以独立验证迟到请求和清理。
const chatTurnCoordinator = window.MaiChatTurnCoordinator.createChatTurnCoordinator({
  api,
  onStateChange: updateChatTurnControls,
  onApplyChatState: projectChatState,
  onApplySessionMetadata: (state) => {
    runtimeSessions = Array.isArray(state?.sessions) ? state.sessions : runtimeSessions;
    renderHistory();
    renderCompanionWorkspace();
  }
});

function setCapabilityChips(labels) {
  contextCapabilityGrid.replaceChildren();
  for (const label of labels) {
    const chip = document.createElement('span');
    chip.textContent = label;
    contextCapabilityGrid.appendChild(chip);
  }
}

function errorText(error) {
  return (error?.message || String(error) || '发生了未知错误。')
    .replace(/^Error invoking remote method '[^']+': Error:\s*/, '');
}

function closeInputDialog(result = null) {
  const state = inputDialogState;
  inputDialogState = null;
  inputDialogOverlay.classList.add('input-dialog-overlay--hidden');
  inputDialogFields.innerHTML = '';
  inputDialogError.textContent = '';
  if (state?.resolve) {
    state.resolve(result);
  }
}

function openInputDialog({ title = '编辑', description = '', submitLabel = '保存', fields = [] } = {}) {
  if (inputDialogState) {
    closeInputDialog(null);
  }
  inputDialogTitle.textContent = title;
  inputDialogDescription.textContent = description;
  inputDialogDescription.hidden = !description;
  inputDialogSubmit.textContent = submitLabel;
  inputDialogFields.innerHTML = '';
  inputDialogError.textContent = '';

  const normalizedFields = fields.map((field, index) => ({
    name: String(field.name || `field-${index}`),
    label: String(field.label || '内容'),
    value: field.value ?? '',
    type: String(field.type || 'text'),
    placeholder: String(field.placeholder || ''),
    required: field.required !== false,
    maxLength: Number(field.maxLength) || 0,
    min: field.min,
    max: field.max,
    step: field.step,
    rows: Number(field.rows) || 4,
    options: Array.isArray(field.options) ? field.options : []
  }));

  for (const field of normalizedFields) {
    const label = document.createElement('label');
    label.className = 'input-dialog-field';
    const caption = document.createElement('span');
    caption.textContent = field.label;
    let control;
    if (field.type === 'textarea') {
      control = document.createElement('textarea');
      control.rows = field.rows;
    } else if (field.type === 'select') {
      control = document.createElement('select');
      for (const optionValue of field.options) {
        const option = document.createElement('option');
        option.value = String(optionValue.value ?? optionValue);
        option.textContent = String(optionValue.label ?? optionValue.value ?? optionValue);
        control.appendChild(option);
      }
    } else {
      control = document.createElement('input');
      control.type = field.type;
    }
    control.dataset.dialogField = field.name;
    control.value = String(field.value);
    control.placeholder = field.placeholder;
    control.required = field.required;
    if (field.maxLength > 0) control.maxLength = field.maxLength;
    if (field.min !== undefined) control.min = String(field.min);
    if (field.max !== undefined) control.max = String(field.max);
    if (field.step !== undefined) control.step = String(field.step);
    label.append(caption, control);
    inputDialogFields.appendChild(label);
  }

  inputDialogOverlay.classList.remove('input-dialog-overlay--hidden');
  requestAnimationFrame(() => inputDialogFields.querySelector('input, textarea, select')?.focus());
  return new Promise((resolve) => {
    inputDialogState = { resolve, fields: normalizedFields };
  });
}

function submitInputDialog() {
  if (!inputDialogState) return;
  const values = {};
  for (const field of inputDialogState.fields) {
    const control = inputDialogFields.querySelector(`[data-dialog-field="${CSS.escape(field.name)}"]`);
    const value = String(control?.value ?? '').trim();
    if (field.required && !value) {
      inputDialogError.textContent = `请填写“${field.label}”。`;
      control?.focus();
      return;
    }
    if (control && !control.checkValidity()) {
      inputDialogError.textContent = control.validationMessage || `请检查“${field.label}”。`;
      control.focus();
      return;
    }
    values[field.name] = value;
  }
  closeInputDialog(values);
}

function setConnection(config) {
  chatConfig = config;
  window.maiAppearance?.apply(config.appearance);
  applyWallpaper(config.wallpaper);
  renderWallpaperOptions();
  applyAvatarSelections();
  connectionDot.classList.toggle('connection-dot--online', config.configured);
  connectionLabel.textContent = config.configured ? '本地模型已就绪' : '缺少内置模型，请重新安装离线版 Mai。';
  renderCompanionWorkspace();
}

function availableWallpapers() {
  return Array.isArray(chatConfig.wallpapers)
    ? chatConfig.wallpapers.filter((wallpaper) => wallpaper && wallpaper.id && wallpaper.available !== false)
    : [];
}

function selectedWallpaper(wallpaperId = chatConfig.wallpaper) {
  const catalog = availableWallpapers();
  return catalog.find((wallpaper) => wallpaper.id === wallpaperId)
    || catalog.find((wallpaper) => wallpaper.id === chatConfig.wallpaperDefault)
    || catalog[0]
    || null;
}

function applyWallpaper(wallpaperId) {
  const generation = ++wallpaperLoadGeneration;
  const wallpaper = selectedWallpaper(wallpaperId);
  if (!wallpaperLayer) return;
  if (!wallpaper) {
    wallpaperLayer.style.backgroundImage = 'none';
    document.body.dataset.wallpaper = '';
    return;
  }
  const probe = new Image();
  probe.onload = () => {
    if (generation !== wallpaperLoadGeneration) return;
    wallpaperLayer.style.backgroundImage = `url("${wallpaper.path}")`;
    document.body.dataset.wallpaper = wallpaper.id;
  };
  probe.onerror = () => {
    if (generation !== wallpaperLoadGeneration) return;
    const fallback = selectedWallpaper(chatConfig.wallpaperDefault);
    if (fallback && fallback.id !== wallpaper.id) {
      applyWallpaper(fallback.id);
      return;
    }
    wallpaperLayer.style.backgroundImage = 'none';
    document.body.dataset.wallpaper = '';
  };
  probe.src = wallpaper.path;
}

function renderWallpaperOptions() {
  if (!wallpaperGrid) return;
  wallpaperGrid.innerHTML = '';
  const catalog = Array.isArray(chatConfig.wallpapers) ? chatConfig.wallpapers : [];
  const selected = selectedWallpaper();
  wallpaperSelectionLabel.textContent = selected?.name || '默认背景';
  clearCustomWallpaperButton.disabled = catalog.length === 0;
  for (const wallpaper of catalog) {
    const button = document.createElement('button');
    button.className = 'wallpaper-option';
    button.type = 'button';
    button.dataset.wallpaperId = wallpaper.id;
    button.setAttribute('role', 'radio');
    button.setAttribute('aria-checked', String(wallpaper.id === selected?.id));
    button.setAttribute('aria-label', `${wallpaper.name}${wallpaper.available === false ? '（资源不可用）' : ''}`);
    button.disabled = wallpaper.available === false;
    const image = document.createElement('img');
    image.src = wallpaper.thumbnail;
    image.alt = '';
    image.loading = 'eager';
    image.decoding = 'async';
    const label = document.createElement('span');
    label.textContent = wallpaper.name;
    button.append(image, label);
    button.addEventListener('click', () => selectWallpaper(wallpaper.id));
    wallpaperGrid.appendChild(button);
  }
}

async function selectWallpaper(wallpaperId) {
  const previous = chatConfig.wallpaper;
  chatConfig = { ...chatConfig, wallpaper: wallpaperId };
  applyWallpaper(wallpaperId);
  renderWallpaperOptions();
  try {
    const config = await api.setWallpaper(wallpaperId);
    setConnection(config);
    setSettingsStatus(`壁纸已切换为“${selectedWallpaper()?.name || '默认壁纸'}”。`);
  } catch (error) {
    chatConfig = { ...chatConfig, wallpaper: previous };
    applyWallpaper(previous);
    renderWallpaperOptions();
    setSettingsStatus(errorText(error), true);
  }
}

async function chooseCustomWallpaper() {
  chooseCustomWallpaperButton.disabled = true;
  try {
    const config = await api.chooseCustomWallpaper();
    setConnection(config);
    setSettingsStatus(config.wallpaperSelectionChanged ? '本地壁纸已应用。' : '未选择新壁纸。');
  } catch (error) {
    setSettingsStatus(errorText(error), true);
  } finally {
    chooseCustomWallpaperButton.disabled = false;
  }
}

async function clearCustomWallpaper() {
  clearCustomWallpaperButton.disabled = true;
  try {
    setConnection(await api.clearCustomWallpaper());
    setSettingsStatus('已恢复默认背景，并删除应用保存的壁纸副本。');
  } catch (error) {
    setSettingsStatus(errorText(error), true);
  } finally {
    clearCustomWallpaperButton.disabled = false;
  }
}

function avatarPath(target) {
  return chatConfig.avatarPaths?.[target] || chatConfig.avatarDefaults?.[target]
    || (target === 'user' ? '../../assets/mai-icon.png' : '../../assets/mai-profile.png');
}

function applyAvatarSelections() {
  const maiAvatarPath = avatarPath('mai');
  portrait.src = maiAvatarPath;
  document.getElementById('settings-mai-avatar').src = maiAvatarPath;
  document.querySelectorAll('.message-avatar, .companion-presence-card img').forEach((image) => { image.src = maiAvatarPath; });
  userAvatar.src = avatarPath('user');
  maiAvatarButton.dataset.avatarId = chatConfig.avatarSelections?.mai || '';
  userAvatarButton.dataset.avatarId = chatConfig.avatarSelections?.user || '';
}

function openAvatarPicker(target) {
  if (!['mai', 'user'].includes(target)) return;
  settingsOverlay.classList.add('overlay--hidden');
  closeHistory();
  activeAvatarTarget = target;
  document.getElementById('avatar-error').hidden = true;
  avatarPickerTitle.textContent = target === 'mai' ? '更换麻衣头像' : '更换用户头像';
  avatarPickerDescription.textContent = '自选的 JPG 或 PNG 头像只保存在这台电脑上。';
  clearCustomAvatarButton.disabled = !chatConfig.avatarSelections?.[target];
  avatarPickerOverlay.classList.remove('overlay--hidden');
  setTimeout(() => chooseCustomAvatarButton.focus(), 30);
}

function closeAvatarPicker() {
  avatarPickerOverlay.classList.add('overlay--hidden');
  activeAvatarTarget = null;
  if (!chatApp.classList.contains('reading-page')) messageInput.focus();
}

async function chooseCustomAvatar() {
  if (!activeAvatarTarget) return;
  const target = activeAvatarTarget;
  chooseCustomAvatarButton.disabled = true;
  try {
    const config = await api.chooseCustomAvatar(target);
    setConnection(config);
    if (config.avatarSelectionChanged) closeAvatarPicker();
  } catch (error) {
    const hint = document.getElementById('avatar-error');
    hint.textContent = errorText(error);
    hint.hidden = false;
  } finally {
    chooseCustomAvatarButton.disabled = false;
  }
}

async function clearCustomAvatar() {
  if (!activeAvatarTarget) return;
  const target = activeAvatarTarget;
  if (!window.confirm('恢复默认头像并删除这台电脑上保存的头像副本？原文件会保留。')) return;
  clearCustomAvatarButton.disabled = true;
  try {
    setConnection(await api.clearCustomAvatar(target));
    closeAvatarPicker();
  } catch (error) {
    const hint = document.getElementById('avatar-error');
    hint.textContent = errorText(error);
    hint.hidden = false;
  } finally {
    clearCustomAvatarButton.disabled = false;
  }
}

function setMood(payload = {}) {
  const emotion = MOOD_LABELS[payload.emotion] ? payload.emotion : 'neutral';
  moodLabel.textContent = MOOD_LABELS[emotion];
  setPortraitAction(payload.action);
}

function setPortraitAction(action) {
  const normalizedAction = PORTRAIT_ACTIONS.has(action) ? action : 'wave';
  portrait.dataset.action = normalizedAction;
  portrait.classList.remove('portrait--reacting');
  void portrait.offsetWidth;
  portrait.classList.add('portrait--reacting');
  clearTimeout(portraitReactionTimer);
  portraitReactionTimer = setTimeout(() => portrait.classList.remove('portrait--reacting'), 700);
}

let settingsStatusTimer;
function setSettingsStatus(message, isError = false) {
  clearTimeout(settingsStatusTimer);
  if (message && !isError && !message.endsWith('…')) settingsStatusTimer = setTimeout(() => {
    if (settingsStatus.textContent === message) settingsStatus.textContent = '';
  }, 2000);
  settingsStatus.textContent = message;
  settingsStatus.classList.toggle('settings-status--error', isError);
}

let noticeTimer;
function showNotice(message, isError = false, durationMs = 2000) {
  clearTimeout(noticeTimer);
  notice.textContent = message;
  notice.classList.toggle('notice--error', isError);
  notice.classList.remove('notice--hidden');
  if (durationMs > 0 && !isError) noticeTimer = setTimeout(hideNotice, durationMs);
}

function hideNotice() {
  clearTimeout(noticeTimer);
  notice.classList.add('notice--hidden');
}

function populateSettings() {
  window.maiSettingsView?.clean();
  memoryEnabledInput.checked = chatConfig.memoryEnabled !== false;
  proactiveEnabledInput.checked = chatConfig.proactiveGreetingEnabled !== false;
  proactiveIntervalMinutesInput.value = String(chatConfig.proactiveIntervalMinutes || 45);
  proactiveDailyLimitInput.value = String(chatConfig.proactiveDailyLimit || 5);
  proactiveIntervalMinutesInput.disabled = !proactiveEnabledInput.checked;
  proactiveDailyLimitInput.disabled = !proactiveEnabledInput.checked;
  girlfriendEnabledInput.checked = chatConfig.girlfriendModeEnabled === true;
  girlfriendIntervalMinutesInput.value = String(chatConfig.girlfriendIntervalMinutes || 20);
  girlfriendMaxFollowUpsInput.value = String(chatConfig.girlfriendMaxFollowUps || 4);
  girlfriendIntervalMinutesInput.disabled = !girlfriendEnabledInput.checked;
  girlfriendMaxFollowUpsInput.disabled = !girlfriendEnabledInput.checked;
  previewGirlfriendButton.disabled = !girlfriendEnabledInput.checked;
  momentsEnabledInput.checked = chatConfig.momentsEnabled !== false;
  window.maiComfort?.cadence();
  weatherEnabledInput.checked = chatConfig.weatherEnabled === true;
  weatherCityInput.value = chatConfig.weatherCity || '';
  weatherCityInput.disabled = !weatherEnabledInput.checked;
  const appearance = window.maiAppearance?.normalize(chatConfig.appearance) || chatConfig.appearance || {};
  appearanceThemeInput.value = appearance.theme || 'auto';
  appearanceGlassInput.value = appearance.glassIntensity || 'balanced';
  appearanceDensityInput.value = appearance.chatDensity || 'comfortable';
  appearanceTransparencyInput.value = String(appearance.transparency || 72);
  appearanceScaleInput.value = String(appearance.uiScale || 100);
  appearanceMotionInput.value = appearance.motion || 'full';
  updateAppearancePreview();

}

function appearancePayload() {
  return {
    theme: appearanceThemeInput.value,
    glassIntensity: appearanceGlassInput.value,
    chatDensity: appearanceDensityInput.value,
    transparency: Number(appearanceTransparencyInput.value),
    uiScale: Number(appearanceScaleInput.value),
    motion: appearanceMotionInput.value
  };
}

function updateAppearancePreview() {
  const appearance = appearancePayload();
  appearanceTransparencyValue.value = `${appearance.transparency}%`;
  appearanceTransparencyValue.textContent = `${appearance.transparency}%`;
  appearanceScaleValue.value = `${appearance.uiScale}%`;
  appearanceScaleValue.textContent = `${appearance.uiScale}%`;
  appearancePreview.dataset.density = appearance.chatDensity;
  appearancePreview.dataset.motion = appearance.motion;
  appearancePreview.style.setProperty('--appearance-preview-scale', String(appearance.uiScale / 100));
  window.maiAppearance?.apply(appearance);
}

function openSettings(section, anchor) {
  // Keep the originating page, draft and scroll offset behind the settings modal.
  setCompanionInspectorOpen(false);
  closeHistory();
  if (!window.maiSettingsView?.isBusy()) {
    if (!window.maiSettingsView?.isDirty()) populateSettings();
    else updateAppearancePreview();
    setSettingsStatus('');
  }
  const ready = window.maiSettingsView?.open(typeof section === 'string' ? section : !chatConfig.configured ? 'diagnostics' : undefined);
  settingsOverlay.classList.remove('overlay--hidden');

  requestAnimationFrame(async () => {
    if (settingsOverlay.classList.contains('overlay--hidden')) return;
    const target = typeof anchor === 'string' && document.getElementById(anchor);
    if (target) {
      const prior = document.activeElement;
      await ready;
      if (document.activeElement !== prior || !target.getClientRects().length || target.matches(':disabled')) return;
      target.scrollIntoView({block:'center'});
      target.focus({preventScroll:true});
    } else window.maiSettingsView?.focus();
  });
}

function closeSettings() {
  settingsOverlay.classList.add('overlay--hidden');
  window.maiAppearance?.apply(chatConfig.appearance);
  window.maiPages.syncAppearance();
  if (!chatApp.classList.contains('reading-page')) messageInput.focus();
}

async function openMemory() {
  if (document.getElementById('companion-page').open) window.maiPages.close();
  settingsOverlay.classList.add('overlay--hidden');
  lifeOverlay.classList.add('overlay--hidden');
  sharedLifeOverlay.classList.add('overlay--hidden');
  momentsOverlay.classList.add('overlay--hidden');
  closeHistory();
  memoryOverlay.classList.remove('overlay--hidden');
  await refreshMemories();
}

function closeMemory() {
  memoryOverlay.classList.add('overlay--hidden');
  window.maiPages.restoreFocus(memoryButton);
}

let sharedLifeOpener;
async function openSharedLife(section = 'projects', create = false) {
  setCompanionInspectorOpen(false);
  if (document.getElementById('companion-page').open) window.maiPages.close();
  settingsOverlay.classList.add('overlay--hidden');
  memoryOverlay.classList.add('overlay--hidden');
  lifeOverlay.classList.add('overlay--hidden');
  sharedLifeOverlay.classList.add('overlay--hidden');
  momentsOverlay.classList.add('overlay--hidden');
  closeHistory();
  selectSharedLifeTab(section);
  sharedLifeOpener = create ? sharedLifeButton : document.getElementById(sharedLifeOverlay.dataset.page + '-button');
  sharedLifeOverlay.classList.remove('overlay--hidden');
  if (create) requestAnimationFrame(() => {
    if (!sharedLifeOverlay.classList.contains('overlay--hidden') && !projectsTab.hidden) showSharedEditor('projects');
  });
  await refreshSharedLife();
}

function closeSharedLife() {
  sharedLifeOverlay.classList.add('overlay--hidden');
  window.maiPages.restoreFocus(sharedLifeOpener);
}

function localDateTimeInputValue(date) {
  const pad = (value) => String(value).padStart(2, '0');
  return [
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`,
    `${pad(date.getHours())}:${pad(date.getMinutes())}`
  ].join('T');
}

function prepareLifeForm() {
  if (!lifeDueAtInput.value) {
    const defaultDate = new Date(Date.now() + 60 * 60 * 1000);
    defaultDate.setSeconds(0, 0);
    lifeDueAtInput.value = localDateTimeInputValue(defaultDate);
  }
}

async function openLife() {
  setCompanionInspectorOpen(false);
  if (document.getElementById('companion-page').open) window.maiPages.close();
  settingsOverlay.classList.add('overlay--hidden');
  memoryOverlay.classList.add('overlay--hidden');
  sharedLifeOverlay.classList.add('overlay--hidden');
  momentsOverlay.classList.add('overlay--hidden');
  closeHistory();
  lifeOverlay.classList.remove('overlay--hidden');
  prepareLifeForm();
  agendaView.enter();
  await refreshLifeState();
}

function closeLife() {
  lifeOverlay.classList.add('overlay--hidden');
  window.maiPages.restoreFocus(lifeButton);
}

function renderOperationResultCards(results) {
  if (!Array.isArray(results) || results.length === 0) return null;
  const container = document.createElement('section');
  container.className = 'work-operation-results';
  container.setAttribute('aria-label', 'Workspace 操作结果');
  for (const result of results) {
    const card = document.createElement('article');
    card.className = `work-operation-result${result?.ok === true ? ' work-operation-result--success' : ' work-operation-result--failure'}`;
    const title = document.createElement('strong');
    title.textContent = result?.title || (result?.ok === true ? '操作完成' : '操作未完成');
    const path = document.createElement('p');
    const source = String(result?.sourcePath || '');
    const destination = String(result?.destinationPath || result?.path || '');
    path.textContent = source && destination ? `${source}  →  ${destination}` : (destination || source || '当前 Workspace');
    card.append(title, path);
    if (result?.ok !== true) {
      const detail = document.createElement('small');
      detail.textContent = result?.error?.userMessage || '无法完成这项 Workspace 操作。';
      card.append(detail);
    }
    container.appendChild(card);
  }
  return container;
}

function archiveGroup(label) {
  const details = document.createElement('details');
  const summary = document.createElement('summary');
  summary.textContent = label;
  details.append(summary);
  return details;
}

function archiveSessionEntry(session) {
  const details = archiveGroup(session.title);
  const transcript = document.createElement('div');
  details.append(transcript);
  let generation = 0;
  details.addEventListener('toggle', async () => {
    const request = ++generation;
    if (!details.open) { transcript.replaceChildren(); return; }
    transcript.textContent = '正在读取记录…';
    try {
      const record = await api.getWorkArchive(session.id);
      if (request !== generation || !details.open || !details.isConnected) return;
      transcript.textContent = record?.messages.length ? '' : '没有历史消息。';
      for (const message of record?.messages || []) {
        const article = document.createElement('article');
        const heading = document.createElement('strong');
        heading.textContent = (message.role === 'user' ? '你' : '麻衣') + ' · ' + new Date(message.createdAt).toLocaleString();
        const body = document.createElement('p');
        body.textContent = message.content;
        article.append(heading, body);
        if (message.toolSummary) {
          const summary = document.createElement('small');
          summary.textContent = message.toolSummary;
          article.append(summary);
        }
        const operations = renderOperationResultCards(message.operationResults);
        if (operations) article.append(operations);
        transcript.append(article);
      }
    } catch (error) { if (request === generation) transcript.textContent = errorText(error); }
  });
  return details;
}

const workArchive = document.getElementById('work-archive');
let archiveGeneration = 0;
workArchive.addEventListener('toggle', refreshWorkArchive);
async function refreshWorkArchive() {
  const request = ++archiveGeneration;
  const content = document.getElementById('work-archive-content');
  if (!workArchive.open) { content.replaceChildren(); return; }
  content.textContent = '正在读取项目…';
  try {
    const { projects, sessions } = await api.getWorkArchive();
    if (!workArchive.open || request !== archiveGeneration) return;
    content.textContent = projects.length ? '' : '没有历史 Work 记录。';
    for (const project of projects) {
      const group = archiveGroup(project.name);
      const records = sessions.filter(session => session.projectId === project.id);
      if (!records.length) group.append(document.createTextNode('项目中没有历史会话。'));
      for (const record of records) group.append(archiveSessionEntry(record));
      content.append(group);
    }
  } catch (error) { if (request === archiveGeneration) content.textContent = errorText(error); }
}

function configPayload() {
  return {
    memoryEnabled: memoryEnabledInput.checked,
    proactiveGreetingEnabled: proactiveEnabledInput.checked,
    proactiveIntervalMinutes: Number(proactiveIntervalMinutesInput.value),
    proactiveDailyLimit: Number(proactiveDailyLimitInput.value),
    girlfriendModeEnabled: girlfriendEnabledInput.checked,
    girlfriendIntervalMinutes: Number(girlfriendIntervalMinutesInput.value),
    girlfriendMaxFollowUps: Number(girlfriendMaxFollowUpsInput.value),
    momentsEnabled: momentsEnabledInput.checked,
    weatherEnabled: weatherEnabledInput.checked,
    weatherCity: weatherCityInput.value,
    appearance: appearancePayload()
  };
}

async function saveSettings() {
  return submitSettings();
}

function feedbackAction(container, label, action) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'notice-recover';
  button.textContent = label;
  button.addEventListener('click', action);
  container.appendChild(button);
}

function showChatFeedback(message, editable = true) {
  showNotice(message, true);
  if (editable) feedbackAction(notice, '编辑后重试', () => messageInput.focus());
  feedbackAction(notice, '查看诊断', () => openSettings('diagnostics'));
}

// 集中处理设置保存的忙碌态、错误与成功回调；表单草稿只有保存后才成为 Main 设置。
async function submitSettings(afterSave, successMessage = '设置已保存。') {
  if (window.maiSettingsView.isBusy() || !window.maiSettingsView.validate()) return;
  window.maiSettingsView.setBusy(true);
  setSettingsStatus('正在保存，请稍候…');
  let saved = false;
  let synced = false;
  try {
    const config = await api.saveChatConfig(configPayload());
    saved = true;
    setConnection(config);
    await window.maiSettingsView.saveAssistant();
    synced = true;
    populateSettings();
    // A save finishing after the dialog closes must not revive an appearance preview.
    if (settingsOverlay.classList.contains('overlay--hidden')) window.maiAppearance?.apply(chatConfig.appearance);
    window.maiPages.syncAppearance();
    if (afterSave) {
      setSettingsStatus('设置已保存，正在执行操作…');
      await afterSave();
    }
    setSettingsStatus(successMessage);
    hideNotice();
    if (messagesElement.querySelector('.runtime-welcome--chat')) showWelcomeMessage();
    if (!afterSave) refreshLifeState();
  } catch {
    setSettingsStatus(saved && !synced
      ? '常规设置已保存。简报与隐私偏好未能保存，输入已保留，请重试。' : saved
      ? '设置已保存，但后续操作未完成。请查看诊断或稍后重试。'
      : '设置未保存。输入仍保留在本窗口，请稍后重试或查看诊断。', true);
    feedbackAction(settingsStatus, '查看诊断', () => window.maiSettingsView.select('diagnostics', true));
  } finally {
    window.maiSettingsView.setBusy(false);
  }
}

async function previewGreeting() {
  return submitSettings(async () => { setMood(await api.sendProactiveGreeting()); }, '设置已保存，已主动发起一个新话题。');
}

async function previewGirlfriendMessage() {
  return submitSettings(async () => {
    const message = await api.sendGirlfriendMessage();
    if (message) setMood(message);
  }, '设置已保存，已完成女友消息请求。');
}


composer.addEventListener('submit', (event) => {
  event.preventDefault();
  if (chatTurnCoordinator.getState().activeTurnToken) cancelChatUiTurn();
  else sendMessage();
});
attachFileButton.addEventListener('click', () => selectChatAttachment());
function offerImage(event, transfer) {
  if (!transfer?.files.length) return;
  event.preventDefault();
  if (transfer.files.length !== 1) return showNotice('一次只能添加一张图片。');
  if (pendingAttachment) return showNotice('请先移除当前附件。');
  selectChatAttachment(transfer.files[0]);
}
messageInput.addEventListener('paste', event => offerImage(event, event.clipboardData));
const dropZone = document.getElementById('composer');
dropZone.addEventListener('dragover', event => {
  if (event.dataTransfer.types.includes('Files')) event.preventDefault();
});
dropZone.addEventListener('drop', event => offerImage(event, event.dataTransfer));
messageInput.addEventListener('input', resizeInput);
messageInput.addEventListener('keydown', (event) => {
  if (event.key !== 'Enter' || event.shiftKey || event.isComposing) return;
  event.preventDefault();
  if (!chatTurnCoordinator.getState().busy) sendMessage();
});
document.getElementById('close-companion-inspector').addEventListener('click', () => setCompanionInspectorOpen(false));
companionInspectorToggle.addEventListener('click', () => setCompanionInspectorOpen(!companionInspectorOpen));
companionInspectorScrim.addEventListener('click', () => setCompanionInspectorOpen(false));
chooseCustomWallpaperButton.addEventListener('click', chooseCustomWallpaper);
clearCustomWallpaperButton.addEventListener('click', clearCustomWallpaper);
settingsButton.addEventListener('click', openSettings);
maiAvatarButton.addEventListener('click', () => openAvatarPicker('mai'));
userAvatarButton.addEventListener('click', () => openAvatarPicker('user'));
memoryButton.addEventListener('click', openMemory);
assistantButton.addEventListener('click', () => window.maiPages.open('today'));
knowledgeButton.addEventListener('click', () => window.maiPages.open('knowledge'));
lifeButton.addEventListener('click', openLife);
sharedLifeButton.addEventListener('click', () => openSharedLife('projects', true));
document.getElementById('plans-button').onclick = () => openSharedLife();
document.getElementById('memories-button').onclick = () => openSharedLife('timeline');
document.getElementById('management-button').onclick = () => openSharedLife('review');
momentsButton.addEventListener('click', openMoments);
historyButton.addEventListener('click', openHistory);
workspaceSearchButton.addEventListener('click', openHistory);
workspaceSidebarToggle.addEventListener('click', () => {
  if (matchMedia('(max-width: 780px)').matches) {
    workspaceSidebarToggle.setAttribute('aria-expanded', String(chatApp.classList.toggle('small-sidebar-open')));
    return;
  }
  const collapsed = chatApp.classList.toggle('sidebar-collapsed');
  localStorage.setItem('mai-companion-sidebar-collapsed', collapsed ? '1' : '0');
});
document.querySelector('.chat-header').addEventListener('click', (event) => {
  if (event.target.closest('button') && chatApp.classList.contains('small-sidebar-open')) {
    chatApp.classList.remove('small-sidebar-open');
    workspaceSidebarToggle.setAttribute('aria-expanded', 'false');
  }
});
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && chatApp.classList.contains('small-sidebar-open') && !document.querySelector(':popover-open')) {
    event.preventDefault();
    chatApp.classList.remove('small-sidebar-open');
    workspaceSidebarToggle.setAttribute('aria-expanded', 'false');
    workspaceSidebarToggle.focus();
  }
});
contextOpenPlans.addEventListener('click', () => openSharedLife());
contextOpenSchedule.addEventListener('click', openLife);
openCompanionCenterButton.addEventListener('click', () => window.maiPages.open('today'));
newChatButton.addEventListener('click', beginNewChat);
closeHistoryButton.addEventListener('click', closeHistory);
historyScrim.addEventListener('click', closeHistory);
sidebarNewChatButton.addEventListener('click', beginNewChat);
clearHistoryButton.addEventListener('click', clearAllHistory);
closeSettingsButton.addEventListener('click', closeSettings);
closeAvatarPickerButton.addEventListener('click', closeAvatarPicker);
chooseCustomAvatarButton.addEventListener('click', chooseCustomAvatar);
clearCustomAvatarButton.addEventListener('click', clearCustomAvatar);
closeMemoryButton.addEventListener('click', closeMemory);
doneMemoryButton.addEventListener('click', closeMemory);
closeSharedLifeButton.addEventListener('click', closeSharedLife);
closeLifeButton.addEventListener('click', closeLife);
doneLifeButton.addEventListener('click', closeLife);
closeMomentsButton.addEventListener('click', closeMoments);
document.getElementById('moments-options').onclick = () => openSettings('companion');
for (const [overlay, close] of [[avatarPickerOverlay, closeAvatarPicker], [settingsOverlay, closeSettings], [memoryOverlay, closeMemory], [sharedLifeOverlay, closeSharedLife], [lifeOverlay, closeLife], [momentsOverlay, closeMoments]]) overlay.addEventListener('pointerdown', (event) => { if (event.target === overlay && !overlay.classList.contains('folio-host')) close(); });
inputDialogForm.addEventListener('submit', (event) => { event.preventDefault(); submitInputDialog(); });
inputDialogClose.addEventListener('click', () => closeInputDialog(null));
inputDialogCancel.addEventListener('click', () => closeInputDialog(null));
inputDialogOverlay.addEventListener('pointerdown', (event) => { if (event.target === inputDialogOverlay) closeInputDialog(null); });
conversationContextRename.addEventListener('click', async () => {
  const session = conversationContextSession();
  closeConversationContextMenu();
  await renameConversationSession(session);
});
conversationContextDelete.addEventListener('click', async () => {
  const session = conversationContextSession();
  closeConversationContextMenu();
  await deleteConversationSession(session);
});
document.addEventListener('pointerdown', (event) => {
  if (!conversationContextMenu.classList.contains('conversation-context-menu--hidden') && !conversationContextMenu.contains(event.target)) closeConversationContextMenu();
});
window.addEventListener('blur', closeConversationContextMenu);
window.addEventListener('resize', () => { closeConversationContextMenu(); syncCompanionInspectorDrawer(); });
document.addEventListener('keydown', (event) => {
  if (event.defaultPrevented || event.key !== 'Escape' || document.querySelector('dialog:modal, :popover-open, select:open')) return;
  if (!inputDialogOverlay.classList.contains('input-dialog-overlay--hidden')) closeInputDialog(null);
  else if (!conversationContextMenu.classList.contains('conversation-context-menu--hidden')) closeConversationContextMenu();
  else if (!avatarPickerOverlay.classList.contains('overlay--hidden')) closeAvatarPicker();
  else if (!settingsOverlay.classList.contains('overlay--hidden')) closeSettings();
  else if (!memoryOverlay.classList.contains('overlay--hidden')) closeMemory();
  else if (!sharedLifeOverlay.classList.contains('overlay--hidden')) closeSharedLife();
  else if (!lifeOverlay.classList.contains('overlay--hidden')) window.maiPages.goBack();
  else if (!momentsOverlay.classList.contains('overlay--hidden')) closeMoments();
  else if (companionInspectorOpen) setCompanionInspectorOpen(false);
  else if (!historySidebar.classList.contains('history-sidebar--closed')) closeHistory();
});
saveSettingsButton.addEventListener('click', saveSettings);
previewGreetingButton.addEventListener('click', previewGreeting);
previewGirlfriendButton.addEventListener('click', previewGirlfriendMessage);
clearMemoryButton.addEventListener('click', clearAllMemory);
rebuildMemoryButton.addEventListener('click', rebuildMemoriesFromHistory);
rebuildSharedLifeButton.addEventListener('click', rebuildSharedLifeFromHistory);
timelineTab.parentElement.addEventListener('keydown', event => {
  const tabs = [...timelineTab.parentElement.querySelectorAll('[role="tab"]:not([hidden])')];
  const current = tabs.indexOf(event.target);
  const step = {ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1}[event.key];
  if (current < 0 || (!step && !['Home','End'].includes(event.key))) return;
  event.preventDefault();
  const next = event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1 : (current + step + tabs.length) % tabs.length;
  selectSharedLifeTab(tabs[next].id.replace(/-tab$/, ''));
  tabs[next].focus();
});
selectSharedLifeTab('projects');
timelineTab.addEventListener('click', () => selectSharedLifeTab('timeline'));
searchTab.addEventListener('click', () => { selectSharedLifeTab('search'); setTimeout(() => continuitySearchInput.focus(), 30); });
projectsTab.addEventListener('click', () => selectSharedLifeTab('projects'));
habitsTab.addEventListener('click', () => selectSharedLifeTab('habits'));
reviewTab.addEventListener('click', () => selectSharedLifeTab('review'));
peopleTab.addEventListener('click', () => selectSharedLifeTab('people'));
digestsTab.addEventListener('click', () => selectSharedLifeTab('digests'));
episodesTab.addEventListener('click', () => selectSharedLifeTab('episodes'));
topicsTab.addEventListener('click', () => selectSharedLifeTab('topics'));
maintenanceTab.addEventListener('click', () => selectSharedLifeTab('maintenance'));
addPersonButton.addEventListener('click', addManualPerson);
runContinuitySearchButton.addEventListener('click', runContinuitySearch);
addProjectButton.addEventListener('click', addManualProject);
addHabitButton.addEventListener('click', addManualHabit);
checkDatabaseButton.addEventListener('click', refreshDatabaseHealth);
createBackupButton.addEventListener('click', createFullBackup);
restoreBackupButton.addEventListener('click', restoreFullBackup);
exportDataButton.addEventListener('click', exportPortableData);
repairDatabaseButton.addEventListener('click', repairLocalDatabase);
addMemoryButton.addEventListener('click', addManualMemory);
addLifeItemButton.addEventListener('click', addLifeItem);
refreshWeatherButton.addEventListener('click', refreshWeather);
resetMindButton.addEventListener('click', resetMind);
generateMomentButton.addEventListener('click', generateMoment);
for (const input of [appearanceThemeInput, appearanceGlassInput, appearanceDensityInput, appearanceTransparencyInput, appearanceScaleInput, appearanceMotionInput]) {
  input.addEventListener(input.type === 'range' ? 'input' : 'change', updateAppearancePreview);
}
lifeTitleInput.addEventListener('keydown', (event) => { if (event.key === 'Enter' && !event.isComposing) { event.preventDefault(); addLifeItem(); } });
memoryTextInput.addEventListener('keydown', (event) => { if (event.key === 'Enter' && !event.isComposing) { event.preventDefault(); addManualMemory(); } });
for (const input of [personNameInput, personRelationInput, personNotesInput]) input.addEventListener('keydown', (event) => { if (event.key === 'Enter' && !event.isComposing) { event.preventDefault(); addManualPerson(); } });
continuitySearchInput.addEventListener('keydown', (event) => { if (event.key === 'Enter' && !event.isComposing) { event.preventDefault(); runContinuitySearch(); } });
for (const input of [projectTitleInput, projectOutcomeInput]) input.addEventListener('keydown', (event) => { if (event.key === 'Enter' && !event.isComposing) { event.preventDefault(); addManualProject(); } });
habitTitleInput.addEventListener('keydown', (event) => { if (event.key === 'Enter' && !event.isComposing) { event.preventDefault(); addManualHabit(); } });
girlfriendEnabledInput.addEventListener('change', () => { girlfriendIntervalMinutesInput.disabled = !girlfriendEnabledInput.checked; girlfriendMaxFollowUpsInput.disabled = !girlfriendEnabledInput.checked; previewGirlfriendButton.disabled = !girlfriendEnabledInput.checked; });
proactiveEnabledInput.addEventListener('change', () => { proactiveIntervalMinutesInput.disabled = !proactiveEnabledInput.checked; proactiveDailyLimitInput.disabled = !proactiveEnabledInput.checked; });
weatherEnabledInput.addEventListener('change', () => { weatherCityInput.disabled = !weatherEnabledInput.checked; if (weatherEnabledInput.checked) weatherCityInput.focus(); });
try {
  chatApp.classList.toggle('sidebar-collapsed', localStorage.getItem('mai-companion-sidebar-collapsed') === '1');
} catch {
  // Local layout preferences are optional and never affect user data.
}
window.addEventListener('beforeunload', () => {
  chatTurnCoordinator.dispose();
  clearTimeout(portraitReactionTimer);
});

Promise.all([
  api.getChatConfig(), api.getChatState(), api.getMemories(), api.getMemoryDiagnostics(),
  api.getSharedLife(), api.getLifeHub(), api.getContinuity(), api.getLifeState(), api.getMomentsState(),
]).then(([config, chatState, storedMemories, storedMemoryDiagnostics, storedSharedLife, storedLifeHub, storedContinuity, storedLifeState, storedMomentsState]) => {
  if (chatTurnCoordinator.getState().disposed) return;
  setConnection(config);
  memories = storedMemories;
  memoryDiagnostics = storedMemoryDiagnostics;
  sharedLifeState = storedSharedLife;
  lifeHubState = storedLifeHub;
  continuityState = storedContinuity;
  lifeState = storedLifeState;
  momentsState = storedMomentsState;
  renderMemories(); renderSharedLife(); renderLifeState(); renderMoments(); applyChatState(chatState);
  syncCompanionInspectorDrawer();
  if (!config.configured) openSettings(); else messageInput.focus();
}).catch((error) => {
  if (!chatTurnCoordinator.getState().disposed) showNotice(errorText(error), true);
});

api.onAssistantStateUpdated?.(syncAgenda);
dailyAgenda.watchDay(previous => {
  agendaView.rollover(previous);
  refreshLifeState();
  window.maiPages.refreshAssistant();
});
api.onShowChatSettings(openSettings);
api.onShowLifePanel(openLife);
api.onMomentsUpdated((state) => { momentsState = state; renderMoments(); });
api.onSharedLifeUpdated((state) => { sharedLifeState = state; renderSharedLife(); });
api.onLifeHubUpdated((state) => { lifeHubState = state; renderSharedLife(); });
api.onContinuityUpdated((state) => { continuityState = state; renderSharedLife(); renderCompanionWorkspace(); });
api.onChatProactiveGreeting(async (payload) => {
  if (chatTurnCoordinator.getState().disposed) return;
  const eventView = chatTurnCoordinator.getState();
  if (!payload?.sessionId || payload.sessionId === eventView.sessionId) {
    addMessage('assistant', payload.content, { proactive: true, createdAt: payload.createdAt, messageId: payload.id });
    conversation.push({ role: 'assistant', content: payload.content });
    conversation = conversation.slice(-MAX_RENDER_CONTEXT_MESSAGES);
      setMood(payload);
  }
  try {
    const refreshed = await chatTurnCoordinator.refreshSessionMetadata(() => api.getChatState());
    if (refreshed) await refreshLifeState(() => chatTurnCoordinator.isViewCurrent(eventView));
  } catch {
    // The delivered message is still visible even if refreshing the sidebar fails.
  }
});

// Discard only the presentation draft; saved settings remain Main-owned.
document.getElementById('discard-settings').addEventListener('click', () => {
  if (window.maiSettingsView.isBusy()) return;
  populateSettings();
  setSettingsStatus('已还原为保存的设置。');
});

// Other feature entries can close Settings too; a temporary preview must not leak out.
let settingsWasVisible = false;
const settingsVisibilityObserver = new MutationObserver(() => {
  const visible = !settingsOverlay.classList.contains('overlay--hidden');
  if (settingsWasVisible && !visible) window.maiAppearance?.apply(chatConfig.appearance);
  settingsWasVisible = visible;
});
settingsVisibilityObserver.observe(settingsOverlay, { attributes: true, attributeFilter: ['class'] });
window.addEventListener('pagehide', () => settingsVisibilityObserver.disconnect(), { once: true });

document.getElementById('empty-life-add').addEventListener('click', () => agendaView.add());
document.getElementById('empty-memory-add').addEventListener('click', () => memoryView.add());

// A compact group opens the full navigation before exposing its child entries.
document.querySelectorAll('.sidebar-group').forEach(group => {
  group.querySelector('summary').addEventListener('click', event => {
    if (innerWidth <= 780 || !chatApp.classList.contains('sidebar-collapsed')) return;
    event.preventDefault();
    workspaceSidebarToggle.click();
    group.open = true;
    group.querySelector('summary').focus();
  });
});
