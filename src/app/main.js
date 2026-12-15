// Electron 主进程入口：组合窗口、数据存储、聊天与只读 Work 归档，并注册 IPC。
// 本文件还承载跨领域编排；会话、模型协议和文件访问规则由对应模块负责。
const {
  app,
  BrowserWindow,
  dialog,
  ipcMain: rawIpcMain,
  Menu,
  nativeImage,
  powerMonitor,
  screen,
  shell,
  Tray
} = require('electron');
const {
  createSmokeDiagnostics,
  rendererSmokeMode
} = require('../diagnostics/smoke-diagnostics');
const { runtimeDiagnostics, instrumentIpc } = require('../diagnostics/runtime-diagnostics');
const { registerDiagnosticsIpc } = require('../diagnostics/diagnostics-ipc');
const { registerPetWardrobeIpc } = require('../pet/pet-wardrobe');
const ipcMain = instrumentIpc(rawIpcMain);
const { PET_ACTIONS, PET_EMOTIONS, MAX_MEMORY_CANDIDATES_PER_REPLY, MAX_EPISODE_CANDIDATES_PER_REPLY, inferActionFromText, inspectStructuredReply, parseStructuredReply } = require('../chat/reply');
const { createWindowPosition } = require('./window-position');
const { MAX_CONTACT_COUNT } = require('../settings/chat-settings');
const { createBackupExport } = require('../persistence/backup-export');
const { restoreBackupFile } = require('../persistence/backup-restore');
const { rebuildLifeHubFromHistory } = require('../life/life-hub-rebuild');
const { createCustomResources } = require('../pet/custom-resources');
const { createKnowledgeStore } = require('../knowledge/knowledge-store');
const { createKnowledgeRefresh } = require('../knowledge/knowledge-refresh');
const { createPromptAdapter } = require('../chat/prompt-adapter');
const { createSettingsStore } = require('../settings/settings-store');
const { registerKnowledgeIpc } = require('../knowledge/knowledge-ipc');
const { createMemoryViews } = require('../memory/memory-views');
const { registerChatIpc } = require('../chat/chat-ipc');
const { createMemoryStore } = require('../persistence/memory-store');
const { createSharedLifeService } = require('../life/shared-life-service');
const { registerMemoryIpc } = require('../memory/memory-ipc');
const { registerPlanningIpc } = require('../life/planning-ipc');
const { createCompanionTurn } = require('../chat/companion-turn');
const { registerSharedLifeIpc } = require('../life/shared-life-ipc');
const { createAssistantService } = require('../life/assistant-service');
const { registerCompanionIpc } = require('../life/companion-ipc');
const { createReminderService } = require('../life/reminder-service');
const { createCompanionPreferences } = require('../settings/companion-preferences');
const { registerPetIpc } = require('../pet/pet-ipc');
const { registerAppearanceIpc } = require('../settings/appearance-ipc');
const { registerConnectionIpc } = require('../settings/connection-ipc');
const { createSessionService } = require('../chat/session-service');
const fs = require('fs');
const path = require('path');
const {
  weatherDescription
} = require('../life/intelligence');
const {
  estimateTokenCount,
  trimMessagesToTokenBudget,
} = require('../memory/context-engine');
const {
  extractExplicitMemoryCandidates
} = require('../memory/memory-extractor');
const {
  createBackupBundle,
  inspectDatabase
} = require('../persistence/backup-engine');
const { recoverInterruptedFileSetTransaction } = require('../persistence/file-set-transaction');
const { initializeStorage } = require('../persistence/storage');
const { ChatService } = require('../chat/chat-service');
const { createChatRequestLifecycle } = require('../chat/chat-request-lifecycle');
const { createChatTurnStateWriter } = require('../chat/chat-turn-state');
const { ChatRequestService } = require('../chat/chat-request-service');
const { createChatPromptContext } = require('../chat/chat-prompt-context');
const { createChatRealityContext } = require('../chat/chat-reality-context');
const { createLlmCacheDiagnosticLogger } = require('../diagnostics/llm-cache-diagnostics');
const { ModelGateway } = require('../model/model-gateway');
const { ModelProviderRegistry } = require('../model/model-provider-registry');
const { EmbeddedModelProvider } = require('../model/embedded-model-provider');
const { createKnowledgeService } = require('../knowledge/knowledge-service');
const {
  normalizeSession,
  sessionTitleFromMessages
} = require('../chat/session-record');
const {
  MEMORY_CATEGORIES,
  MAX_EPISODES,
  MAX_TOPIC_THREADS,
  MAX_PEOPLE,
  MAX_PROJECTS,
  MAX_HABITS
} = require('../persistence/memory-limits');
const { makeLocalId } = require('../persistence/local-id');
const { normalizeMemoryState } = require('../persistence/memory-schema');
const { createMemoryService } = require('../memory/memory-service');
const { createContactService } = require('../life/contact-service');
const { createPlanningService } = require('../life/planning-service');
const { createMomentsService } = require('../life/moments-service');
const { createWindowManager } = require('./window-manager');
const { showStartupAnimation } = require('./startup-animation');
const { registerAssistantIpc } = require('../life/assistant-ipc');
const { registerTimerIpc } = require('../life/timer-ipc');
const { createPetVisibility } = require('../pet/pet-visibility');
const { createConversationState } = require('../chat/conversation-state');
const { createAutomaticBackupService } = require('../persistence/automatic-backup-service');
const { WorkStore } = require('../archive/work-store');
const { createAttachmentSession } = require('../chat/attachments/attachment-session');
const { registerChatAttachmentIpc } = require('../chat/attachments/workspace-capability-ipc');
const { createDefaultSettings } = require('../settings/default-settings');
const { createInitialMemory } = require('../memory/initial-memory');
const { writeSmokeReport } = require('../diagnostics/smoke-report');
const rendererSmoke = rendererSmokeMode(process.env);
const smokeDiagnostics = createSmokeDiagnostics(process.env);
if (rendererSmoke) {
  // Smoke runs need deterministic software rendering. This must happen before app.whenReady().
  app.disableHardwareAcceleration();
  app.commandLine.appendSwitch('disable-gpu');
  app.commandLine.appendSwitch('disable-gpu-compositing');
  app.commandLine.appendSwitch('in-process-gpu');
  app.commandLine.appendSwitch('no-sandbox');
  smokeDiagnostics?.attachApp(app);
  smokeDiagnostics?.checkpoint('hardware_acceleration_disabled', { rendererSmoke });
}

