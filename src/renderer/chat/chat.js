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
const doneSharedLifeButton = document.getElementById('done-shared-life');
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

const MIND_MOOD_LABELS = {
  calm: '平静',
  happy: '开心',
  curious: '好奇',
  shy: '害羞',
  concerned: '担心你',
  playful: '想逗你',
  focused: '专注',
  sleepy: '困倦',
  upset: '有点不高兴'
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

function renderChatAttachment() {
  if (!pendingAttachment) document.getElementById('image-region').close();
  attachmentChip.replaceChildren();
  attachFileButton.disabled = choosingAttachment || chatTurnCoordinator.getState().busy;
  if (!pendingAttachment) return;
  const name = document.createElement('span');
  name.className = 'chat-attachment__chip';
  name.textContent = pendingAttachment.name + (pendingAttachment.contentTruncated ? '（仅发送开头摘录）' : '');
  const remove = document.createElement('button');
  remove.type = 'button';
  remove.textContent = '移除';
  remove.setAttribute('aria-label', '移除附件 ' + pendingAttachment.name);
  remove.addEventListener('click', removeChatAttachment);
  if (pendingAttachment.kind === 'image') {
    const preview = document.createElement('img');
    preview.src = pendingAttachment.regionThumbnail || pendingAttachment.thumbnail;
    preview.width = preview.height = 40;
    preview.alt = '本轮图片预览';
    const edit = document.createElement('button');
    edit.type = 'button';
    edit.textContent = pendingAttachment.region ? '调整选区' : '选区放大';
    edit.addEventListener('click', async () => {
      const current = pendingAttachment;
      try {
        const result = await window.chooseImageRegion(current);
        if (result && current === pendingAttachment) {
          Object.assign(current, result);
          renderChatAttachment();
        }
      } catch { showNotice('无法打开图片预览，请重新选择图片。'); }
    });
    attachmentChip.append(preview, edit);
    if (pendingAttachment.region) {
      const reset = document.createElement('button');
      reset.type = 'button';
      reset.textContent = '恢复整图';
      reset.onclick = () => {
        delete pendingAttachment.region;
        delete pendingAttachment.regionThumbnail;
        renderChatAttachment();
      };
      attachmentChip.append(reset);
    }
  }
  attachmentChip.append(name, remove);
}

async function selectChatAttachment() {
  const sessionId = activeChatSessionId();
  if (!sessionId || choosingAttachment || chatTurnCoordinator.getState().busy) return;
  const selection = ++attachmentSelection;
  choosingAttachment = true;
  renderChatAttachment();
  try {
    const result = await api.selectChatAttachment({ sessionId });
    if (selection !== attachmentSelection || chatTurnCoordinator.getState().disposed) {
      if (result?.attachment) await api.removeChatAttachment({ sessionId, id: result.attachment.id });
      return;
    }
    if (!result?.ok) throw new Error(result?.error?.userMessage || '无法添加附件。');
    if (result.attachment) pendingAttachment = result.attachment;
  } catch (error) {
    if (selection === attachmentSelection) showNotice(errorText(error));
  } finally {
    if (selection === attachmentSelection) {
      choosingAttachment = false;
      renderChatAttachment();
    }
  }
}

async function removeChatAttachment() {
  const attachment = pendingAttachment;
  if (!attachment) return;
  ++attachmentSelection;
  choosingAttachment = false;
  pendingAttachment = null;
  renderChatAttachment();
  try {
    await api.removeChatAttachment({ sessionId: activeChatSessionId(), id: attachment.id });
  } catch { showNotice('附件已从草稿移除。'); }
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

function closeConversationContextMenu() {
  conversationContextSessionId = '';
  conversationContextMenu.classList.add('conversation-context-menu--hidden');
}

function openConversationContextMenu(event, session) {
  event.preventDefault();
  event.stopPropagation();
  conversationContextSessionId = String(session?.id || '');
  if (!conversationContextSessionId) return;

  const fallback = session.name || '这段对话';
  conversationContextDeleteLabel.textContent = '删除对话';
  conversationContextRename.setAttribute('aria-label', `重命名“${session.title || fallback}”`);
  conversationContextDelete.setAttribute('aria-label', `删除“${session.title || fallback}”`);
  conversationContextMenu.classList.remove('conversation-context-menu--hidden');
  conversationContextMenu.style.left = '0px';
  conversationContextMenu.style.top = '0px';

  const triggerRect = event.currentTarget?.getBoundingClientRect?.();
  const menuRect = conversationContextMenu.getBoundingClientRect();
  const requestedX = event.clientX > 0 ? event.clientX : (triggerRect?.left || 12) + 24;
  const requestedY = event.clientY > 0 ? event.clientY : (triggerRect?.top || 12) + 18;
  const left = Math.max(8, Math.min(requestedX, window.innerWidth - menuRect.width - 8));
  const top = Math.max(8, Math.min(requestedY, window.innerHeight - menuRect.height - 8));
  conversationContextMenu.style.left = `${Math.round(left)}px`;
  conversationContextMenu.style.top = `${Math.round(top)}px`;
  requestAnimationFrame(() => conversationContextRename.focus());
}

function conversationContextSession() {
  return runtimeSessions.find((session) => session.id === conversationContextSessionId) || null;
}

async function renameConversationSession(session) {
  if (!session) return false;
  const values = await openInputDialog({
    title: '重命名对话',
    description: '名称会同步显示在最近对话与聊天历史中。',
    submitLabel: '重命名',
    fields: [{
      name: 'title',
      label: '对话名称',
      value: session.title || '新对话',
      maxLength: 80
    }]
  });
  if (!values || values.title === session.title) return false;
  try {
    applyChatState(await api.renameChatSession(session.id, values.title));
    showNotice('对话名称已更新。');
    return true;
  } catch (error) {
    showNotice(errorText(error));
    return false;
  }
}

async function deleteConversationSession(session) {
  if (!session) return false;
  const detail = '长期记忆不会受影响。';
  if (!window.confirm(`确定删除“${session.title || '这段对话'}”吗？${detail}`)) {
    return false;
  }
  try {
    applyChatState(await api.deleteChatSession(session.id));
    showNotice('这段历史对话已删除，长期记忆仍然保留。');
    return true;
  } catch (error) {
    showNotice(errorText(error));
    return false;
  }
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
  document.querySelectorAll('.message-avatar, .companion-presence-card img').forEach((image) => { image.src = maiAvatarPath; });
  userAvatar.src = avatarPath('user');
  maiAvatarButton.dataset.avatarId = chatConfig.avatarSelections?.mai || '';
  userAvatarButton.dataset.avatarId = chatConfig.avatarSelections?.user || '';
}

function openAvatarPicker(target) {
  if (!['mai', 'user'].includes(target)) return;
  for (const overlay of [settingsOverlay, memoryOverlay, sharedLifeOverlay, lifeOverlay, momentsOverlay]) {
    overlay.classList.add('overlay--hidden');
  }
  closeHistory();
  activeAvatarTarget = target;
  avatarPickerTitle.textContent = target === 'mai' ? '更换麻衣头像' : '更换用户头像';
  avatarPickerDescription.textContent = '项目不内置头像素材。选择自己的 JPG/PNG 后，应用只保存一份本地副本。';
  clearCustomAvatarButton.disabled = !chatConfig.avatarSelections?.[target];
  avatarPickerOverlay.classList.remove('overlay--hidden');
  setTimeout(() => chooseCustomAvatarButton.focus(), 30);
}

function closeAvatarPicker() {
  avatarPickerOverlay.classList.add('overlay--hidden');
  activeAvatarTarget = null;
  messageInput.focus();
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
    showNotice(errorText(error));
  } finally {
    chooseCustomAvatarButton.disabled = false;
  }
}

async function clearCustomAvatar() {
  if (!activeAvatarTarget) return;
  const target = activeAvatarTarget;
  clearCustomAvatarButton.disabled = true;
  try {
    setConnection(await api.clearCustomAvatar(target));
    closeAvatarPicker();
  } catch (error) {
    showNotice(errorText(error));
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

function setSettingsStatus(message, isError = false) {
  settingsStatus.textContent = message;
  settingsStatus.classList.toggle('settings-status--error', isError);
}

function showNotice(message, isError = false) {
  notice.textContent = message;
  notice.classList.toggle('notice--error', isError);
  notice.classList.remove('notice--hidden');
}

function hideNotice() {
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

function openSettings(section) {
  memoryOverlay.classList.add('overlay--hidden');
  lifeOverlay.classList.add('overlay--hidden');
  sharedLifeOverlay.classList.add('overlay--hidden');
  momentsOverlay.classList.add('overlay--hidden');
  closeHistory();
  if (!window.maiSettingsView?.isBusy()) {
    if (!window.maiSettingsView?.isDirty()) populateSettings();
    else updateAppearancePreview();
    setSettingsStatus('');
  }
  window.maiSettingsView?.open(typeof section === 'string' ? section : !chatConfig.configured ? 'diagnostics' : undefined);
  settingsOverlay.classList.remove('overlay--hidden');

  setTimeout(() => {
    if (!settingsOverlay.classList.contains('overlay--hidden')) window.maiSettingsView?.focus();
  }, 50);
}

function closeSettings() {
  settingsOverlay.classList.add('overlay--hidden');
  window.maiAppearance?.apply(chatConfig.appearance);
  messageInput.focus();
}

async function openMemory() {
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
  messageInput.focus();
}

async function openSharedLife() {
  settingsOverlay.classList.add('overlay--hidden');
  memoryOverlay.classList.add('overlay--hidden');
  lifeOverlay.classList.add('overlay--hidden');
  sharedLifeOverlay.classList.add('overlay--hidden');
  momentsOverlay.classList.add('overlay--hidden');
  closeHistory();
  sharedLifeOverlay.classList.remove('overlay--hidden');
  await refreshSharedLife();
}

function closeSharedLife() {
  sharedLifeOverlay.classList.add('overlay--hidden');
  messageInput.focus();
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
  settingsOverlay.classList.add('overlay--hidden');
  memoryOverlay.classList.add('overlay--hidden');
  sharedLifeOverlay.classList.add('overlay--hidden');
  momentsOverlay.classList.add('overlay--hidden');
  closeHistory();
  lifeOverlay.classList.remove('overlay--hidden');
  prepareLifeForm();
  await refreshLifeState();
}

function closeLife() {
  lifeOverlay.classList.add('overlay--hidden');
  messageInput.focus();
}

function setMomentsStatus(message, isError = false) {
  momentsStatus.textContent = message;
  momentsStatus.classList.toggle('settings-status--error', isError);
}

function momentTimestamp(value) {
  const timestamp = messageTimestamp(value);
  return timestamp.label || '刚刚';
}

function visibleMomentCommentText(comment) {
  const original = String(comment?.content || '').trim();
  if (comment?.role !== 'assistant' || !original) return original;
  let normalized = original
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  for (let depth = 0; depth < 3; depth += 1) {
    try {
      const parsed = JSON.parse(normalized);
      if (typeof parsed === 'string') {
        normalized = parsed.trim();
        continue;
      }
      const candidate = parsed?.reply ?? parsed?.content ?? parsed?.message ?? parsed?.answer ?? parsed?.text;
      if (candidate !== undefined) {
        normalized = String(candidate).trim();
        continue;
      }
    } catch {
      // The backend repairs persisted data; this is a final display guard for partial JSON.
    }
    break;
  }
  const replyField = normalized.match(/"reply"\s*:\s*"((?:\\.|[^"\\])*)"/s);
  if (!replyField) return normalized;
  try {
    return JSON.parse(`"${replyField[1]}"`);
  } catch {
    return replyField[1].replace(/\\n/g, '\n').replace(/\\"/g, '"').replace(/\\\\/g, '\\');
  }
}

const momentDrafts = new Map();

function renderMoments() {
  const moments = Array.isArray(momentsState.moments) ? momentsState.moments : [];
  momentsList.innerHTML = '';
  momentsEmpty.classList.toggle('memory-empty--hidden', moments.length > 0);
  const enabled = momentsState.automaticEnabled !== false;
  const nextAt = Number(momentsState.meta?.nextPostAt) || 0;
  momentsAutoStatus.textContent = enabled
    ? `自动更新已开启${nextAt ? ` · 下次约 ${momentTimestamp(nextAt)}` : ''}`
    : '自动更新已关闭 · 仍可手动发布';
  momentsAutoStatus.classList.toggle('moments-auto-status--off', !enabled);

  for (const moment of moments) {
    const article = document.createElement('article');
    article.className = 'moment-card';

    const header = document.createElement('header');
    header.className = 'moment-card__header';
    const avatar = document.createElement('img');
    avatar.src = '../../assets/mai-profile.png';
    avatar.alt = '';
    avatar.className = 'moment-avatar';
    const author = document.createElement('div');
    author.className = 'moment-author';
    const authorName = document.createElement('strong');
    authorName.textContent = '樱岛麻衣';
    const postedAt = document.createElement('time');
    postedAt.textContent = momentTimestamp(moment.createdAt);
    postedAt.dateTime = moment.createdAt || '';
    author.append(authorName, postedAt);
    header.append(avatar, author);

    const body = document.createElement('p');
    body.className = 'moment-card__content';
    body.textContent = moment.content;

    const comments = document.createElement('div');
    comments.className = 'moment-comments';
    for (const comment of Array.isArray(moment.comments) ? moment.comments : []) {
      const row = document.createElement('div');
      row.className = `moment-comment moment-comment--${comment.role}`;
      const commentMain = document.createElement('p');
      const name = document.createElement('strong');
      name.textContent = comment.role === 'user' ? '你：' : '麻衣：';
      const text = document.createElement('span');
      text.textContent = visibleMomentCommentText(comment);
      commentMain.append(name, text);
      const time = document.createElement('time');
      time.textContent = momentTimestamp(comment.createdAt);
      time.dateTime = comment.createdAt || '';
      row.append(commentMain, time);
      comments.appendChild(row);
    }

    const form = document.createElement('form');
    form.className = 'moment-reply-form';
    const input = document.createElement('textarea');
    input.rows = 1;
    input.maxLength = 600;
    input.placeholder = '回复麻衣…';
    input.value = momentDrafts.get(moment.id) || '';
    input.addEventListener('input', () => {
      if (input.value) momentDrafts.set(moment.id, input.value);
      else momentDrafts.delete(moment.id);
    });
    input.setAttribute('aria-label', '回复这条动态');
    const submit = document.createElement('button');
    submit.type = 'submit';
    submit.className = 'moment-reply-button';
    submit.textContent = momentRepliesInFlight.has(moment.id) ? '回复中…' : '回复';
    input.disabled = momentRepliesInFlight.has(moment.id);
    submit.disabled = momentRepliesInFlight.has(moment.id);
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      sendMomentComment(moment.id, input.value);
    });
    input.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
        event.preventDefault();
        form.requestSubmit();
      }
    });
    form.append(input, submit);

    article.append(header, body);
    if (comments.childElementCount) {
      article.appendChild(comments);
    }
    article.appendChild(form);
    momentsList.appendChild(article);
  }
}