const storage = initializeStorage(app);
runtimeDiagnostics.initialize({ directory: path.join(storage.userDataDirectory, 'logs', 'runtime') });
runtimeDiagnostics.record('app', 'startup', 'started');
process.on('uncaughtExceptionMonitor', (error) => runtimeDiagnostics.record('app', 'uncaught-exception', 'failed', { error }));
app.on('web-contents-created', (_event, contents) => {
  contents.on('render-process-gone', () => runtimeDiagnostics.record('renderer', 'process-gone', 'failed'));
  contents.on('unresponsive', () => runtimeDiagnostics.record('renderer', 'unresponsive', 'failed'));
});
// Preserve existing console output; the persistent copy deliberately excludes all text and payloads.
for (const level of ['warn', 'error']) {
  const original = console[level].bind(console);
  console[level] = (...args) => {
    runtimeDiagnostics.record('app', `console-${level}`, 'failed', { error: args.find(value => value instanceof Error) });
    original(...args);
  };
}

if (process.env.MAI_EXPECTED_USER_DATA_DIR) {
  const expectedUserData = path.resolve(process.env.MAI_EXPECTED_USER_DATA_DIR);
  if (path.resolve(storage.userDataDirectory) !== expectedUserData) {
    throw new Error(`Isolated smoke userData mismatch: expected ${expectedUserData}, got ${storage.userDataDirectory}`);
  }
}
const productDataWriteProtection = {
  state: 'startup-recovery-pending',
  rollbackError: null,
  userMessage: ''
};
let productDataGeneration = 0;
let weatherSettingsGeneration = 0;
let startupFileSetRecovery = null;
const workStore = new WorkStore({
  filePath: storage.workPath,
  beforeSave: assertProductDataWritable
});

const embeddedProvider = new EmbeddedModelProvider(
  app.isPackaged ? path.join(process.resourcesPath, 'mai-embedded') : path.join(app.getAppPath(), '.mai-embedded'),
  estimateTokenCount
);
app.on('will-quit', () => embeddedProvider.stop());
const modelProviders = new ModelProviderRegistry().register(embeddedProvider);
const modelGateway = new ModelGateway({ registry: modelProviders });

const WINDOW_WIDTH = 260;
const WINDOW_HEIGHT = 270;

const MAX_PROMPT_TOKENS = 900_000;

const MEMORY_CONTEXT_TOKEN_BUDGET = 14_000;
const HISTORICAL_RECALL_TOKEN_BUDGET = 12_000;
const MAX_MEMORY_CONTEXT = 32;
const MAX_CHAT_SESSIONS = 200;
const MAX_MESSAGES_PER_SESSION = 2000;
const MAX_CHAT_MESSAGE_CHARS = 12000;
const MAX_CONTEXT_MESSAGES = 1600;
const MAX_EPISODE_CONTEXT = 12;
const EPISODE_CONTEXT_TOKEN_BUDGET = 10000;
const MAX_TOPIC_CONTEXT = 6;
const KNOWLEDGE_CONTEXT_TOKEN_BUDGET = 30000;

const WEATHER_CACHE_DURATION_MS = 30 * 60 * 1000;
let mainWindow = null;
let chatWindow = null;
const { gateway: chatAttachmentGateway, isChatAttachmentSender } = createAttachmentSession({
  dialog, getChatWindow: () => chatWindow, getActiveSessionId: () => data.memory.activeSessionId
});
let timerWindow = null;
let petPower;
let scenePolicy = { paused: false, limited: false, generating: false };
function updateScenePolicy(change) {
  scenePolicy = { ...scenePolicy, ...change };
  desktopScenes.sync();
  if(mainWindow&&!mainWindow.isDestroyed())mainWindow.webContents.send('living:policy',scenePolicy);
  if (chatWindow && !chatWindow.isDestroyed()) chatWindow.webContents.send('living:policy', scenePolicy);
}
embeddedProvider.events.on('generating', () => updateScenePolicy({ generating: true }));
embeddedProvider.events.on('idle', () => updateScenePolicy({ generating: false }));
let tray = null;
let quitting = false;
const appStartedAt = Date.now();

let chatSendHandler = null;
let llmDiagnosticSequence = 0;

const data = { memory: createInitialMemory(), settings: createDefaultSettings() };

let dataStoresReadyForShutdown = false;

function productDataWritesAllowed() {
  return productDataWriteProtection.state === 'ready';
}

// 持久化入口共享此检查。启动恢复尚未完成或恢复回滚失败时，拒绝写入用户数据。
function assertProductDataWritable() {
  if (productDataWritesAllowed()) return;
  if (productDataWriteProtection.state === 'restore-rollback-failed') {
    throw Object.assign(new Error(productDataWriteProtection.userMessage), {
      code: 'PRODUCT_DATA_WRITE_PROTECTED',
      recoveryJournalPath: productDataWriteProtection.rollbackError?.recoveryJournalPath || ''
    });
  }
  throw Object.assign(new Error('Mai 尚未完成本地恢复事务，当前已暂停产品数据写入。'), {
    code: 'PRODUCT_DATA_RECOVERY_PENDING'
  });
}

function markProductDataRecoveryComplete() {
  productDataWriteProtection.state = 'ready';
  productDataWriteProtection.rollbackError = null;
  productDataWriteProtection.userMessage = '';
}

function stopProductDataSchedulers() {
  chatAttachmentGateway.clear();
  chatRequestLifecycle.cancelAll('restore_rollback_failed');
  stopContactTimers();
  stopMomentTimer();
  stopReminderTimer();
  stopActivityTracking();
  stopKnowledgeRefresh();
}

// 磁盘状态可能只恢复了一部分。暂停写入并停止仍可能修改数据的请求与定时任务。
function freezeProductDataWritesAfterRollbackFailure(error) {
  productDataWriteProtection.state = 'restore-rollback-failed';
  productDataWriteProtection.rollbackError = error;
  const journalName = path.basename(error?.recoveryJournalPath || 'mai-restore-transaction.json');
  productDataWriteProtection.userMessage = `备份恢复失败，自动回滚未能完成。为保护数据，Mai 已暂停所有本地数据写入。请关闭并重新启动 Mai，让启动时重试事务恢复；请不要删除或移动事务日志 ${journalName} 及其原始副本。若重试仍失败，请保留 Mai 数据目录并联系支持。`;
  stopProductDataSchedulers();
  return {
    canceled: false,
    restored: false,
    writeProtectionActive: true,
    message: productDataWriteProtection.userMessage
  };
}

function saveProductDataOnShutdown() {
  if (!dataStoresReadyForShutdown) return { memorySaved: false, knowledgeSaved: false, skipped: true };
  const result = { memorySaved: false, knowledgeSaved: false, skipped: false };
  try {
    saveMemory();
    checkpointMemory();
    result.memorySaved = true;
  } catch (error) {
    result.memoryError = String(error?.code || error?.message || error);
    console.error('Could not save memory during shutdown:', error);
  }
  try {
    saveKnowledge();
    result.knowledgeSaved = true;
  } catch (error) {
    result.knowledgeError = String(error?.code || error?.message || error);
    console.error('Could not save knowledge during shutdown:', error);
  }
  return result;
}
let chatService = null;
let chatRequestService = null;