async function refreshMoments() {
  try {
    momentsState = await api.getMomentsState();
    renderMoments();
  } catch (error) {
    setMomentsStatus(errorText(error), true);
  }
}

async function openMoments() {
  settingsOverlay.classList.add('overlay--hidden');
  memoryOverlay.classList.add('overlay--hidden');
  lifeOverlay.classList.add('overlay--hidden');
  sharedLifeOverlay.classList.add('overlay--hidden');
  closeHistory();
  setMomentsStatus('');
  momentsOverlay.classList.remove('overlay--hidden');
  closeMomentsButton.focus({ preventScroll: true });
  await refreshMoments();
}

function closeMoments() {
  momentsOverlay.classList.add('overlay--hidden');
  messageInput.focus();
}

async function generateMoment() {
  generateMomentButton.disabled = true;
  setMomentsStatus('麻衣正在想写点什么…');
  try {
    momentsState = await api.generateMoment();
    renderMoments();
    setMomentsStatus('新动态已经发好了。');
  } catch (error) {
    setMomentsStatus(errorText(error), true);
  } finally {
    generateMomentButton.disabled = false;
  }
}

async function sendMomentComment(postId, rawContent) {
  const content = String(rawContent || '').trim();
  if (!content || momentRepliesInFlight.has(postId)) {
    return;
  }
  momentRepliesInFlight.add(postId);
  renderMoments();
  setMomentsStatus('麻衣正在回复你…');
  try {
    momentsState = await api.commentOnMoment({ postId, content });
    momentDrafts.delete(postId);
    setMomentsStatus('麻衣回复了你的评论。');
  } catch (error) {
    setMomentsStatus(errorText(error), true);
  } finally {
    momentRepliesInFlight.delete(postId);
    renderMoments();
  }
}

function waitFor(milliseconds) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

function setMindMeter(bar, valueElement, value) {
  const normalized = Math.max(0, Math.min(100, Math.round(Number(value) || 0)));
  bar.style.width = `${normalized}%`;
  valueElement.textContent = String(normalized);
}

function lifeDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? ''
    : date.toLocaleString('zh-CN', {
        month: 'numeric',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
}

function renderLifeState() {
  const mind = lifeState.mind || {};
  relationshipStage.textContent = mind.relationshipStageLabel || '熟悉';
  mindMood.textContent = MIND_MOOD_LABELS[mind.mood] || '平静';
  setMindMeter(intimacyBar, intimacyValue, mind.intimacy);
  setMindMeter(trustBar, trustValue, mind.trust);
  setMindMeter(energyBar, energyValue, mind.energy);
  activeTopic.textContent = mind.activeTopic
    ? `正在关注：${mind.activeTopic}`
    : '当前没有持续关注的话题。';
  pendingQuestion.textContent = mind.pendingQuestion
    ? `等待回答：${mind.pendingQuestion}`
    : '没有等待回答的问题。';

  const weather = lifeState.weather;
  if (weather) {
    weatherSummary.textContent = `${weather.locationName || weather.city} · ${weather.description} · ${weather.temperature}℃`;
    weatherDetail.textContent = `体感 ${weather.apparentTemperature}℃ · 风速 ${weather.windSpeed} km/h${weather.stale ? ' · 缓存数据' : ''}`;
  } else if (lifeState.weatherEnabled) {
    weatherSummary.textContent = `${lifeState.weatherCity || '所选城市'} · 等待刷新`;
    weatherDetail.textContent = '点击“刷新”获取当前天气。';
  } else {
    weatherSummary.textContent = '未开启';
    weatherDetail.textContent = '可以在 陪伴偏好中填写城市并开启。';
  }
  refreshWeatherButton.disabled = !lifeState.weatherEnabled;

  const items = Array.isArray(lifeState.items) ? lifeState.items : [];
  lifeList.innerHTML = '';
  lifeEmpty.classList.toggle('memory-empty--hidden', items.length > 0);
  for (const item of items) {
    const article = document.createElement('article');
    article.className = 'life-item';
    if (item.completed) {
      article.classList.add('life-item--completed');
    }

    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.checked = item.completed === true;
    checkbox.title = item.completed ? '标记为未完成' : '标记为已完成';
    checkbox.addEventListener('change', async () => {
      checkbox.disabled = true;
      try {
        lifeState = await api.toggleLifeItem(item.id, checkbox.checked);
        renderLifeState();
      } catch (error) {
        showNotice(errorText(error));
      }
    });

    const content = document.createElement('div');
    content.className = 'life-item__content';
    const title = document.createElement('p');
    title.textContent = item.title;
    const meta = document.createElement('small');
    meta.textContent = `${LIFE_KIND_LABELS[item.kind] || '待办'} · ${lifeDate(item.effectiveDueAt || item.dueAt)}${item.recurring === 'yearly' ? ' · 每年' : ''}${item.source === 'conversation' ? ' · 聊天识别' : ''}`;
    content.append(title, meta);

    const deleteButton = document.createElement('button');
    deleteButton.className = 'life-item__delete';
    deleteButton.type = 'button';
    deleteButton.textContent = '×';
    deleteButton.title = '删除';
    deleteButton.addEventListener('click', async () => {
      deleteButton.disabled = true;
      try {
        lifeState = await api.deleteLifeItem(item.id);
        renderLifeState();
      } catch (error) {
        showNotice(errorText(error));
      }
    });
    article.append(checkbox, content, deleteButton);
    lifeList.appendChild(article);
  }
  renderCompanionContext();
}

async function refreshLifeState(isCurrent = () => true) {
  try {
    const nextState = await api.getLifeState();
    if (chatTurnCoordinator.getState().disposed || !isCurrent()) return false;
    lifeState = nextState;
    renderLifeState();
  } catch (error) {
    if (!chatTurnCoordinator.getState().disposed && isCurrent()) showNotice(errorText(error));
  }
}

async function addLifeItem() {
  const title = lifeTitleInput.value.trim();
  if (!title) {
    lifeTitleInput.focus();
    return;
  }
  addLifeItemButton.disabled = true;
  try {
    lifeState = await api.addLifeItem({
      title,
      kind: lifeKindSelect.value,
      dueAt: lifeDueAtInput.value,
      recurring: lifeRecurringSelect.value
    });
    lifeTitleInput.value = '';
    lifeDueAtInput.value = '';
    prepareLifeForm();
    renderLifeState();
  } catch (error) {
    showNotice(errorText(error));
  } finally {
    addLifeItemButton.disabled = false;
  }
}

async function refreshWeather() {
  refreshWeatherButton.disabled = true;
  weatherDetail.textContent = '正在获取天气…';
  try {
    lifeState = await api.refreshWeather();
    renderLifeState();
  } catch (error) {
    weatherDetail.textContent = errorText(error);
  } finally {
    refreshWeatherButton.disabled = !lifeState.weatherEnabled;
  }
}

async function resetMind() {
  if (!window.confirm('确定重置麻衣的情绪、关系阶段和未完成话题吗？长期记忆、历史和生活事项不会删除。')) {
    return;
  }
  resetMindButton.disabled = true;
  try {
    lifeState = await api.resetMind();
    renderLifeState();
  } catch (error) {
    showNotice(errorText(error));
  } finally {
    resetMindButton.disabled = false;
  }
}

function openHistory() {
  setCompanionInspectorOpen(false);
  settingsOverlay.classList.add('overlay--hidden');
  memoryOverlay.classList.add('overlay--hidden');
  lifeOverlay.classList.add('overlay--hidden');
  momentsOverlay.classList.add('overlay--hidden');
  renderHistory();
  historySidebar.classList.remove('history-sidebar--closed');
  historyScrim.classList.remove('history-scrim--hidden');
}

function closeHistory() {
  historySidebar.classList.add('history-sidebar--closed');
  historyScrim.classList.add('history-scrim--hidden');
}

function historyDate(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return '';
  }
  const today = new Date();
  if (date.toDateString() === today.toDateString()) {
    return date.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
  }
  return date.toLocaleDateString('zh-CN', { month: 'numeric', day: 'numeric' });
}

function collectionIcon(kind) {
  const icon = document.createElement('span');
  icon.setAttribute('aria-hidden', 'true');
  icon.textContent = kind === 'plan' ? '◇' : '○';
  return icon;
}