function settingsPath() {
  return storage.settingsPath;
}

function memoryPath() {
  return storage.memoryPath;
}

function knowledgePath() {
  return path.join(app.getPath('userData'), 'mai-knowledge-index.json');
}

let residence;
function broadcastHome(){
  const snapshot=residence.read();
  for(const win of [chatWindow,mainWindow]){
    if(win&&!win.isDestroyed())win.webContents.send('living:home-state',snapshot);
  }
  desktopScenes.sync();
}
function snapshotUserDataForBackup() {
  return {
    appVersion: app.getVersion(),
    residence:residence?.snapshot(),
    memory: structuredClone(data.memory),
    settings: structuredClone(data.settings),
    knowledge: structuredClone(knowledgeService.state),
    work: workStore.snapshot(),
    resources: snapshotCustomResources()
  };
}

// 准备并验证全部恢复数据，然后备份当前状态并执行多文件提交；提交成功后才切换内存状态。
async function restoreUserBackup() {
  assertProductDataWritable();
  const smokeBackupPath = process.env.MAI_RESTORE_PROTECTION_SMOKE === '1'
    ? String(process.env.MAI_RESTORE_PROTECTION_BACKUP || '')
    : '';
  const result = smokeBackupPath
    ? { canceled: false, filePaths: [smokeBackupPath] }
    : await dialog.showOpenDialog(chatWindow || mainWindow, {
      title: '恢复 Mai Sakurajima 完整备份',
      properties: ['openFile'],
      filters: [{ name: 'Mai Sakurajima 备份', extensions: ['json'] }]
    });
  if (result.canceled || !result.filePaths[0]) return { canceled: true };
  assertProductDataWritable();
  return restoreBackupFile(result.filePaths[0], {
    userDataDirectory: app.getPath('userData'),
    paths: {
      memory: memoryPath(), settings: settingsPath(), knowledge: knowledgePath(),
      work: workStore.filePath, wallpaper: customWallpaperPath(), avatars: customAvatarPaths()
    },
    residence, snapshotUserDataForBackup, normalizeAppearanceSettings,
    beforeCommit() {
      productDataGeneration += 1;
      chatAttachmentGateway.clear();
      chatRequestLifecycle.cancelAll('restore_started');
      checkpointMemory();
      createAutomaticBackup('before-restore');
    },
    setProtectionState: (state) => { productDataWriteProtection.state = state; },
    freezeAfterRollbackFailure: freezeProductDataWritesAfterRollbackFailure,
    adoptState: state=>{adoptRestoredState(state);broadcastHome()},
    refreshViews: refreshAfterRestore
  });
}

function adoptRestoredState({ memory, settings: newSettings, knowledge, work }) {
  data.memory = memory;
  data.settings = newSettings;
  weatherSettingsGeneration += 1;
  knowledgeService.state = knowledge;
  workStore.adoptPersistedState(work);
  markMemorySaved();
  markSettingsSaved();
  markKnowledgeSaved();
}

function refreshAfterRestore() {
  quietHours.sync();
  scheduleProactiveGreeting(true);
  scheduleGirlfriendFollowUp();
  scheduleMomentPosting(true);
  scheduleActivityTracking();
  scheduleKnowledgeRefresh();
  return {
    config: publicChatSettings(),
    chat: publicChatState(),
    memories: publicMemories(),
    diagnostics: publicMemoryDiagnostics(),
    hub: broadcastLifeHubState(),
    continuity: broadcastContinuityState(),
    assistant: broadcastAssistantState(),
    knowledge: broadcastKnowledgeState()
  };
}

function repairDatabase() {
  const before = inspectDatabase(data.memory);
  createAutomaticBackup('before-repair');
  data.memory = normalizeMemoryState(data.memory);
  const rebuilt = rebuildLifeHubFromHistory(data.memory);
  saveMemory();
  const after = inspectDatabase(data.memory);
  return { before, after, rebuilt, hub: broadcastLifeHubState() };
}

function applySharedLifeTurn(userText, reply, sessionId, sourceCreatedAt = new Date().toISOString(), sourceMessageId = '') {
  return chatTurnStateWriter.applySharedLifeTurn(userText, reply, sessionId, sourceCreatedAt, sourceMessageId);
}

function appendConversationHistory(messages, reply, sessionId, turnOptions = {}) {
  return chatTurnStateWriter.appendConversationHistory(messages, reply, sessionId, turnOptions);
}

function launchExecutable() {
  if (process.env.PORTABLE_EXECUTABLE_FILE) {
    return process.env.PORTABLE_EXECUTABLE_FILE;
  }
  return process.execPath;
}

function applyLoginSetting(enabled) {
  const options = {
    openAtLogin: Boolean(enabled),
    path: launchExecutable(),
    args: ['--startup']
  };

  if (!app.isPackaged) {
    options.path = process.execPath;
    options.args = [app.getAppPath(), '--startup'];
  }

  app.setLoginItemSettings(options);
  data.settings.openAtLogin = Boolean(enabled);
  saveSettings();
}

let windowManager;
const desktopScenes=require('./desktop-scenes').createDesktopScenes({
  app,BrowserWindow,screen,storage, getPet:()=>mainWindow, getPolicy:()=>({...scenePolicy,home:residence?.read(),outfit:data.settings.petWardrobe?.outfitId, reduced:data.settings.appearance?.motion!=='full'}),
  guard:assertProductDataWritable
});