function renderCompanionPlans() {
  const projects = (Array.isArray(continuityState?.projects) ? continuityState.projects : [])
    .filter((project) => project.status === 'active')
    .slice(0, 4);
  companionPlanList.replaceChildren();
  companionPlanEmpty.hidden = projects.length > 0;
  for (const project of projects) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'sidebar-collection-item';
    button.title = project.outcome || project.title;
    const body = document.createElement('span');
    body.className = 'sidebar-collection-item__body';
    const title = document.createElement('span');
    title.className = 'sidebar-collection-item__title';
    title.textContent = project.title;
    const meta = document.createElement('span');
    meta.className = 'sidebar-collection-item__meta';
    const nextStep = project.steps?.find((step) => step.status !== 'done');
    meta.textContent = nextStep ? `下一步：${nextStep.title}` : (project.outcome || '等待补充下一步');
    const badge = document.createElement('span');
    badge.className = 'sidebar-collection-item__badge';
    badge.textContent = `${Number(project.progress) || 0}%`;
    body.append(title, meta);
    button.append(collectionIcon('plan'), body, badge);
    button.addEventListener('click', async () => {
      await openSharedLife();
      selectSharedLifeTab('projects');
      document.querySelector(`[data-project-id="${CSS.escape(project.id)}"]`)?.scrollIntoView({ block: 'center' });
    });
    companionPlanList.appendChild(button);
  }
}

function renderRecentConversations() {
  const sessions = runtimeSessions.filter((session) => session.messageCount > 0).slice(0, 6);
  recentList.replaceChildren();
  recentEmpty.hidden = sessions.length > 0;
  for (const session of sessions) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = `sidebar-collection-item${session.id === activeChatSessionId() ? ' sidebar-collection-item--active' : ''}`;
    button.dataset.chatSessionId = session.id;
    button.title = session.preview || session.title;
    const body = document.createElement('span');
    body.className = 'sidebar-collection-item__body';
    const title = document.createElement('span');
    title.className = 'sidebar-collection-item__title';
    title.textContent = session.title || '新对话';
    const meta = document.createElement('span');
    meta.className = 'sidebar-collection-item__meta';
    meta.textContent = `${historyDate(session.updatedAt)} · ${session.messageCount} 条`;
    body.append(title, meta);
    button.append(collectionIcon('chat'), body);
    button.addEventListener('click', async () => {
      if (session.id === activeChatSessionId()) return;
      try {
      applyChatState(await api.selectChatSession(session.id));
      } catch (error) {
        showNotice(errorText(error));
      }
    });
    button.addEventListener('contextmenu', (event) => openConversationContextMenu(event, session));
    recentList.appendChild(button);
  }
}

function renderCompanionContext() {
  const activePlans = (Array.isArray(continuityState?.projects) ? continuityState.projects : [])
    .filter((project) => project.status === 'active');
  const activeSession = runtimeSessions.find((session) => session.id === activeChatSessionId());
  contextMessageCount.textContent = String(activeSession?.messageCount || conversation.length || 0);
  contextMemoryCount.textContent = String(memories.length);
  contextPlanCount.textContent = String(activePlans.length);

  contextPlanList.replaceChildren();
  const visiblePlans = activePlans.slice(0, 3);
  contextPlanEmpty.hidden = visiblePlans.length > 0;
  for (const project of visiblePlans) {
    const item = document.createElement('article');
    item.className = 'context-list-item';
    const title = document.createElement('strong');
    title.textContent = project.title;
    const nextStep = project.steps?.find((step) => step.status !== 'done');
    const meta = document.createElement('small');
    meta.textContent = nextStep ? `下一步 · ${nextStep.title}` : `${Number(project.progress) || 0}% 已完成`;
    const progress = document.createElement('div');
    progress.className = 'context-mini-progress';
    const bar = document.createElement('i');
    bar.style.width = `${Math.max(0, Math.min(100, Number(project.progress) || 0))}%`;
    progress.appendChild(bar);
    item.append(title, meta, progress);
    contextPlanList.appendChild(item);
  }

  const todayItems = (Array.isArray(lifeState?.items) ? lifeState.items : [])
    .filter((item) => item.completed !== true)
    .sort((left, right) => String(left.effectiveDueAt || left.dueAt || '9999').localeCompare(String(right.effectiveDueAt || right.dueAt || '9999')))
    .slice(0, 3);
  contextTodayList.replaceChildren();
  contextTodayEmpty.hidden = todayItems.length > 0;
  for (const lifeItem of todayItems) {
    const item = document.createElement('article');
    item.className = 'context-list-item';
    const title = document.createElement('strong');
    title.textContent = lifeItem.title;
    const meta = document.createElement('small');
    meta.textContent = `${LIFE_KIND_LABELS[lifeItem.kind] || '待办'} · ${lifeDate(lifeItem.effectiveDueAt || lifeItem.dueAt) || '未设置时间'}`;
    item.append(title, meta);
    contextTodayList.appendChild(item);
  }
}

function renderCompanionWorkspace() {
  const turnState = chatTurnCoordinator.getState();
  const chatTurnPending = Boolean(turnState.activeTurnToken);
  sendButton.textContent = turnState.cancellationPending ? '取消中…' : chatTurnPending ? '停止' : '发送';
  sendButton.setAttribute('aria-label', turnState.cancellationPending ? '正在取消当前回复' : chatTurnPending ? '停止当前回复' : '发送');
  sendButton.disabled = turnState.cancellationPending;
  const activeSession = runtimeSessions.find((session) => session.id === activeChatSessionId());
  const title = activeSession?.title || '新对话';
  activeSessionTitle.textContent = title;
  conversationModelBadge.textContent = '本地 · Qwen3.5-4B';
  conversationMemoryBadge.textContent = chatConfig.memoryEnabled === false ? '记忆已关闭' : '记忆已开启';
  setCapabilityChips(['长期记忆', '现实时间', '主动关心']);
  renderCompanionPlans();
  renderRecentConversations();
  renderCompanionContext();
}

function syncCompanionInspectorDrawer() {
  const open = companionInspectorOpen;
  chatApp.classList.toggle('companion-inspector-open', open);
  companionInspectorToggle.setAttribute('aria-expanded', String(open));
  companionContext.setAttribute('aria-hidden', String(!open));
  companionInspectorScrim.classList.toggle('history-scrim--hidden', !open);
  companionInspectorScrim.setAttribute('aria-hidden', String(!open));
}

function setCompanionInspectorOpen(open) {
  companionInspectorOpen = open === true;
  syncCompanionInspectorDrawer();
}

function renderHistory() {
  historyList.replaceChildren();
  const visibleSessions = runtimeSessions;
  historyEmpty.classList.toggle('history-empty--hidden', visibleSessions.length > 0);
  clearHistoryButton.disabled = visibleSessions.length === 0;
  for (const session of visibleSessions) {
    const item = document.createElement('article');
    item.className = `history-item${session.id === activeChatSessionId() ? ' history-item--active' : ''}`;
    item.tabIndex = 0;
    item.setAttribute('role', 'button');
    item.dataset.chatSessionId = session.id;
    const main = document.createElement('div');
    main.className = 'history-item__main';
    const title = document.createElement('p');
    title.className = 'history-item__title';
    title.textContent = session.title || '新对话';
    const preview = document.createElement('p');
    preview.className = 'history-item__preview';
    preview.textContent = session.preview || '还没有消息';
    const meta = document.createElement('span');
    meta.className = 'history-item__meta';
    meta.textContent = `${historyDate(session.updatedAt)} · ${session.messageCount} 条`;
    main.append(title, preview, meta);
    const actions = document.createElement('div');
    actions.className = 'history-item__actions';
    const renameButton = document.createElement('button');
    renameButton.className = 'history-item__control history-item__rename';
    renameButton.type = 'button';
    renameButton.textContent = '✎';
    renameButton.title = '重命名这段对话';
    renameButton.setAttribute('aria-label', `重命名“${session.title || '这段对话'}”`);
    renameButton.addEventListener('click', async (event) => { event.stopPropagation(); await renameConversationSession(session, 'chat'); });
    const deleteButton = document.createElement('button');
    deleteButton.className = 'history-item__control history-item__delete';
    deleteButton.type = 'button';
    deleteButton.textContent = '×';
    deleteButton.title = '删除这段历史';
    deleteButton.setAttribute('aria-label', `删除“${session.title || '这段对话'}”`);
    deleteButton.addEventListener('click', async (event) => { event.stopPropagation(); await deleteConversationSession(session, 'chat'); });
    actions.append(renameButton, deleteButton);
    const selectSession = async () => {
      if (session.id === activeChatSessionId()) { closeHistory(); return; }
      try { applyChatState(await api.selectChatSession(session.id)); closeHistory(); }
      catch (error) { showNotice(errorText(error)); }
    };
    item.addEventListener('click', selectSession);
    item.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); selectSession(); }
    });
    item.addEventListener('contextmenu', (event) => openConversationContextMenu(event, session));
    item.append(main, actions);
    historyList.appendChild(item);
  }
}

// 用 Main 的完整快照重画会话；调用方通过协调器同步替换视图身份。
const sessionScroll = new Map();
const sessionDrafts = new Map();
let displayedSession = '';
function projectChatState(state) {
  const next = String(state?.activeSessionId || '');
  if (displayedSession) {
    sessionScroll.delete(displayedSession);
    const anchor = visibleHistoryAnchor();
    sessionScroll.set(displayedSession, { anchor, preserve: true, top: messagesElement.scrollTop, follow: globalThis.window?.maiPresentation?.isFollowing() });
    if (sessionScroll.size > 64) sessionScroll.delete(sessionScroll.keys().next().value);
  }
  if (!displayedSession || next !== displayedSession) messageInput.placeholder = '想和麻衣聊些什么？';
  const changed = displayedSession && next !== displayedSession;
  closeConversationContextMenu();
  if (changed) {
    if (messageInput.value) sessionDrafts.set(displayedSession, messageInput.value);
    else sessionDrafts.delete(displayedSession);
    messageInput.value = sessionDrafts.get(next) || '';
    sessionDrafts.delete(next);
    resizeInput();
    ++attachmentSelection;
    choosingAttachment = false;
    pendingAttachment = null;
    renderChatAttachment();
  }
  displayedSession = next;
  runtimeSessions = Array.isArray(state?.sessions) ? state.sessions : [];
  loadHistory(Array.isArray(state?.messages) ? state.messages : [], { ...sessionScroll.get(next), targetId: state?.targetMessageId });
  if (changed) globalThis.window?.maiPresentation?.animateView(messagesElement);
  renderHistory();
  renderCompanionWorkspace();
}

function applyChatState(state) {
  return chatTurnCoordinator.applyChatState(state);
}

async function beginNewChat() {
  if (chatTurnCoordinator.getState().busy) { showNotice('请等麻衣回复完这一条消息。'); return; }
  try {
    applyChatState(await api.newChatSession());
    closeHistory();
    hideNotice();
    showNotice('已开始一段新的对话，旧对话和长期记忆都还在。');
    messageInput.focus();
  } catch (error) { showNotice(errorText(error)); }
}

async function clearAllHistory() {
  if (!window.confirm('确定清空全部聊天历史吗？长期记忆会保留，此操作无法撤销。')) return;
  clearHistoryButton.disabled = true;
  try {
    applyChatState(await api.clearChatHistory());
    closeHistory();
    showNotice('聊天历史已清空，长期记忆仍然保留。');
  } catch (error) { showNotice(errorText(error)); }
  finally { clearHistoryButton.disabled = false; }
}

function scrollToLatest() {
  globalThis.window?.maiPresentation?.scrollLatest();
}

function messageTimestamp(value = Date.now()) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return { label: '', iso: '' };
  }
  return {
    label: date.toLocaleString('zh-CN', {
      month: 'numeric',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23'
    }),
    iso: date.toISOString()
  };
}

function visibleHistoryAnchor() {
  const edge = messagesElement.getBoundingClientRect().top;
  const rows = messagesElement.querySelectorAll('[data-history-index]');
  let low = 0, high = rows.length;
  while (low < high) {
    const mid = Math.floor((low + high) / 2);
    if (rows[mid].getBoundingClientRect().bottom <= edge) low = mid + 1;
    else high = mid;
  }
  const row = rows[low];
  return row && { index: Number(row.dataset.historyIndex), offset: row.getBoundingClientRect().top - edge };
}

function groupTimestamp(row, time, previous) {
  if (!time.dateTime || !previous) return;
  const now = new Date(time.dateTime), before = new Date(previous);
  if (now.toDateString() !== before.toDateString() || now < before || now - before >= 900000) return;
  row.classList.add('message--grouped');
  row.tabIndex = 0;
  row.title = time.textContent;
}

function addMessage(role, content, options = {}) {
  if (role === 'assistant' && window.MaiStructuredReply) {
    content = window.MaiStructuredReply.visibleHistoryText(content);
  }
  if (!options.history) messagesElement.querySelector('.runtime-welcome')?.remove();
  const article = document.createElement('article');
  article.className = `message message--${role}${options.history ? "" : " message--new"}`;
  if (role === 'assistant') {
    const avatar = document.createElement('img');
    avatar.className = 'message-avatar';
    avatar.alt = '';
    avatar.src = avatarPath('mai');
    article.appendChild(avatar);
  }
  if (options.messageId) {
    article.dataset.messageId = String(options.messageId);
  }
  if (options.proactive) {
    article.classList.add('message--proactive');
  }
  const bubble = document.createElement('div');
  bubble.className = 'bubble';
  bubble.textContent = content;
  const timestamp = messageTimestamp(options.createdAt);
  const time = document.createElement('time');
  time.className = 'message-time';
  time.textContent = timestamp.label;
  if (timestamp.iso) {
    time.dateTime = timestamp.iso;
  }
  article.append(bubble);
  article.append(time);
  if (options.history) article.dataset.historyIndex = String(options.index);
  groupTimestamp(article, time, options.history ? options.previousAt : messagesElement.lastElementChild?.querySelector('time')?.dateTime);
  (options.parent || messagesElement).appendChild(article);
  if (!options.history) scrollToLatest();
  return article;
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

function showWelcomeMessage() {
  messagesElement.innerHTML = '';
  conversation = [];
  const welcome = document.createElement('section');
  welcome.className = 'runtime-welcome runtime-welcome--chat';
  const mark = document.createElement('div');
  mark.className = 'companion-scene scene-tea';
  mark.setAttribute('aria-hidden', 'true');
  const title = document.createElement('h2');
  title.textContent = chatConfig.configured ? '今天，想聊些什么？' : '让我们的第一段对话开始';
  const description = document.createElement('p');
  description.textContent = chatConfig.configured
    ? '不必想好开场白，从此刻的心情开始就好。'
    : '找不到内置模型。请重新安装完整版 Mai，再回来继续聊天。';
  const suggestions = document.createElement('div');
  suggestions.className = 'runtime-welcome__suggestions';
  if (!chatConfig.configured) {
    const connect = document.createElement('button');
    connect.type = 'button';
    connect.id = 'welcome-diagnostics';
    connect.textContent = '查看诊断';
    connect.addEventListener('click', () => openSettings('diagnostics'));
    suggestions.appendChild(connect);
  }
  const prompts = ['今天发生了一件事，想先告诉你', '陪我安静地聊一会儿', '帮我记住一个重要的约定'];
  for (const prompt of chatConfig.configured ? prompts : []) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = prompt;
    button.addEventListener('click', () => {
      messageInput.value = prompt;
      resizeInput();
      messageInput.focus();
    });
    suggestions.appendChild(button);
  }
  welcome.append(mark, title, description, suggestions);
  messagesElement.appendChild(welcome);
}

function addPendingMessage(readingImage = false) {
  const article = document.createElement('article');
  article.className = 'message message--assistant message--pending';
  article.setAttribute('role', 'status');
  article.setAttribute('aria-label', readingImage ? '麻衣正在看图，可点击停止' : '正在等待回复，可点击停止');
  const bubble = document.createElement('div');
  bubble.className = 'bubble';
  if (readingImage) {
    const label = document.createElement('span');
    label.textContent = '麻衣正在看图';
    bubble.appendChild(label);
  }
  for (let index = 0; index < 3; index += 1) {
    const dot = document.createElement('span');
    dot.className = 'typing-dot';
    bubble.appendChild(dot);
  }
  const avatar = document.createElement('img');
  avatar.className = 'message-avatar';
  avatar.alt = '';
  avatar.src = avatarPath('mai');
  article.append(avatar, bubble);
  messagesElement.appendChild(article);
  scrollToLatest();
  return article;
}