function createAutomaticBackup(reason = 'automatic') {
  assertProductDataWritable();
  return automaticBackupService.createAutomaticBackup(reason);
}
function ensureDailyAutomaticBackup() {
  assertProductDataWritable();
  return automaticBackupService.ensureDailyAutomaticBackup();
}
function registerIpc() {
  registerPetWardrobeIpc({
    ipcMain, rootDirectory: app.getAppPath(), nativeImage,
    getSettings: () => data.settings, saveSettings,
    openWardrobe: () => windowManager.openWardrobe(),
    refreshMenu: () => windowManager.refreshTrayMenu(),
    getWindows: () => [mainWindow, chatWindow, windowManager.getWardrobeWindow()]
  });
  registerDiagnosticsIpc({ ipcMain, app, shell, dialog, diagnostics: runtimeDiagnostics, rendererDirectory: path.join(app.getAppPath(), 'src/renderer') });
  // 模型请求阶段先准备上下文，再经 ModelGateway 取得回复；这里注入 Main 持有的状态读写边界。
  chatRequestService = new ChatRequestService({
    modelGateway,
    sanitizeMessages,
    buildSystemPrompt,
    renderSystemPrompt,
    commitRenderedPromptContext: chatPromptContext.commitRenderedContext,
    realityContext,
    commitRealityContext: chatRealityContext.commit,
    estimateTokenCount,
    trimMessagesToTokenBudget,
    saveContextState: saveMemory,
    parseStructuredReply,
    inspectStructuredReply,
    inferActionFromText,
    emptyResponseMessage: () => '内置模型返回了空回复，请重新发送。',
    recordLlmCacheDiagnostic: createLlmCacheDiagnosticLogger({
      enabled: !app.isPackaged,
      fileSystem: fs,
      pathModule: path,
      directory: path.join(app.getAppPath(), 'logs')
    }),
    maxPromptTokens: MAX_PROMPT_TOKENS,
    maxContextMessages: MAX_CONTEXT_MESSAGES
  });
  // 回复提交阶段通过 Main 注入的快照、保存和通知回调协调一轮会话。
  chatService = new ChatService({
    sanitizeMessages,
    directReply: directLocalTimeReply,
    requestReply: requestChatReply,
    noteUserReply,
    appendConversationHistory,
    applyReplyState: chatTurnStateWriter.applyReplyState,
    mergeCommitments,
    extractExplicitMemories: extractExplicitMemoryCandidates,
    mergeCandidateMemories,
    captureTurnState: () => structuredClone(data.memory),
    restoreTurnState: (state) => { data.memory = state; },
    saveTurnState: saveMemory,
    afterTurnCommitted: ({ commitmentsChanged }) => {
      broadcastSharedLifeState();
      scheduleGirlfriendFollowUp();
      if (commitmentsChanged) {
        broadcastAssistantState();
        scheduleProactiveGreeting(false, 60 * 1000);
      }
    },
    onPostCommitNotificationError: (error) => console.error('Could not notify Chat turn commit:', error),
    broadcastLifeHubState,
    publicSessions,
    deliverReply: (reply) => {
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('pet:ai-reply', reply);
      }
    }
  });

  registerPetIpc({
    ipcMain, publicLifeState, publicPetSettings, residence,data, saveSettings, getMainWindow: () => mainWindow,
    WINDOW_WIDTH, WINDOW_HEIGHT, clampToDisplays, persistPosition, buildMenu, openChat,
    handlePetHover, setInvisibleMode, openTimerWindow, openAssistantWindow
  });

  registerTimerIpc({
    ipcMain,
    publicReminderState,
    startReminder,
    cancelReminder
  });

  ipcMain.handle('archive:get-work', (event, sessionId) => {
    if (!chatWindow || event.sender !== chatWindow.webContents || event.senderFrame !== event.sender.mainFrame) {
      throw new Error('请从聊天窗口的设置中查看历史记录。');
    }
    return workStore.archive(sessionId);
  });

  const {journal}=residence;
  function advanceHome(){
    try{
      const today=require('../life/living-space').dateKey();
      const mail=data.memory.livingSpace?.letters?.some(l=>!l.opened&&l.day<=today);
      residence.tick({paused:scenePolicy.paused,focus:publicReminderState()?.active,mail,
        away:powerMonitor.getSystemIdleTime()>=600||!chatWindow||chatWindow.isDestroyed()||!chatWindow.isVisible()});
      broadcastHome();
    }catch{console.warn('小屋状态未刷新，原存档已保留。')}
  }
  if(!automatedSmokeMode){
    advanceHome();
    const clock=setInterval(advanceHome,60000);
    app.on('browser-window-focus',advanceHome);
    app.once('before-quit',()=>{clearInterval(clock);app.off('browser-window-focus',advanceHome)});
  }
  const updateJournal = () => { try {journal.tick()} catch {console.warn('日记暂时无法更新，原有内容已保留。')} };
  updateJournal();
  const journalClock=setInterval(updateJournal,15*60000);
  app.once('before-quit',()=>{clearInterval(journalClock);updateJournal()});
  ipcMain.handle('chat:quiet-hours', (event, enabled) => {
    if (!isChatAttachmentSender(event)) throw new Error('请在聊天窗口操作。');
    if (typeof enabled === 'boolean') setQuietHours(enabled);
    return data.settings.deepseek.quietUntil || 0;
  });
  require('../life/living-ipc').registerLivingIpc({
    residence,broadcastHome,journal,wallpaper:key=>desktopScenes.wallpaper(key),
    metrics:()=>app.getAppMetrics().map(({type,cpu,memory})=>({type,cpu:cpu.percentCPUUsage,mb:Math.round(memory.workingSetSize/1024)})),
    ipcMain, isChatSender: isChatAttachmentSender, data, saveMemory, assertProductDataWritable,
    dialog, getChatWindow: () => chatWindow, publicLifeState, modelGateway, getPolicy: () => scenePolicy
  });

  registerChatAttachmentIpc({ ipcMain, gateway: chatAttachmentGateway, isChatSender: isChatAttachmentSender });

  ipcMain.handle('chat:get-config', () => publicChatSettings());

  registerAppearanceIpc({
    ipcMain, data, customWallpaperPath, saveSettings, publicChatSettings, importCustomWallpaper,
    getChatWindow: () => chatWindow, getMainWindow: () => mainWindow, assertProductDataWritable,
    deleteCustomResource, normalizeAppearanceSettings, requireAvatarTarget, importCustomAvatar,
    customAvatarPaths
  });

  registerConnectionIpc({
    ipcMain, data, normalizeAppearanceSettings, saveMemory, resetRelationshipWaiting,
    saveSettings, scheduleProactiveGreeting, scheduleGirlfriendFollowUp, scheduleMomentPosting,
    refreshTrayMenu, publicChatSettings, modelGateway, refreshMotion: () => petPower?.sync()
  });

  chatSendHandler = registerChatIpc({
    assertProductDataWritable, data, sanitizeMessages, conversationState, chatRequestLifecycle,
    isChatAttachmentSender, chatAttachmentGateway, getChatService: () => chatService,
    createLlmDiagnostic, publicSessions, ipcMain, publicSessionMessages, publicChatState,
    createNewChatSession, selectChatSession, renameChatSession, deleteChatSession,
    clearChatHistory
  });

  registerMemoryIpc({
    ipcMain, publicMemories, publicMemoryDiagnostics, rebuildMemoriesFromHistory,
    addOrUpdateMemory, correctMemory, data, saveMemory
  });

  registerSharedLifeIpc({
    ipcMain, publicSharedLifeState, rebuildSharedLifeFromHistory, broadcastSharedLifeState,
    updateEpisodeEntry, data, saveMemory, setTopicStatus, publicLifeHubState,
    broadcastLifeHubState, addOrUpdatePerson
  });

  registerPlanningIpc({
    ipcMain, publicContinuity, data, addProject, updateProject, deleteProject, addProjectStep,
    updateProjectStep, deleteProjectStep, addHabit, updateHabit, deleteHabit, checkInHabit
  });

  registerAssistantIpc({
    ipcMain,
    publicAssistantState,
    updateAssistantSettings,
    createAssistantBriefing,
    answerPromise, saveFocusReflection,
    startFocus: (input) => {
      startReminder(input?.minutes, input?.label, input?.mode);
      openTimerWindow();
      return publicAssistantState();
    }
  });

  registerKnowledgeIpc({
    ipcMain, publicKnowledgeState, knowledgeService, importKnowledgeFiles, addKnowledgeNote,
    addKnowledgeLibrary, updateKnowledgeLibrary, deleteKnowledgeLibrary, saveKnowledge,
    broadcastKnowledgeState, deleteKnowledgeDocument, refreshKnowledgeIndex
  });

  ipcMain.handle('chat:locate-source', (_event, input) => locateConversationSource(input));

  ipcMain.handle('chat:check-database', () => {
    const health = inspectDatabase(data.memory);
    data.memory.hubMeta.lastHealthCheckAt = health.checkedAt;
    return health;
  });

  ipcMain.handle('chat:repair-database', () => repairDatabase());

  ipcMain.handle('chat:list-backups', () => listAutomaticBackups());

  ipcMain.handle('chat:create-backup', () => createUserBackup());

  ipcMain.handle('chat:restore-backup', () => restoreUserBackup());

  ipcMain.handle('chat:export-data', () => exportUserData());

  registerCompanionIpc({
    ipcMain, publicLifeState, publicMomentsState, createMomentPost, scheduleMomentPosting,
    commentOnMoment, addLifeItem, toggleLifeItem, deleteLifeItem, resetMindState, data,
    fetchWeather, deliverProactiveGreeting, saveMemory, deliverGirlfriendFollowUp
  });

}

// 保留历史调用名；普通请求实际委托 ChatRequestService，经 ModelGateway 选择 Provider。
async function requestChatReply(messages, options = {}) {
  if (!chatRequestService) {
    throw new Error('Chat request service has not been initialized.');
  }
  return chatRequestService.request(messages, options);
}

function createLlmDiagnostic(requestPurpose, caller) {
  const turnId = `llm-${Date.now().toString(36)}-${++llmDiagnosticSequence}`;
  return {
    turnId,
    requestId: `${turnId}-main`,
    requestPurpose,
    caller
  };
}

const chatPromptContext = createChatPromptContext({
  residenceContext:query=>residence?.context(query),
  getMemoryState: () => data.memory,
  getSettings: () => data.settings,
  isDataWritable: productDataWritesAllowed,
  getDataGeneration: () => productDataGeneration,
  memoryCategories: MEMORY_CATEGORIES,
  petActions: PET_ACTIONS,
  petEmotions: PET_EMOTIONS,
  limits: {
    memoryContextTokenBudget: MEMORY_CONTEXT_TOKEN_BUDGET,
    historicalRecallTokenBudget: HISTORICAL_RECALL_TOKEN_BUDGET,
    maxMemoryContext: MAX_MEMORY_CONTEXT,
    maxEpisodeContext: MAX_EPISODE_CONTEXT,
    episodeContextTokenBudget: EPISODE_CONTEXT_TOKEN_BUDGET,
    maxTopicContext: MAX_TOPIC_CONTEXT,
    maxMemoryCandidatesPerReply: MAX_MEMORY_CANDIDATES_PER_REPLY,
    maxEpisodeCandidatesPerReply: MAX_EPISODE_CANDIDATES_PER_REPLY
  }
});

const chatRequestLifecycle = createChatRequestLifecycle({ createId: () => makeLocalId('chat-request') });

const conversationState = createConversationState({
  createSession: () => normalizeSession({ id: makeLocalId('chat'), title: '新对话' }),
  sessionTitleFromMessages,
  maxSessions: MAX_CHAT_SESSIONS,
  maxMessages: MAX_MESSAGES_PER_SESSION,
  maxMessageChars: MAX_CHAT_MESSAGE_CHARS
});

const { positionIsVisible, defaultPosition, clampToDisplays } = createWindowPosition(screen, WINDOW_WIDTH, WINDOW_HEIGHT);

const automaticBackupService = createAutomaticBackupService({
  app,
  fs,
  path,
  createBackupBundle,
  getBackupSnapshot: snapshotUserDataForBackup
});

const {
  safeFileTimestamp,
  writeJsonAtomic,
  listAutomaticBackups
} = automaticBackupService;

const { createUserBackup, exportUserData } = createBackupExport({
  app, dialog, getWindow: () => chatWindow || mainWindow,
  assertProductDataWritable, snapshotUserDataForBackup, writeJsonAtomic
});

const {
  customWallpaperPath, currentWallpaperState, customAvatarPaths, writeCustomResource,
  deleteCustomResource, snapshotCustomResources, currentAvatarState, requireAvatarTarget,
  importCustomAvatar, importCustomWallpaper, normalizeAppearanceSettings
} = createCustomResources({
  data, assertProductDataWritable
});

const {
  loadSettings, saveSettings, migrateLegacyAgentWorkspace, markSettingsSaved
} = createSettingsStore({
  data, settingsPath, safeFileTimestamp, normalizeAppearanceSettings,
  assertProductDataWritable, invalidateWeatherSettings: () => { weatherSettingsGeneration += 1; }, workStore
});

const petVisibility = createPetVisibility({
  getMainWindow: () => mainWindow,
  getSettings: () => data.settings,
  saveSettings,
  refreshTrayMenu: () => windowManager.refreshTrayMenu()
});

const {
  applyInvisibleOpacity,
  setInvisibleMode,
  temporarilyRevealPet,
  handlePetHover
} = petVisibility;

const chatRealityContext = createChatRealityContext({
  getSettings: () => data.settings,
  getMemoryState: () => data.memory,
  getDataGeneration: () => productDataGeneration,
  getSettingsGeneration: () => weatherSettingsGeneration,
  isDataWritable: productDataWritesAllowed,
  saveMemory: () => saveMemory(),
  weatherDescription,
  onError: (error) => console.error('Could not refresh weather context:', error),
  fetcher: (url, requestOptions) => fetch(url, requestOptions)
});

const {
  fetchWeather, realityContext, directLocalTimeReply, renderSystemPrompt, buildSystemPrompt,
  sanitizeMessages, CURRENT_CONVERSATION_TOKEN_BUDGET
} = createPromptAdapter({
  chatPromptContext, chatRealityContext, MAX_CONTEXT_MESSAGES
});