function resizeInput() {
  messageInput.style.height = 'auto';
  messageInput.style.height = `${Math.min(messageInput.scrollHeight, 120)}px`;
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

function removeOptimisticMessage(targetConversation, message) {
  const index = targetConversation.indexOf(message);
  if (index >= 0) targetConversation.splice(index, 1);
}

async function cancelChatUiTurn() {
  const view = chatTurnCoordinator.getState();
  if (!view.activeTurnToken || view.cancellationPending) return;
  const result = await chatTurnCoordinator.cancelCurrentTurn({
    onError: () => showChatFeedback('暂时无法确认停止，请等待当前回复或稍后再试。', false)
  });
  const current = chatTurnCoordinator.getState();
  if (current.disposed || current.sessionId !== view.sessionId || current.turnSequence !== view.turnSequence || result?.stale || result?.error) return;
  showNotice(result?.cancelled === true
    ? '本次回复已停止。你可以重新输入，继续聊天。'
    : '当前回复已结束，已更新对话记录。');
}

// 附件正文只在 Main 中存在，发送时随本轮提交一次性标识。
async function sendMessage(options = {}) {
  const draft = String(options.content ?? messageInput.value).trim();
  const content = draft || (pendingAttachment?.kind === 'image' ? '这张图里有什么？' : '');
  if (!content || chatTurnCoordinator.getState().busy) return;
  if (!chatConfig.configured) {
    showNotice('内置模型不可用。请重新安装完整版 Mai，你的草稿仍在这里。');
    return;
  }

  if (choosingAttachment) return;
  const attachment = pendingAttachment;

  hideNotice();
  messageInput.placeholder = '';
  messageInput.focus({ preventScroll: true });
  messageInput.value = '';
  resizeInput();
  const requestSessionId = activeChatSessionId();
  const turnConversation = conversation;
  const optimisticUserMessage = { role: 'user', content };
  const optimisticUserElement = addMessage('user', content, { createdAt: new Date().toISOString() });
  turnConversation.push(optimisticUserMessage);
  const pending = addPendingMessage(attachment?.kind === 'image');
  const turn = chatTurnCoordinator.beginTurn({
    sessionId: requestSessionId,
    removeOptimistic: () => {
      optimisticUserElement.remove();
      removeOptimisticMessage(turnConversation, optimisticUserMessage);
    },
    removePending: () => { if (pending.classList.contains('message--pending')) pending.remove(); }
  });
  if (!turn) {
    pending.remove();
    optimisticUserElement.remove();
    removeOptimisticMessage(turnConversation, optimisticUserMessage);
    messageInput.value = content;
    resizeInput();
    return null;
  }

  pendingAttachment = null;
  renderChatAttachment();
  let frame = 0;
  let visibleText = '';
  const bubble = pending.querySelector('.bubble');
  const reveal = window.createReplyReveal(bubble, { image: attachment?.kind === 'image' });
  function paintStream() {
    frame = 0;
    if (!turn.isCurrent() || !pending.isConnected || !pending.classList.contains('message--pending')) return;
    pending.classList.add('message--streaming');
    pending.removeAttribute('role');
    pending.setAttribute('aria-label', '麻衣正在回复');
    reveal(visibleText);
  }
  return chatTurnCoordinator.runTurn(turn, {
    send: () => api.sendChat({
      sessionId: requestSessionId,
      messages: turnConversation,
      attachmentId: attachment?.id || '',
      imageRegion: attachment?.region
    }, text => {
      if (!turn.isCurrent() || !pending.isConnected) return;
      visibleText = text;
      if (!pending.classList.contains('message--streaming')) paintStream();
      else if (!frame) frame = requestAnimationFrame(paintStream);
    }),
    onReply: async (result, currentTurn) => {
      if (!currentTurn.isCurrent()
        || activeChatSessionId() !== requestSessionId
        || conversation !== turnConversation) return;
      pending.classList.remove('message--pending', 'message--streaming');
      pending.removeAttribute('role');
      pending.removeAttribute('aria-label');
      reveal(window.MaiStructuredReply?.visibleHistoryText(result.content) ?? result.content);
      const timestamp = messageTimestamp(result.createdAt);
      const time = document.createElement('time');
      time.className = 'message-time';
      time.textContent = timestamp.label;
      if (timestamp.iso) time.dateTime = timestamp.iso;
      pending.appendChild(time);
      groupTimestamp(pending, time, pending.previousElementSibling?.querySelector('time')?.dateTime);
      turnConversation.push({ role: 'assistant', content: result.content });
      conversation = turnConversation.slice(-MAX_RENDER_CONTEXT_MESSAGES);
      if (!currentTurn.isCurrent()) return;
      if (Array.isArray(result.sessions)) runtimeSessions = result.sessions;
      setMood(result);
      const replyView = chatTurnCoordinator.getState();
      if (chatConfig.memoryEnabled) refreshMemories(() => chatTurnCoordinator.isViewCurrent(replyView));
      refreshLifeState(() => chatTurnCoordinator.isViewCurrent(replyView));
      renderHistory();
      renderCompanionWorkspace();
    },
    onError: (error, currentTurn) => {
      if (!currentTurn.isCurrent()) return;
      const emptyReply = errorText(error).includes('内置模型返回了空回复');
      const visionUnavailable = errorText(error).includes('缺少本地识图组件');
      const reason = visionUnavailable ? '缺少本地识图组件，请安装含视觉模型的完整版。' : emptyReply ? '麻衣这次没有生成回复。' : '本次回复未完成。';
      showChatFeedback(reason + (attachment ? '请重新选择文件后发送。' : emptyReply ? '可以编辑这条消息再试一次。' : '请稍后再次发送。'));
      // Keep the user's draft available. Retrying is an explicit edit/send, never an automatic request.
      if (!messageInput.value.trim()) messageInput.value = content;
      resizeInput();
    }
  });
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
  if (window.maiSettingsView.isBusy()) return;
  window.maiSettingsView.setBusy(true);
  setSettingsStatus('正在保存，请稍候…');
  let saved = false;
  try {
    const config = await api.saveChatConfig(configPayload());
    saved = true;
    setConnection(config);
    populateSettings();
    // A save finishing after the dialog closes must not revive an appearance preview.
    if (settingsOverlay.classList.contains('overlay--hidden')) window.maiAppearance?.apply(chatConfig.appearance);
    if (afterSave) {
      setSettingsStatus('设置已保存，正在执行操作…');
      await afterSave();
    }
    setSettingsStatus(successMessage);
    hideNotice();
    if (messagesElement.querySelector('.runtime-welcome--chat')) showWelcomeMessage();
    if (!afterSave) refreshLifeState();
  } catch {
    setSettingsStatus(saved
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

const EPISODE_CATEGORY_LABELS = {
  milestone: '重要节点',
  emotion: '情绪时刻',
  relationship: '关系回忆',
  achievement: '值得庆祝',
  setback: '困难时刻',
  health: '健康经历',
  daily: '生活片段',
  other: '共同回忆'
};

const TOPIC_STATUS_LABELS = {
  active: '继续关注',
  waiting: '等待回答',
  resolved: '已经完成',
  paused: '暂时搁置'
};

function sharedLifeDate(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '时间未知';
  return date.toLocaleString('zh-CN', {
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  });
}

function miniAction(label, title, onClick, danger = false) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = `mini-action${danger ? ' mini-action--danger' : ''}`;
  button.textContent = label;
  button.title = title;
  button.addEventListener('click', async () => {
    button.disabled = true;
    try {
      await onClick();
    } catch (error) {
      showNotice(errorText(error));
    } finally {
      button.disabled = false;
    }
  });
  return button;
}

const TIMELINE_TYPE_LABELS = {
  episode: '共同事件',
  memory: '长期记忆',
  moment: '私人动态',
  task: '生活事项',
  relationship: '人物关系',
  project: '项目目标',
  habit: '持续习惯',
  manual: '手动记录'
};

async function locateOriginalSource(source = {}) {
  const result = await api.locateSource({
    sessionId: source.sessionId || source.sourceSessionId,
    messageId: source.messageId || source.sourceMessageId,
    evidence: source.evidence
  });
  if (!result?.found) {
    showNotice('这条内容对应的历史对话可能已经被删除，暂时无法定位原话。');
    return;
  }
  applyChatState(result);
  closeSharedLife();
  closeMemory();
  setTimeout(() => {
    const target = messagesElement.querySelector(`[data-message-id="${CSS.escape(result.targetMessageId)}"]`);
    if (!target) return;
    target.classList.add('message--source-highlight');
    target.scrollIntoView({ behavior: document.body.dataset.maiMotion === 'full' && !matchMedia('(prefers-reduced-motion: reduce)').matches ? 'smooth' : 'instant', block: 'center' });
    setTimeout(() => target.classList.remove('message--source-highlight'), 2200);
  }, 80);
}

function renderLifeHubCollections() {
  const timeline = Array.isArray(lifeHubState?.timeline) ? lifeHubState.timeline : [];
  const people = Array.isArray(lifeHubState?.people) ? lifeHubState.people : [];
  const digests = Array.isArray(lifeHubState?.digests) ? lifeHubState.digests : [];
  timelineList.innerHTML = '';
  peopleList.innerHTML = '';
  digestsList.innerHTML = '';
  timelineEmpty.classList.toggle('memory-empty--hidden', timeline.length > 0);
  peopleEmpty.classList.toggle('memory-empty--hidden', people.length > 0);
  digestsEmpty.classList.toggle('memory-empty--hidden', digests.length > 0);

  for (const entry of timeline) {
    const article = document.createElement('article');
    article.className = `hub-item${entry.pinned ? ' hub-item--pinned' : ''}`;
    const content = document.createElement('div');
    content.className = 'hub-item__content';
    const title = document.createElement('strong');
    title.textContent = entry.title;
    const summary = document.createElement('p');
    summary.textContent = entry.summary;
    const meta = document.createElement('small');
    meta.textContent = `${sharedLifeDate(entry.occurredAt)} · ${TIMELINE_TYPE_LABELS[entry.type] || entry.type} · 重要度 ${entry.importance || 1}/5`;
    content.append(title, summary, meta);
    const actions = document.createElement('div');
    actions.className = 'hub-item__actions';
    if (entry.source?.messageId || entry.source?.evidence) {
      actions.append(miniAction('查看原话', '回到产生这条记录的历史消息', () => locateOriginalSource(entry.source)));
    }
    article.append(content, actions);
    timelineList.appendChild(article);
  }

  for (const person of people) {
    const article = document.createElement('article');
    article.className = 'hub-item';
    const content = document.createElement('div');
    content.className = 'hub-item__content';
    const title = document.createElement('strong');
    title.textContent = `${person.name} · ${person.relation}`;
    const notes = document.createElement('p');
    notes.textContent = person.notes || (person.manual ? '手动确认的人物关系' : '来自对话中的明确关系');
    const meta = document.createElement('small');
    meta.textContent = `${person.manual ? '手动确认' : `可信度 ${Math.round((person.confidence || 0) * 100)}%`} · 最近提及 ${sharedLifeDate(person.lastSeenAt)}`;
    content.append(title, notes, meta);
    const actions = document.createElement('div');
    actions.className = 'hub-item__actions';
    const evidence = person.evidence?.at(-1);
    if (evidence) actions.append(miniAction('查看原话', '回到最初提及这个人的消息', () => locateOriginalSource(evidence)));
    actions.append(
      miniAction('修正', '修改姓名、关系或备注', async () => {
        const values = await openInputDialog({
          title: '修正人物关系',
          description: '修改后的内容会作为今后理解你们关系的依据。',
          fields: [
            { name: 'name', label: '姓名或称呼', value: person.name, maxLength: 80 },
            { name: 'relation', label: '与你的关系', value: person.relation, maxLength: 80 },
            { name: 'notes', label: '备注', value: person.notes || '', type: 'textarea', required: false, maxLength: 800 }
          ]
        });
        if (!values) return;
        lifeHubState = await api.updatePerson(person.id, values);
        renderSharedLife();
      }),
      miniAction('删除', '删除这条人物关系', async () => {
        if (!window.confirm(`确定删除“${person.name}”的人物关系记录吗？`)) return;
        lifeHubState = await api.deletePerson(person.id);
        renderSharedLife();
      }, true)
    );
    article.append(content, actions);
    peopleList.appendChild(article);
  }

  for (const digest of digests) {
    const article = document.createElement('article');
    article.className = 'hub-item';
    const content = document.createElement('div');
    content.className = 'hub-item__content';
    const title = document.createElement('strong');
    title.textContent = `${digest.period === 'week' ? '周记' : '日记'} · ${digest.title}`;
    const summary = document.createElement('p');
    summary.textContent = digest.content;
    const meta = document.createElement('small');
    meta.textContent = `关联 ${digest.entryIds?.length || 0} 条时间线记录 · 本地自动整理`;
    content.append(title, summary, meta);
    article.appendChild(content);
    digestsList.appendChild(article);
  }

  renderDatabaseHealth(lifeHubState?.health);
}

function renderDatabaseHealth(health) {
  if (!health) {
    healthTitle.textContent = '尚未检查数据库';
    healthSummary.textContent = '';
    healthDetails.innerHTML = '';
    return;
  }
  const labels = { healthy: '数据库状态良好', warning: '数据库有可处理的提醒', error: '数据库需要修复' };
  healthTitle.textContent = labels[health.status] || '数据库检查完成';
  healthSummary.textContent = `${health.counts?.messages || 0} 条消息 · ${health.counts?.facts || 0} 条记忆 · ${health.counts?.projects || 0} 个项目 · ${health.counts?.habits || 0} 个习惯 · ${health.counts?.timeline || 0} 条时间线`;
  healthDetails.innerHTML = '';
  const messages = [...(health.errors || []), ...(health.warnings || [])];
  const detail = document.createElement('p');
  detail.textContent = messages.length ? messages.join('；') : `未发现结构错误；数据库大小约 ${(Number(health.bytes || 0) / 1024).toFixed(1)} KB。`;
  healthDetails.appendChild(detail);
}

const CONTINUITY_TYPE_LABELS = {
  conversation: '历史对话',
  memory: '长期记忆',
  timeline: '时间线',
  person: '人物',
  project: '项目',
  habit: '习惯',
  moment: '朋友圈',
  episode: '共同日记',
  topic: '未完话题'
};

const PROJECT_STATUS_LABELS = {
  active: '进行中',
  paused: '已暂停',
  completed: '已完成',
  archived: '已归档'
};

const HABIT_FREQUENCY_LABELS = {
  daily: '每天',
  weekdays: '工作日',
  weekly: '每周'
};

// 共同计划、习惯和可回顾记忆使用 Main 返回的公开投影；这里组装展示与编辑入口。
function renderContinuityCollections() {
  const projects = Array.isArray(continuityState?.projects) ? continuityState.projects : [];
  const habits = Array.isArray(continuityState?.habits) ? continuityState.habits : [];
  const reviews = Array.isArray(continuityState?.reviews) ? continuityState.reviews : [];
  projectsList.innerHTML = '';
  habitsList.innerHTML = '';
  reviewList.innerHTML = '';
  projectsEmpty.classList.toggle('memory-empty--hidden', projects.length > 0);
  habitsEmpty.classList.toggle('memory-empty--hidden', habits.length > 0);
  reviewEmpty.classList.toggle('memory-empty--hidden', reviews.length > 0);
  projectsSummary.textContent = `${projects.filter((item) => item.status === 'active').length} 个进行中项目 · 所有步骤和进度只保存在本机。`;
  habitsSummary.textContent = `${habits.filter((item) => item.active).length} 个启用习惯 · 今天还有 ${continuityState.summary?.dueHabits || 0} 项待完成。`;
  reviewSummary.textContent = reviews.length
    ? `${reviews.length} 条记忆建议核验。确认、修正或标记误会后会立即更新记忆账本。`
    : '没有需要核验的记忆，当前记忆账本很干净。';

  for (const project of projects) {
    const article = document.createElement('article');
    article.className = `hub-item${project.status === 'active' ? ' hub-item--pinned' : ''}`;
    article.dataset.projectId = project.id;
    const content = document.createElement('div');
    content.className = 'hub-item__content';
    const title = document.createElement('strong');
    title.textContent = project.title;
    const outcome = document.createElement('p');
    outcome.textContent = project.outcome || '还没有填写最终目标。';
    const meta = document.createElement('small');
    meta.textContent = `${PROJECT_STATUS_LABELS[project.status] || project.status} · 优先级 ${project.priority}/5 · 进度 ${project.progress || 0}%${project.targetAt ? ` · 目标 ${sharedLifeDate(project.targetAt)}` : ''}`;
    const progress = document.createElement('div');
    progress.className = 'continuity-progress';
    const progressBar = document.createElement('i');
    progressBar.style.width = `${Math.max(0, Math.min(100, Number(project.progress) || 0))}%`;
    progress.appendChild(progressBar);
    content.append(title, outcome, meta, progress);
    if (project.steps?.length) {
      const steps = document.createElement('div');
      steps.className = 'project-steps';
      for (const step of project.steps) {
        const row = document.createElement('label');
        row.className = `project-step${step.status === 'done' ? ' project-step--done' : ''}`;
        const checkbox = document.createElement('input');
        checkbox.type = 'checkbox';
        checkbox.checked = step.status === 'done';
        checkbox.addEventListener('change', async () => {
          checkbox.disabled = true;
          try {
            continuityState = await api.updateProjectStep(project.id, step.id, { status: checkbox.checked ? 'done' : 'todo' });
            renderSharedLife();
          } catch (error) {
            checkbox.checked = !checkbox.checked;
            checkbox.disabled = false;
            showNotice(errorText(error));
          }
        });
        const stepTitle = document.createElement('span');
        stepTitle.textContent = step.title;
        const remove = document.createElement('button');
        remove.type = 'button';
        remove.textContent = '×';
        remove.title = '删除步骤';
        remove.addEventListener('click', async (event) => {
          event.preventDefault();
          continuityState = await api.deleteProjectStep(project.id, step.id);
          renderSharedLife();
        });
        row.append(checkbox, stepTitle, remove);
        steps.appendChild(row);
      }
      content.appendChild(steps);
    }
    const actions = document.createElement('div');
    actions.className = 'hub-item__actions';
    if (project.source?.messageId || project.source?.evidence) {
      actions.append(miniAction('查看原话', '回到项目来源消息', () => locateOriginalSource(project.source)));
    }
    actions.append(miniAction('加步骤', '为项目添加一个可执行步骤', async () => {
      const values = await openInputDialog({
        title: '添加项目步骤',
        description: `项目：${project.title}`,
        submitLabel: '添加',
        fields: [{ name: 'title', label: '下一步要做什么', maxLength: 160 }]
      });
      if (!values) return;
      continuityState = await api.addProjectStep(project.id, { title: values.title });
      renderSharedLife();
    }));
    if (project.status === 'active') {
      actions.append(
        miniAction('完成', '标记整个项目已完成', async () => {
          continuityState = await api.updateProject(project.id, { status: 'completed' });
          renderSharedLife();
        }),
        miniAction('暂停', '暂时停止主动跟进', async () => {
          continuityState = await api.updateProject(project.id, { status: 'paused' });
          renderSharedLife();
        })
      );
    } else {
      actions.append(miniAction('继续', '重新开始项目', async () => {
        continuityState = await api.updateProject(project.id, { status: 'active' });
        renderSharedLife();
      }));
    }
    actions.append(
      miniAction('编辑', '修改项目名称与结果', async () => {
        const values = await openInputDialog({
          title: '编辑项目',
          description: '让麻衣继续围绕清晰的目标陪你推进。',
          fields: [
            { name: 'title', label: '项目名称', value: project.title, maxLength: 160 },
            { name: 'outcome', label: '想达到的结果', value: project.outcome || '', type: 'textarea', required: false, maxLength: 1000 }
          ]
        });
        if (!values) return;
        continuityState = await api.updateProject(project.id, values);
        renderSharedLife();
      }),
      miniAction('删除', '删除项目及其步骤', async () => {
        if (!window.confirm(`确定删除项目“${project.title}”吗？`)) return;
        continuityState = await api.deleteProject(project.id);
        renderSharedLife();
      }, true)
    );
    article.append(content, actions);
    projectsList.appendChild(article);
  }

  for (const habit of habits) {
    const article = document.createElement('article');
    article.className = `hub-item${habit.active && !habit.completedToday ? ' hub-item--pinned' : ''}`;
    article.dataset.habitId = habit.id;
    const content = document.createElement('div');
    content.className = 'hub-item__content';
    const title = document.createElement('strong');
    title.textContent = habit.title;
    const detail = document.createElement('p');
    detail.textContent = `${HABIT_FREQUENCY_LABELS[habit.frequency] || habit.frequency}目标 ${habit.targetPerPeriod} 次${habit.reminderTime ? ` · 希望 ${habit.reminderTime} 前完成` : ''}${habit.notes ? ` · ${habit.notes}` : ''}`;
    const meta = document.createElement('small');
    meta.textContent = `${habit.active ? '追踪中' : '已暂停'} · 本期 ${habit.currentCount || 0}/${habit.targetPerPeriod} · 连续 ${habit.streak || 0} 期${habit.completedToday ? ' · 今天已完成' : ''}`;
    content.append(title, detail, meta);
    const actions = document.createElement('div');
    actions.className = 'hub-item__actions';
    if (habit.source?.messageId || habit.source?.evidence) {
      actions.append(miniAction('查看原话', '回到习惯来源消息', () => locateOriginalSource(habit.source)));
    }
    if (habit.active && habit.dueToday) {
      actions.append(miniAction(habit.completedToday ? '撤销一次' : '今天打卡', '更新今天的完成次数', async () => {
        continuityState = await api.checkInHabit(habit.id, { undo: habit.completedToday });
        renderSharedLife();
      }));
    }
    actions.append(
      miniAction(habit.active ? '暂停' : '恢复', habit.active ? '暂停追踪与主动询问' : '恢复追踪', async () => {
        continuityState = await api.updateHabit(habit.id, { active: !habit.active });
        renderSharedLife();
      }),
      miniAction('编辑', '修改名称、目标或提醒时间', async () => {
        const values = await openInputDialog({
          title: '编辑习惯',
          description: '调整习惯名称与每期目标次数。',
          fields: [
            { name: 'title', label: '习惯名称', value: habit.title, maxLength: 120 },
            { name: 'targetPerPeriod', label: '每期目标次数', value: String(habit.targetPerPeriod), type: 'number', min: 1, max: 999, step: 1 }
          ]
        });
        if (!values) return;
        continuityState = await api.updateHabit(habit.id, { title: values.title, targetPerPeriod: Number(values.targetPerPeriod) });
        renderSharedLife();
      }),
      miniAction('删除', '删除习惯与打卡记录', async () => {
        if (!window.confirm(`确定删除习惯“${habit.title}”吗？`)) return;
        continuityState = await api.deleteHabit(habit.id);
        renderSharedLife();
      }, true)
    );
    article.append(content, actions);
    habitsList.appendChild(article);
  }

  for (const review of reviews) {
    const memory = review.fact;
    const article = document.createElement('article');
    article.className = 'hub-item';
    const content = document.createElement('div');
    content.className = 'hub-item__content';
    const title = document.createElement('strong');
    title.textContent = memory.text;
    const reason = document.createElement('p');
    reason.textContent = review.reason;
    const meta = document.createElement('small');
    meta.textContent = `${MEMORY_CATEGORY_LABELS[memory.category] || '其他'} · 可信度 ${Math.round((Number(memory.confidence) || 0) * 100)}% · ${memory.updatedAt ? memoryDate(memory.updatedAt) : '时间未知'}`;
    content.append(title, reason, meta);
    const actions = document.createElement('div');
    actions.className = 'hub-item__actions';
    if (memory.sourceMessageId || memory.evidence) {
      actions.append(miniAction('查看原话', '回到这条记忆的来源', () => locateOriginalSource({
        sessionId: memory.sourceSessionId, messageId: memory.sourceMessageId, evidence: memory.evidence
      })));
    }
    actions.append(
      miniAction('确认正确', '提高可信度并刷新确认时间', async () => {
        memories = await api.correctMemory(memory.id, 'confirm', {});
        continuityState = await api.getContinuity();
        renderMemories();
        renderSharedLife();
      }),
      miniAction('修正', '用当前正确说法替换', async () => {
        const values = await openInputDialog({
          title: '修正长期记忆',
          description: '请写下这件事现在准确的说法。',
          fields: [{ name: 'text', label: '正确内容', value: memory.text, type: 'textarea', maxLength: 360 }]
        });
        if (!values || values.text === memory.text) return;
        memories = await api.correctMemory(memory.id, 'update', { text: values.text });
        continuityState = await api.getContinuity();
        renderMemories();
        renderSharedLife();
      }),
      miniAction('误会', '删除并阻止相同错误再次写入', async () => {
        if (!window.confirm('确定把这条记忆标记为误会吗？')) return;
        memories = await api.correctMemory(memory.id, 'reject', {});
        continuityState = await api.getContinuity();
        renderMemories();
        renderSharedLife();
      }, true)
    );
    article.append(content, actions);
    reviewList.appendChild(article);
  }
}

async function runContinuitySearch() {
  const query = continuitySearchInput.value.trim();
  if (!query) {
    continuitySearchList.innerHTML = '';
    continuitySearchEmpty.classList.remove('memory-empty--hidden');
    continuitySearchSummary.textContent = '输入关键词即可搜索全部本地生活记录。';
    continuitySearchInput.focus();
    return;
  }
  runContinuitySearchButton.disabled = true;
  try {
    const results = await api.searchContinuity({ query, type: continuitySearchType.value, limit: 80 });
    continuitySearchList.innerHTML = '';
    continuitySearchEmpty.classList.toggle('memory-empty--hidden', results.length > 0);
    continuitySearchEmpty.textContent = results.length ? '' : '没有找到相关内容。可以换一个更具体的关键词。';
    continuitySearchSummary.textContent = `在本机找到 ${results.length} 条结果。`;
    for (const result of results) {
      const article = document.createElement('article');
      article.className = 'hub-item';
      const content = document.createElement('div');
      content.className = 'hub-item__content';
      const title = document.createElement('strong');
      title.textContent = `${CONTINUITY_TYPE_LABELS[result.type] || result.type} · ${result.title}`;
      const snippet = document.createElement('p');
      snippet.textContent = result.snippet || '无补充内容';
      const meta = document.createElement('small');
      meta.textContent = `${result.updatedAt ? sharedLifeDate(result.updatedAt) : '时间未知'} · 匹配度 ${Math.round(result.score || 0)}`;
      content.append(title, snippet, meta);
      const actions = document.createElement('div');
      actions.className = 'hub-item__actions';
      if (result.source?.messageId || result.source?.evidence) {
        actions.append(miniAction('查看原处', '定位到原始聊天消息', () => locateOriginalSource(result.source)));
      }
      if (result.type === 'project') actions.append(miniAction('打开项目', '切换到项目页', () => selectSharedLifeTab('projects')));
      if (result.type === 'habit') actions.append(miniAction('打开习惯', '切换到习惯页', () => selectSharedLifeTab('habits')));
      article.append(content, actions);
      continuitySearchList.appendChild(article);
    }
  } catch (error) {
    showNotice(errorText(error));
  } finally {
    runContinuitySearchButton.disabled = false;
  }
}

async function addManualProject() {
  const title = projectTitleInput.value.trim();
  if (!title) return projectTitleInput.focus();
  addProjectButton.disabled = true;
  try {
    continuityState = await api.addProject({
      title,
      outcome: projectOutcomeInput.value.trim(),
      targetAt: projectTargetInput.value ? new Date(projectTargetInput.value).toISOString() : '',
      priority: Number(projectPrioritySelect.value),
      status: 'active'
    });
    projectTitleInput.value = '';
    projectOutcomeInput.value = '';
    projectTargetInput.value = '';
    renderSharedLife();
    showNotice(`项目“${title}”已经建立。`);
  } catch (error) {
    showNotice(errorText(error));
  } finally {
    addProjectButton.disabled = false;
  }
}

async function addManualHabit() {
  const title = habitTitleInput.value.trim();
  if (!title) return habitTitleInput.focus();
  addHabitButton.disabled = true;
  try {
    continuityState = await api.addHabit({
      title,
      frequency: habitFrequencySelect.value,
      targetPerPeriod: Number(habitTargetInput.value),
      reminderTime: habitReminderTimeInput.value,
      active: true
    });
    habitTitleInput.value = '';
    habitTargetInput.value = '1';
    habitReminderTimeInput.value = '';
    renderSharedLife();
    showNotice(`习惯“${title}”已经开始追踪。`);
  } catch (error) {
    showNotice(errorText(error));
  } finally {
    addHabitButton.disabled = false;
  }
}

function renderSharedLife() {
  const world = lifeHubState?.world || sharedLifeState?.world || {};
  const episodes = Array.isArray(sharedLifeState?.episodes) ? sharedLifeState.episodes : [];
  const topics = Array.isArray(sharedLifeState?.topics) ? sharedLifeState.topics : [];
  const timeline = Array.isArray(lifeHubState?.timeline) ? lifeHubState.timeline : [];
  const people = Array.isArray(lifeHubState?.people) ? lifeHubState.people : [];
  const continuitySummary = continuityState?.summary || {};
  const openTopics = topics.filter((topic) => ['active', 'waiting'].includes(topic.status));
  worldLocation.textContent = world.location || '现实生活中';
  worldActivity.textContent = world.currentLabel || '正在过自己的生活';
  worldDetail.textContent = world.detail || '';
  const nextTime = world.nextAt ? sharedLifeDate(world.nextAt).split(' ').at(-1) : '';
  worldNext.textContent = world.nextLabel ? `${nextTime ? `${nextTime} · ` : ''}${world.nextLabel}` : '暂时没有安排';
  sharedLifeSummary.textContent = `${timeline.length} 条时间线 · ${continuitySummary.activeProjects || 0} 个项目 · ${continuityState.habits?.filter((item) => item.active).length || 0} 个习惯 · ${continuitySummary.reviewItems || 0} 条待核验记忆。`;
  episodesEmpty.classList.toggle('memory-empty--hidden', episodes.length > 0);
  topicsEmpty.classList.toggle('memory-empty--hidden', topics.length > 0);
  episodesList.innerHTML = '';
  topicsList.innerHTML = '';
  renderLifeHubCollections();
  renderContinuityCollections();

  for (const episode of episodes) {
    const article = document.createElement('article');
    article.className = `episode-item${episode.pinned ? ' episode-item--pinned' : ''}`;
    const marker = document.createElement('span');
    marker.className = `episode-item__marker episode-item__marker--${episode.emotion || 'neutral'}`;
    const content = document.createElement('div');
    content.className = 'episode-item__content';
    const title = document.createElement('strong');
    title.textContent = episode.title;
    const summary = document.createElement('p');
    summary.textContent = episode.summary;
    const meta = document.createElement('small');
    meta.textContent = `${sharedLifeDate(episode.sourceCreatedAt || episode.createdAt)} · ${EPISODE_CATEGORY_LABELS[episode.category] || '共同回忆'} · 重要度 ${episode.importance || 1}/5`;
    if (episode.evidence) article.title = `你的原话：${episode.evidence}`;
    content.append(title, summary, meta);
    const actions = document.createElement('div');
    actions.className = 'episode-item__actions';
    if (episode.sourceMessageId || episode.evidence) {
      actions.append(miniAction('查看原话', '回到记录这段回忆的历史消息', () => locateOriginalSource({
        sessionId: episode.sourceSessionId,
        messageId: episode.sourceMessageId,
        evidence: episode.evidence
      })));
    }
    actions.append(
      miniAction(episode.pinned ? '★' : '☆', episode.pinned ? '取消置顶' : '设为重要回忆', async () => {
        sharedLifeState = await api.updateEpisode(episode.id, { pinned: !episode.pinned });
        renderSharedLife();
      }),
      miniAction('修正', '修正这段共同回忆的描述', async () => {
        const values = await openInputDialog({
          title: '修正共同回忆',
          description: '修改后的描述会替换当前记录。',
          fields: [{ name: 'summary', label: '回忆描述', value: episode.summary, type: 'textarea', maxLength: 1200 }]
        });
        if (!values || values.summary === episode.summary) return;
        sharedLifeState = await api.updateEpisode(episode.id, { summary: values.summary });
        renderSharedLife();
      }),
      miniAction('删除', '删除这段共同回忆', async () => {
        if (!window.confirm(`确定删除“${episode.title}”吗？`)) return;
        sharedLifeState = await api.deleteEpisode(episode.id);
        renderSharedLife();
      }, true)
    );
    article.append(marker, content, actions);
    episodesList.appendChild(article);
  }

  for (const topic of topics) {
    const article = document.createElement('article');
    article.className = 'topic-item';
    const status = document.createElement('span');
    status.className = 'topic-status';
    status.textContent = TOPIC_STATUS_LABELS[topic.status] || topic.status;
    const content = document.createElement('div');
    content.className = 'topic-item__content';
    const title = document.createElement('strong');
    title.textContent = topic.title;
    const summary = document.createElement('p');
    summary.textContent = topic.pendingQuestion
      ? `${topic.summary}　等待回答：${topic.pendingQuestion}`
      : topic.summary;
    const meta = document.createElement('small');
    meta.textContent = `最近更新：${sharedLifeDate(topic.updatedAt)}`;
    content.append(title, summary, meta);
    const actions = document.createElement('div');
    actions.className = 'topic-item__actions';
    if (['active', 'waiting'].includes(topic.status)) {
      actions.append(
        miniAction('完成', '标记为已经结束', async () => {
          sharedLifeState = await api.setTopicStatus(topic.id, 'resolved');
          renderSharedLife();
        }),
        miniAction('暂停', '暂时不要主动追问', async () => {
          sharedLifeState = await api.setTopicStatus(topic.id, 'paused');
          renderSharedLife();
        })
      );
    } else {
      actions.append(miniAction('重启', '重新开始关注这个话题', async () => {
        sharedLifeState = await api.setTopicStatus(topic.id, 'active');
        renderSharedLife();
      }));
    }
    actions.append(miniAction('删除', '彻底删除这个话题', async () => {
      if (!window.confirm(`确定删除话题“${topic.title}”吗？`)) return;
      sharedLifeState = await api.deleteTopic(topic.id);
      renderSharedLife();
    }, true));
    article.append(status, content, actions);
    topicsList.appendChild(article);
  }
  renderCompanionWorkspace();
}

function selectSharedLifeTab(tab = 'timeline') {
  const entries = [
    ['timeline', timelineTab, timelinePanel],
    ['search', searchTab, searchPanel],
    ['projects', projectsTab, projectsPanel],
    ['habits', habitsTab, habitsPanel],
    ['review', reviewTab, reviewPanel],
    ['people', peopleTab, peoplePanel],
    ['digests', digestsTab, digestsPanel],
    ['episodes', episodesTab, episodesPanel],
    ['topics', topicsTab, topicsPanel],
    ['maintenance', maintenanceTab, maintenancePanel]
  ];
  for (const [name, button, panel] of entries) {
    const active = name === tab;
    button.setAttribute('aria-selected', String(active));
    button.setAttribute('aria-controls', panel.id);
    button.tabIndex = active ? 0 : -1;
    panel.setAttribute('role', 'tabpanel');
    panel.setAttribute('aria-labelledby', button.id);
    button.classList.toggle('shared-life-tab--active', active);
    panel.classList.toggle('shared-life-panel--hidden', !active);
  }
}

async function refreshSharedLife() {
  try {
    [sharedLifeState, lifeHubState, continuityState] = await Promise.all([
      api.getSharedLife(), api.getLifeHub(), api.getContinuity()
    ]);
    renderSharedLife();
  } catch (error) {
    showNotice(errorText(error));
  }
}

async function rebuildSharedLifeFromHistory() {
  if (!window.confirm('将重新扫描历史对话，在本机补全共同事件、人物关系、统一时间线和每日/每周整理。不会额外调用 API，也不会先删除已有内容。继续吗？')) return;
  rebuildSharedLifeButton.disabled = true;
  try {
    const [sharedResult, hubResult] = await Promise.all([api.rebuildSharedLife(), api.rebuildLifeHub()]);
    sharedLifeState = sharedResult?.state || sharedLifeState;
    lifeHubState = hubResult?.state || lifeHubState;
    continuityState = await api.getContinuity();
    renderSharedLife();
    showNotice(`生活中枢整理完成：扫描 ${hubResult?.stats?.messages || 0} 条用户消息，现有 ${hubResult?.stats?.timeline || 0} 条时间线和 ${lifeHubState.people?.length || 0} 个人物关系。`);
  } catch (error) {
    showNotice(errorText(error));
  } finally {
    rebuildSharedLifeButton.disabled = false;
  }
}

async function addManualPerson() {
  const name = personNameInput.value.trim();
  const relation = personRelationInput.value.trim();
  if (!name || !relation) {
    showNotice('请把人物姓名和与你的关系都写上。');
    (name ? personRelationInput : personNameInput).focus();
    return;
  }
  addPersonButton.disabled = true;
  try {
    lifeHubState = await api.addPerson({ name, relation, notes: personNotesInput.value.trim() });
    personNameInput.value = '';
    personRelationInput.value = '';
    personNotesInput.value = '';
    renderSharedLife();
    showNotice(`已经记住“${name}”与你的关系。`);
  } catch (error) {
    showNotice(errorText(error));
  } finally {
    addPersonButton.disabled = false;
  }
}

async function refreshDatabaseHealth() {
  checkDatabaseButton.disabled = true;
  try {
    const health = await api.checkDatabase();
    lifeHubState = { ...lifeHubState, health };
    renderDatabaseHealth(health);
    showNotice(health.status === 'healthy' ? '数据库检查完成，没有发现结构错误。' : '数据库检查完成，请查看体检详情。');
  } catch (error) {
    showNotice(errorText(error));
  } finally {
    checkDatabaseButton.disabled = false;
  }
}

async function createFullBackup() {
  createBackupButton.disabled = true;
  try {
    const result = await api.createBackup();
    if (!result?.canceled) showNotice(`完整备份已保存：${result.name}`);
  } catch (error) {
    showNotice(errorText(error));
  } finally {
    createBackupButton.disabled = false;
  }
}

async function exportPortableData() {
  exportDataButton.disabled = true;
  try {
    const result = await api.exportData();
    if (!result?.canceled) showNotice(`个人数据已导出：${result.name}（不含 API Key）`);
  } catch (error) {
    showNotice(errorText(error));
  } finally {
    exportDataButton.disabled = false;
  }
}

async function restoreFullBackup() {
  if (!window.confirm('恢复会替换备份覆盖的聊天、记忆、设置、知识索引、Work 记录和自定义图片。知识资料的原始文件仅保留路径引用。Mai 会先创建包含当前数据的恢复前备份。继续吗？')) return;
  restoreBackupButton.disabled = true;
  try {
    const result = await api.restoreBackup();
    if (result?.canceled) return;
    if (result?.writeProtectionActive) {
      showNotice(result.message || '备份恢复失败，Mai 已暂停本地数据写入。请重新启动以重试事务恢复。');
      return;
    }
    setConnection(result.config);
    memories = result.memories || [];
    memoryDiagnostics = result.diagnostics || memoryDiagnostics;
    lifeHubState = result.hub || lifeHubState;
    continuityState = result.continuity || continuityState;
    applyChatState(await api.getChatState());
    [sharedLifeState, lifeState, momentsState] = await Promise.all([
      api.getSharedLife(), api.getLifeState(), api.getMomentsState()
    ]);
    await refreshWorkArchive();
    renderMemories();
    renderSharedLife();
    renderLifeState();
    renderMoments();
    const notes = [];
    if (result.missingResources?.length) notes.push(`备份缺少：${result.missingResources.join('、')}`);
    if (result.unavailableKnowledgeSources?.length) notes.push(`${result.unavailableKnowledgeSources.length} 个知识资料源路径当前不可访问，已保留备份中的索引内容`);
    if (result.cleanupWarnings?.length) notes.push('恢复事务清理将在下次启动时继续');
    showNotice(`完整备份已恢复；恢复前的数据也已自动备份。${notes.length ? ` ${notes.join('；')}。` : ''}`);
  } catch (error) {
    showNotice(errorText(error));
  } finally {
    restoreBackupButton.disabled = false;
  }
}

async function repairLocalDatabase() {
  if (!window.confirm('修复会重新规范化本地数据并重建人物、时间线和摘要；开始前会自动备份。继续吗？')) return;
  repairDatabaseButton.disabled = true;
  try {
    const result = await api.repairDatabase();
    lifeHubState = result.hub || { ...lifeHubState, health: result.after };
    renderSharedLife();
    showNotice(result.after?.status === 'healthy' ? '数据库修复完成，现在状态良好。' : '数据库已完成整理，请查看剩余提醒。');
  } catch (error) {
    showNotice(errorText(error));
  } finally {
    repairDatabaseButton.disabled = false;
  }
}

function memoryDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleDateString('zh-CN');
}

const MEMORY_CATEGORY_LABELS = {
  identity: '身份资料',
  preference: '喜好',
  relationship: '关系与称呼',
  goal: '长期目标',
  routine: '习惯',
  experience: '重要经历',
  boundary: '边界',
  other: '其他'
};

const MEMORY_TEMPORAL_LABELS = {
  historical: '过去',
  current: '当前',
  future: '未来',
  uncertain: '时间待确认'
};

function renderMemories() {
  memoryList.innerHTML = '';
  const factLimit = memoryDiagnostics?.maxStoredFacts || 10000;
  const contextLimit = memoryDiagnostics?.maxMemoryFactsPerRequest || 320;
  const modelContext = memoryDiagnostics?.contextWindowTokens === 1000000 ? '100 万 token' : '大上下文';
  memorySummary.textContent = memories.length
    ? `共 ${memories.length}/${factLimit} 条长期记忆；模型上下文 ${modelContext}，每轮按话题最多召回 ${contextLimit} 条。`
    : `长期记忆只保存在这台电脑上，最多可保存 ${factLimit} 条；可从历史对话重新提取。`;
  memoryEmpty.classList.toggle('memory-empty--hidden', memories.length > 0);
  clearMemoryButton.disabled = memories.length === 0;

  for (const memory of memories) {
    const item = document.createElement('article');
    item.className = `memory-item${memory.pinned ? ' memory-item--pinned' : ''}`;
    const content = document.createElement('div');
    content.className = 'memory-item__content';
    const text = document.createElement('p');
    text.textContent = memory.text;
    const meta = document.createElement('small');
    const confidence = Math.round(Math.max(0, Math.min(1, Number(memory.confidence) || 0)) * 100);
    const sourceLabel = memory.source === 'manual' ? '手动确认' : `聊天提取 · 可信度 ${confidence}%`;
    const temporalLabel = MEMORY_TEMPORAL_LABELS[memory.temporalStatus] || '';
    meta.textContent = `${memory.pinned ? '核心记忆 · ' : ''}${MEMORY_CATEGORY_LABELS[memory.category] || '其他'}${temporalLabel ? ` · ${temporalLabel}` : ''} · 重要度 ${memory.importance || 1}/5 · ${sourceLabel}${memory.confirmationCount > 1 ? ` · 确认 ${memory.confirmationCount} 次` : ''}${memory.updatedAt ? ` · ${memoryDate(memory.updatedAt)}` : ''}`;
    if (memory.evidence) {
      item.title = `用户原话：${memory.evidence}`;
    }
    content.append(text, meta);
    if (memory.cause || memory.effect) {
      const causal = document.createElement('small');
      causal.className = 'memory-item__causal';
      causal.textContent = [memory.cause ? `原因：${memory.cause}` : '', memory.effect ? `结果：${memory.effect}` : ''].filter(Boolean).join(' · ');
      content.appendChild(causal);
    }
    const correctionActions = document.createElement('div');
    correctionActions.className = 'memory-correction-actions';
    if (memory.sourceMessageId || memory.evidence) {
      correctionActions.append(miniAction('查看原话', '回到产生这条记忆的历史消息', () => locateOriginalSource({
        sessionId: memory.sourceSessionId,
        messageId: memory.sourceMessageId,
        evidence: memory.evidence
      })));
    }
    if (memory.source !== 'manual' || confidence < 100) {
      correctionActions.append(miniAction('✓ 正确', '确认这条记忆真实有效', async () => {
        memories = await api.correctMemory(memory.id, 'confirm', {});
        renderMemories();
      }));
    }
    correctionActions.append(
      miniAction('修正', '告诉麻衣这件事现在的正确说法', async () => {
        const values = await openInputDialog({
          title: '修正长期记忆',
          description: '请写下这件事现在准确的说法。',
          fields: [{ name: 'text', label: '正确内容', value: memory.text, type: 'textarea', maxLength: 360 }]
        });
        if (!values || values.text === memory.text) return;
        memories = await api.correctMemory(memory.id, 'update', { text: values.text });
        renderMemories();
      }),
      miniAction('这是误会', '删除并禁止再次自动记住同一错误', async () => {
        if (!window.confirm('确定这是麻衣的误会吗？这条记忆会被删除，并阻止相同错误再次被自动写入。')) return;
        memories = await api.correctMemory(memory.id, 'reject', {});
        renderMemories();
        showNotice('已经记下这是误会，以后不会再把同一内容当成事实。');
      }, true)
    );
    content.appendChild(correctionActions);
    const actions = document.createElement('div');
    actions.className = 'memory-item__actions';
    const pinButton = document.createElement('button');
    pinButton.className = `memory-pin${memory.pinned ? ' memory-pin--active' : ''}`;
    pinButton.type = 'button';
    pinButton.textContent = memory.pinned ? '★' : '☆';
    pinButton.title = memory.pinned ? '取消核心记忆' : '设为核心记忆';
    pinButton.addEventListener('click', async () => {
      pinButton.disabled = true;
      try {
        memories = await api.updateMemory(memory.id, {
          text: memory.text,
          key: memory.key,
          category: memory.category,
          importance: memory.importance,
          pinned: !memory.pinned
        });
        renderMemories();
      } catch (error) {
        pinButton.disabled = false;
        showNotice(errorText(error));
      }
    });
    const deleteButton = document.createElement('button');
    deleteButton.className = 'memory-delete';
    deleteButton.type = 'button';
    deleteButton.textContent = '×';
    deleteButton.title = '删除这条记忆';
    deleteButton.addEventListener('click', async () => {
      deleteButton.disabled = true;
      try {
        memories = await api.deleteMemory(memory.id);
        renderMemories();
      } catch (error) {
        showNotice(errorText(error));
      }
    });
    actions.append(pinButton, deleteButton);
    item.append(content, actions);
    memoryList.appendChild(item);
  }
  renderCompanionContext();
}

async function addManualMemory() {
  const text = memoryTextInput.value.trim();
  if (!text) {
    memoryTextInput.focus();
    return;
  }
  addMemoryButton.disabled = true;
  try {
    memories = await api.addMemory({
      text,
      category: memoryCategorySelect.value,
      importance: Number(memoryImportanceSelect.value)
    });
    memoryTextInput.value = '';
    renderMemories();
  } catch (error) {
    showNotice(errorText(error));
  } finally {
    addMemoryButton.disabled = false;
  }
}

async function refreshMemories(isCurrent = () => true) {
  try {
    const [nextMemories, nextDiagnostics] = await Promise.all([
      api.getMemories(),
      api.getMemoryDiagnostics()
    ]);
    if (chatTurnCoordinator.getState().disposed || !isCurrent()) return false;
    memories = nextMemories;
    memoryDiagnostics = nextDiagnostics;
    renderMemories();
  } catch (error) {
    if (!chatTurnCoordinator.getState().disposed && isCurrent()) showNotice(errorText(error));
  }
}

async function rebuildMemoriesFromHistory() {
  if (!window.confirm('将重新扫描已保留的历史对话，只从你的原话中提取可验证事实。现有记忆不会被清空，冲突内容会保留修订记录。继续吗？')) {
    return;
  }
  rebuildMemoryButton.disabled = true;
  try {
    const result = await api.rebuildMemories();
    memories = Array.isArray(result?.memories) ? result.memories : memories;
    memoryDiagnostics = result?.diagnostics || memoryDiagnostics;
    renderMemories();
    const stats = result?.stats || {};
    showNotice(`历史记忆修复完成：扫描 ${stats.messages || 0} 条用户消息，新增 ${stats.added || 0} 条，更新 ${stats.updated || 0} 条。`);
  } catch (error) {
    showNotice(errorText(error));
  } finally {
    rebuildMemoryButton.disabled = false;
  }
}

async function clearAllMemory() {
  if (!window.confirm('确定仅清空全部长期记忆吗？历史对话会保留，此操作无法撤销。')) {
    return;
  }
  clearMemoryButton.disabled = true;
  try {
    await api.clearMemory();
    memories = [];
    renderMemories();
    showNotice('长期记忆已清空，历史对话和当前上下文仍然保留。');
  } catch (error) {
    showNotice(errorText(error));
  } finally {
    clearMemoryButton.disabled = memories.length === 0;
  }
}

function loadHistory(history, position) {
  if (!Array.isArray(history) || history.length === 0) {
    showWelcomeMessage();
    return;
  }
  globalThis.window?.maiPresentation?.beginHistory();
  messagesElement.innerHTML = '';
  conversation = history
    .filter((message) => ['user', 'assistant'].includes(message.role) && message.content)
    .map((message) => ({ role: message.role, content: message.content }))
    .slice(-MAX_RENDER_CONTEXT_MESSAGES);
  const rows = history.filter(message => ['user', 'assistant'].includes(message.role) && message.content);
  function draw(index, parent) {
    const message = rows[index];
    return addMessage(message.role, message.content, {
      history: true, proactive: message.proactive === true, createdAt: message.createdAt,
      messageId: message.id, index, parent, previousAt: rows[index - 1]?.createdAt
    });
  }
  if (rows.length <= 96) {
    rows.forEach((_, index) => draw(index));
    globalThis.window?.maiPresentation?.endHistory(position);
  } else {
    const focus = position?.targetId ? rows.findIndex(row => row.id === position.targetId)
      : position?.follow === false ? position.anchor?.index : -1;
    let lo = Math.max(0, Math.min(rows.length - 48, focus >= 0 ? focus - 20 : rows.length - 48));
    let hi = lo + 48;
    function batch(start, end) {
      const fragment = document.createDocumentFragment();
      for (let i = start; i < end; i++) draw(i, fragment);
      return fragment;
    }
    messagesElement.append(batch(lo, hi));
    const first = messagesElement.firstElementChild;
    let top = position?.top || 0;
    if (position?.anchor && position.follow === false) {
      const row = messagesElement.querySelector('[data-history-index="' + position.anchor.index + '"]');
      if (row) top = messagesElement.scrollTop + row.getBoundingClientRect().top - messagesElement.getBoundingClientRect().top - position.anchor.offset;
    }
    window.maiPresentation?.endHistory({ ...position, top });
    function fill() {
      if (!first.isConnected) return;
      const follow = window.maiPresentation?.isFollowing();
      const anchor = messagesElement.firstElementChild;
      const before = anchor.getBoundingClientRect().top;
      if (lo > 0) {
        const start = Math.max(0, lo - 24);
        anchor.before(batch(start, lo));
        lo = start;
      } else if (hi < rows.length) {
        const end = Math.min(rows.length, hi + 24);
        messagesElement.querySelector('[data-history-index="' + (hi - 1) + '"]').after(batch(hi, end));
        hi = end;
      }
      if (!follow) messagesElement.scrollTop += anchor.getBoundingClientRect().top - before;
      if (lo > 0 || hi < rows.length) requestAnimationFrame(fill);
    }
    requestAnimationFrame(fill);
  }
  const latestAssistant = history.slice().reverse().find((message) => message.role === 'assistant');
  if (latestAssistant) {
    setMood(latestAssistant);
  }
}

composer.addEventListener('submit', (event) => {
  event.preventDefault();
  if (chatTurnCoordinator.getState().activeTurnToken) cancelChatUiTurn();
  else sendMessage();
});
attachFileButton.addEventListener('click', selectChatAttachment);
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
sharedLifeButton.addEventListener('click', async () => { await openSharedLife(); selectSharedLifeTab('projects'); });
document.querySelector('.chat-header').addEventListener('click', event => {
  if (event.target.closest('button') && !momentsButton.contains(event.target)) {
    momentsOverlay.classList.add('overlay--hidden');
  }
}, true);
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
  if (event.key === 'Escape' && chatApp.classList.contains('small-sidebar-open')) {
    chatApp.classList.remove('small-sidebar-open');
    workspaceSidebarToggle.setAttribute('aria-expanded', 'false');
    workspaceSidebarToggle.focus();
  }
});
contextOpenPlans.addEventListener('click', async () => { await openSharedLife(); selectSharedLifeTab('projects'); });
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
doneSharedLifeButton.addEventListener('click', closeSharedLife);
closeLifeButton.addEventListener('click', closeLife);
doneLifeButton.addEventListener('click', closeLife);
closeMomentsButton.addEventListener('click', closeMoments);
for (const [overlay, close] of [[avatarPickerOverlay, closeAvatarPicker], [settingsOverlay, closeSettings], [memoryOverlay, closeMemory], [sharedLifeOverlay, closeSharedLife], [lifeOverlay, closeLife], [momentsOverlay, closeMoments]]) overlay.addEventListener('pointerdown', (event) => { if (event.target === overlay) close(); });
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
  if (event.key !== 'Escape') return;
  if (!inputDialogOverlay.classList.contains('input-dialog-overlay--hidden')) closeInputDialog(null);
  else if (!conversationContextMenu.classList.contains('conversation-context-menu--hidden')) closeConversationContextMenu();
  else if (!avatarPickerOverlay.classList.contains('overlay--hidden')) closeAvatarPicker();
  else if (!settingsOverlay.classList.contains('overlay--hidden')) closeSettings();
  else if (!memoryOverlay.classList.contains('overlay--hidden')) closeMemory();
  else if (!sharedLifeOverlay.classList.contains('overlay--hidden')) closeSharedLife();
  else if (!lifeOverlay.classList.contains('overlay--hidden')) closeLife();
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
  const tabs = [...timelineTab.parentElement.querySelectorAll('[role="tab"]')];
  const current = tabs.indexOf(event.target);
  const step = {ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1}[event.key];
  if (current < 0 || (!step && !['Home','End'].includes(event.key))) return;
  event.preventDefault();
  const next = event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1 : (current + step + tabs.length) % tabs.length;
  selectSharedLifeTab(tabs[next].id.replace(/-tab$/, ''));
  tabs[next].focus();
});
selectSharedLifeTab();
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
  if (!chatTurnCoordinator.getState().disposed) showNotice(errorText(error));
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

document.getElementById('empty-life-add').addEventListener('click', () => lifeTitleInput.focus());
document.getElementById('empty-memory-add').addEventListener('click', () => memoryTextInput.focus());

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