const knowledgeService = createKnowledgeService({
  dialog, getDialogWindow: () => chatWindow || mainWindow,
  makeLocalId, assertProductDataWritable, saveKnowledge: () => saveKnowledge(), publicKnowledgeState: () => publicKnowledgeState(), broadcastKnowledgeState: () => broadcastKnowledgeState()
});

const {
  importKnowledgeFiles, addKnowledgeNote, addKnowledgeLibrary, updateKnowledgeLibrary,
  deleteKnowledgeDocument, deleteKnowledgeLibrary, refreshKnowledgeIndex
} = knowledgeService;

const {
  loadKnowledge, saveKnowledge, markKnowledgeSaved
} = createKnowledgeStore({
  knowledgeService, knowledgePath, safeFileTimestamp, assertProductDataWritable
});

const {
  publicKnowledgeState, broadcastKnowledgeState, scheduleKnowledgeRefresh,
  stopKnowledgeRefresh, hasKnowledgeRefreshTimer
} = createKnowledgeRefresh({
  knowledgeService, getChatWindow: () => chatWindow, data,
  isQuitting: () => quitting, productDataWritesAllowed, refreshKnowledgeIndex
});

const {
  publicMemories, publicMemoryDiagnostics
} = createMemoryViews({
  data, knowledgeService, MAX_PROMPT_TOKENS, CURRENT_CONVERSATION_TOKEN_BUDGET,
  MEMORY_CONTEXT_TOKEN_BUDGET, HISTORICAL_RECALL_TOKEN_BUDGET, MAX_MEMORY_CONTEXT,
  MAX_CHAT_SESSIONS, MAX_MESSAGES_PER_SESSION, MAX_CONTEXT_MESSAGES
});

const {
  memoryLooksSensitive,
  mergeCandidateMemories,
  rebuildMemoriesFromHistory,
  addOrUpdateMemory,
  correctMemory
} = createMemoryService({
  getSettings: () => data.settings,
  getMemoryState: () => data.memory,
  makeLocalId,
  publicMemories,
  saveMemory: () => saveMemory(),
});

const {
  loadMemory, saveMemory, markMemorySaved, checkpointMemory
} = createMemoryStore({
  data, memoryPath, safeFileTimestamp, rebuildMemoriesFromHistory,
  rebuildSharedLifeFromHistory: (options) => rebuildSharedLifeFromHistory(options),
  assertProductDataWritable
});

const {
  getSession,
  ensureActiveSession,
  publicSessionMessages,
  publicSessions,
  publicChatState,
  resetRelationshipWaiting,
  createNewChatSession,
  selectChatSession,
  renameChatSession,
  deleteChatSession,
  clearChatHistory
} = createSessionService({
  getMemoryState: () => data.memory,
  conversationState, chatAttachmentGateway, chatRequestLifecycle, saveMemory,
  cancelFollowUp: () => cancelFollowUp(),
  scheduleGirlfriendFollowUp: () => scheduleGirlfriendFollowUp()
});

function getChatFlowSmoke() {
  const { createChatFlowSmoke } = require('../diagnostics/chat-flow-smoke');
  return createChatFlowSmoke({
    createNewChatSession, getChatSendHandler: () => chatSendHandler, publicChatState,
    getChatService: () => chatService, memoryPath, MAX_CHAT_MESSAGE_CHARS, data,
    mergeCandidateMemories
  });
}

const {
  publicSharedLifeState, publicLifeHubState, broadcastLifeHubState, publicContinuity,
  broadcastContinuityState, saveAndBroadcastContinuity, addOrUpdatePerson,
  locateConversationSource, broadcastSharedLifeState, updateEpisodeEntry, setTopicStatus,
  rebuildSharedLifeFromHistory
} = createSharedLifeService({
  data, getChatWindow: () => chatWindow, saveMemory, getSession, conversationState,
  publicChatState, publicSessions, publicSessionMessages
});

function getStorageSmoke() {
  const { createStoragePerformanceSmoke } = require('../diagnostics/storage-performance-smoke');
  return createStoragePerformanceSmoke({
    data, workStore, loadMemory, publicChatState, buildSystemPrompt,
    getChatSendHandler: () => chatSendHandler, memoryPath, checkpointMemory
  });
}

const {
  deliverProactiveGreeting,
  scheduleProactiveGreeting,
  scheduleGirlfriendFollowUp,
  deliverGirlfriendFollowUp,
  stopContactTimers,
  cancelFollowUp,
  hasScheduledContact
} = createContactService({
  modelGateway,
  conversationState,
  getMemoryState: () => data.memory,
  ensureActiveSession,
  publicSessionMessages,
  requestChatReply,
  createLlmDiagnostic,
  getSettings: () => data.settings,
  chatRequestLifecycle,
  appendProactiveHistory: (reply, source, sessionId) => appendProactiveHistory(reply, source, sessionId),
  saveMemory,
  getMainWindow: () => mainWindow,
  getChatWindow: () => chatWindow,
  saveSettings,
  isQuitting: () => quitting,
  productDataWritesAllowed,
  proactivePolicy: () => proactivePolicy(),
  appStartedAt,
  MAX_TOPIC_CONTEXT,
  createAssistantBriefing: (type, options) => createAssistantBriefing(type, options),
  girlfriendPolicy: () => girlfriendPolicy(),
  getSession,
  temporarilyRevealPet
});

const chatTurnStateWriter = createChatTurnStateWriter({
  getMemoryState: () => data.memory,
  setMemoryState: (state) => { data.memory = state; },
  conversationState,
  createId: makeLocalId,
  maxContactCount: MAX_CONTACT_COUNT,
  maxEpisodes: MAX_EPISODES,
  maxTopicThreads: MAX_TOPIC_THREADS,
  maxPeople: MAX_PEOPLE,
  maxProjects: MAX_PROJECTS,
  maxHabits: MAX_HABITS,
  saveMemory,
  broadcastSharedLifeState,
  scheduleGirlfriendFollowUp
});

const quietHours = require('../life/quiet-hours').createQuietHours({
  settings: () => data.settings.deepseek,
  save: saveSettings,
  reschedule() {
    scheduleProactiveGreeting();
    scheduleGirlfriendFollowUp();
  },
  notify(until) {
    windowManager.refreshTrayMenu();
    if (chatWindow && !chatWindow.isDestroyed()) chatWindow.webContents.send('chat:quiet-changed', until);
  }
});

function setQuietHours(enabled) {
  assertProductDataWritable();
  quietHours.set(enabled);
}

windowManager = createWindowManager({
  setQuietHours,
  desktopScenes,
  app,
  screen,
  BrowserWindow,
  Menu,
  Tray,
  nativeImage,
  path,
  rootDirectory: app.getAppPath(),
  windowWidth: WINDOW_WIDTH,
  windowHeight: WINDOW_HEIGHT,
  getMainWindow: () => mainWindow,
  setMainWindow: (window) => { mainWindow = window; },
  getChatWindow: () => chatWindow,
  setChatWindow: (window) => {
    chatAttachmentGateway.clear();
    chatWindow = window;
    if(!window){try{residence?.stopMovie()}catch{console.warn("小屋暂不可用")}}
    window?.webContents.on('did-start-navigation', (details) => {
      if (details.isMainFrame && !details.isSameDocument) chatAttachmentGateway.clear();
    });
  },
  getTimerWindow: () => timerWindow,
  setTimerWindow: (window) => { timerWindow = window; },
  getTray: () => tray,
  setTray: (nextTray) => { tray = nextTray; },
  getSettings: () => data.settings,
  isQuitting: () => quitting,
  positionIsVisible,
  defaultPosition,
  applyInvisibleOpacity,
  saveSettings,
  onChatClosed: (senderId) => {
    chatRequestLifecycle.cancelSender(senderId, 'window_closed');
  },
  publicReminderState: () => publicReminderState(),
  reminderMenuLabel: () => reminderMenuLabel(),
  cancelReminder: () => cancelReminder(),
  applyLoginSetting,
  scheduleProactiveGreeting,
  resetRelationshipWaiting,
  saveMemory,
  scheduleGirlfriendFollowUp,
  setInvisibleMode,
  requestQuit: () => {
    quitting = true;
    app.quit();
  }
});

const {
  createWindow,
  openChat,
  openTimerWindow,
  openAssistantWindow,
  persistPosition,
  showPet,
  buildMenu,
  refreshTrayMenu,
  createTray
} = windowManager;

const {
  addProject,
  updateProject,
  deleteProject,
  addProjectStep,
  updateProjectStep,
  deleteProjectStep,
  addHabit,
  updateHabit,
  deleteHabit,
  checkInHabit,
  publicLifeItems,
  addLifeItem,
  mergeCommitments,
  toggleLifeItem,
  deleteLifeItem
} = createPlanningService({
  getMemoryState: () => data.memory,
  scheduleProactiveGreeting,
  saveAndBroadcastContinuity,
  chatPromptContext,
  makeLocalId,
  saveMemory,
  broadcastAssistantState: () => broadcastAssistantState(),
  publicLifeState: () => publicLifeState(),
  memoryLooksSensitive
});

const {
  appendProactiveHistory, publicMindState, resetMindState, publicLifeState, noteUserReply
} = createCompanionTurn({
  conversationState, data, applySharedLifeTurn, saveMemory, broadcastSharedLifeState,
  chatPromptContext, publicLifeItems, WEATHER_CACHE_DURATION_MS, cancelFollowUp
});

const {
  publicAssistantState, broadcastAssistantState, updateAssistantSettings,
  scheduleActivityTracking, createAssistantBriefing, answerPromise, stopActivityTracking,
  hasActivityTimer, saveFocusReflection
} = createAssistantService({
  data, publicMindState, publicLifeItems,
  getChatWindow: () => chatWindow, saveSettings, scheduleKnowledgeRefresh,
  scheduleProactiveGreeting, isQuitting: () => quitting, productDataWritesAllowed, saveMemory
});

const {
  publicMomentsState,
  createMomentPost,
  commentOnMoment,
  scheduleMomentPosting,
  stopMomentTimer,
  hasScheduledMoment
} = createMomentsService({
  getMemoryState: () => data.memory,
  getSettings: () => data.settings,
  getChatWindow: () => chatWindow,
  publicAssistantState,
  modelGateway,
  requestChatReply,
  createLlmDiagnostic,
  saveMemory,
  getMainWindow: () => mainWindow,
  mergeCandidateMemories,
  mergeCommitments,
  applySharedLifeTurn,
  broadcastSharedLifeState,
  broadcastLifeHubState,
  isQuitting: () => quitting,
  productDataWritesAllowed
});

const {
  publicReminderState, reminderMenuLabel, scheduleReminder, startReminder, cancelReminder,
  stopReminderTimer
} = createReminderService({
  data, getTimerWindow: () => timerWindow, refreshTrayMenu, saveMemory, saveSettings,
  broadcastAssistantState, showPet, temporarilyRevealPet, getMainWindow: () => mainWindow,
  getChatWindow: () => chatWindow
});

function getRestoreSmoke() {
  const { createRestoreSmoke } = require('../diagnostics/restore-smoke');
  return createRestoreSmoke({
    memoryPath, settingsPath, knowledgePath, workStore, customWallpaperPath, customAvatarPaths,
    productDataWriteProtection, saveMemory, saveSettings, saveKnowledge,
    snapshotUserDataForBackup, openChat, getChatWindow: () => chatWindow, importCustomAvatar,
    writeCustomResource, deleteCustomResource, createAutomaticBackup, refreshKnowledgeIndex,
    scheduleActivityTracking, scheduleKnowledgeRefresh, scheduleProactiveGreeting,
    scheduleGirlfriendFollowUp, scheduleMomentPosting, hasActivityTimer,
    hasKnowledgeRefreshTimer, hasScheduledContact, hasScheduledMoment, saveProductDataOnShutdown,
    releaseChatWindow: () => { chatWindow = null; }, getStartupRecovery: () => startupFileSetRecovery
  });
}

const {
  proactivePolicy, girlfriendPolicy, publicChatSettings, publicPetSettings
} = createCompanionPreferences({
  data, currentWallpaperState, currentAvatarState, modelGateway,
  publicReminderState
});

const automatedSmokeMode = process.env.MAI_MIGRATION_SMOKE === '1'
  || process.env.MAI_UI_SMOKE === '1'
  || process.env.MAI_RESTORE_PROTECTION_SMOKE === '1'
  || process.env.MAI_RESTORE_RECOVERY_SMOKE === '1'
  || process.env.MAI_CLOSE_CHAT_SMOKE === '1'
  || process.env.MAI_P0_CHAT_SMOKE === '1'
  || process.env.MAI_STORAGE_PERF_SMOKE === '1';
const gotLock = automatedSmokeMode || app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => showPet('hello'));

  app.whenReady().then(async () => {
    smokeDiagnostics?.checkpoint('app_ready');
    app.setAppUserModelId('com.mai.sakurajima.desktop');
    Menu.setApplicationMenu(null);
    // 必须先处理上次恢复留下的事务，再加载各存储，避免把半恢复状态当作当前数据保存。
    startupFileSetRecovery = recoverInterruptedFileSetTransaction(app.getPath('userData'), {
      allowedTargets: [memoryPath(), settingsPath(), knowledgePath(), workStore.filePath, customWallpaperPath(), ...Object.values(customAvatarPaths()), ...['mai-residence.json','mai-room-journal.json'].map(name=>path.join(storage.userDataDirectory,name))]
    });
    markProductDataRecoveryComplete();
    loadSettings();
    migrateLegacyAgentWorkspace();
    loadMemory();
    loadKnowledge();
    residence=require('../life/residence').createResidence(storage.userDataDirectory,()=>data.memory,assertProductDataWritable);
    dataStoresReadyForShutdown = true;
    try {
      ensureDailyAutomaticBackup();
    } catch (error) {
      console.error('Could not create the daily Mai backup:', error);
      dialog.showErrorBox('自动备份失败', `本次未能创建自动备份，现有数据未被覆盖。\n\n${String(error?.message || error)}`);
    }
    if (process.env.MAI_MIGRATION_SMOKE === '1') {
      app.quit();
      return;
    }
    if (!automatedSmokeMode) applyLoginSetting(data.settings.openAtLogin);
    registerIpc();
    if(!automatedSmokeMode)void desktopScenes.resume();
    runtimeDiagnostics.record('app', 'startup', 'completed');
    smokeDiagnostics?.checkpoint('services_initialized');
    if (process.env.MAI_STORAGE_PERF_SMOKE === '1') {
      getStorageSmoke().runStoragePerformanceSmoke(process.env.MAI_STORAGE_PERF_OUTPUT).catch((error) => {
        console.error('Synthetic storage performance smoke failed:', error?.stack || error);
        app.exit(1);
      });
      return;
    }
    if (process.env.MAI_RESTORE_PROTECTION_SMOKE === '1' && process.env.MAI_RESTORE_PROTECTION_OUTPUT) {
      getRestoreSmoke().runRestoreProtectionSmoke(process.env.MAI_RESTORE_PROTECTION_OUTPUT);
      return;
    }
    if (process.env.MAI_RESTORE_RECOVERY_SMOKE === '1' && process.env.MAI_RESTORE_RECOVERY_OUTPUT) {
      getRestoreSmoke().runRestoreRecoveryStartupSmoke(process.env.MAI_RESTORE_RECOVERY_OUTPUT);
      return;
    }
    if (process.env.MAI_P0_CHAT_SMOKE === '1' && process.env.MAI_P0_CHAT_SMOKE_OUTPUT) {
      getChatFlowSmoke().runP0ChatFlowSmoke(process.env.MAI_P0_CHAT_SMOKE_OUTPUT);
      return;
    }
    if (process.env.MAI_UI_SMOKE === '1' && process.env.MAI_UI_SMOKE_OUTPUT) {
      require('../diagnostics/window-smoke').runUiSmoke(process.env.MAI_UI_SMOKE_OUTPUT, {
        openChat, getChatWindow: () => chatWindow, smokeDiagnostics, embeddedProvider,
        getSettings: () => data.settings, settingsPath, publicChatSettings, writeSmokeReport
      });
      return;
    }
    if (process.env.MAI_CLOSE_CHAT_SMOKE === '1' && process.env.MAI_CLOSE_CHAT_SMOKE_OUTPUT) {
      require('../diagnostics/window-smoke').runChatCloseSmoke(process.env.MAI_CLOSE_CHAT_SMOKE_OUTPUT, {
        openChat, getChatWindow: () => chatWindow, smokeDiagnostics
      });
      return;
    }
    if (!['off', 'reduced'].includes(data.settings.appearance?.motion)) {
      await showStartupAnimation({ BrowserWindow, rootDirectory: app.getAppPath() });
    }
    if (quitting) return;
    createWindow();
    petPower = require('../pet/power-policy').watchPetPower({
      onPolicy: updateScenePolicy, powerMonitor, root: embeddedProvider.root, getWindow: () => mainWindow,
      getMotion: () => data.settings.appearance.motion,
      releaseIdleModel: () => { if (!embeddedProvider.active) embeddedProvider.worker.release(); }
    });
    createTray();
    quietHours.sync();
    scheduleProactiveGreeting(true);
    scheduleGirlfriendFollowUp();
    scheduleMomentPosting(true);
    scheduleReminder();
    scheduleActivityTracking();
    scheduleKnowledgeRefresh();
  }).catch((error) => {
    dataStoresReadyForShutdown = false;
    console.error('Mai could not safely initialize local data:', error);
    if (process.env.MAI_MIGRATION_BACKUP_FAILURE_SMOKE === '1'
      || process.env.MAI_RESTORE_RECOVERY_SMOKE === '1') {
      const outputPath = String(process.env.MAI_MIGRATION_BACKUP_FAILURE_OUTPUT
        || process.env.MAI_RESTORE_RECOVERY_OUTPUT || '');
      if (outputPath) {
        try {
          fs.writeFileSync(outputPath, JSON.stringify({ ok: false, errorCode: String(error?.code || '') }), 'utf8');
        } catch (writeError) {
          console.error('Could not write migration failure smoke result:', writeError);
        }
      }
      app.quit();
      return;
    }
    if (error?.code === 'RESTORE_ROLLBACK_FAILED') {
      const journal = error.recoveryJournalPath || path.join(app.getPath('userData'), 'mai-restore-transaction.json');
      dialog.showErrorBox('恢复事务未能完成', `Mai 已停止启动，产品数据没有继续加载或写入。请勿删除或移动事务日志、原始副本及当前文件。关闭后重新启动可再次尝试恢复；若仍失败，请保留数据目录并联系支持。\n\n事务日志：${journal}\n\n${String(error?.message || error)}`);
      app.quit();
      return;
    }
    dialog.showErrorBox('Mai 本地数据未能安全加载', `为保护原始数据，Mai 已停止启动，没有写回空状态。\n\n${String(error?.message || error)}`);
    app.quit();
  });

  app.on('activate', () => showPet('hello'));
  let diagnosticsFlushed = false;
  app.on('will-quit', event => {
    if (diagnosticsFlushed) return;
    event.preventDefault();
    runtimeDiagnostics.record('app', 'shutdown', 'completed');
    Promise.race([runtimeDiagnostics.flush(), new Promise(resolve => setTimeout(resolve, 1500))]).finally(() => { diagnosticsFlushed = true; app.exit(0); });
  });
  app.on('before-quit', () => {
    quitting = true;
    chatAttachmentGateway.clear();
    chatRequestLifecycle.cancelAll('app_quit');
    stopContactTimers();
    stopMomentTimer();
    stopReminderTimer();
    petPower?.stop();
    petVisibility.dispose();
    stopActivityTracking();
    stopKnowledgeRefresh();
    saveProductDataOnShutdown();
  });
  app.on('window-all-closed', () => {
    // A tray companion should remain available until the user explicitly exits.
  });
}
