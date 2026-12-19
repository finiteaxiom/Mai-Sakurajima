// Renderer 与 Main 的桥接层。每个方法绑定一个固定 IPC channel；调用权限与业务校验由 Main 决定。
const { contextBridge, ipcRenderer } = require('electron');

// Keep the Windows caption buttons native. Only their contrast changes.
if (typeof window !== 'undefined' && process.platform === 'win32') {
  window.addEventListener('DOMContentLoaded', () => {
    const overlay = navigator.windowControlsOverlay;
    const bar = document.querySelector('.workspace-topbar');
    if (!overlay || !bar) return;
    const root = document.documentElement;
    const scheme = matchMedia('(prefers-color-scheme: dark)');
    let tone;
    function syncCaption() {
      root.toggleAttribute('data-caption', overlay.visible);
      const overArt = getComputedStyle(bar).getPropertyValue('--over-art').trim() === '1' &&
        !document.querySelector('#settings-overlay:not(.overlay--hidden), .history-sidebar:not(.history-sidebar--closed)');
      const dark = overArt || document.querySelector('#quiet-room')?.open ||
        !!document.querySelector('#mai-room:not([hidden])') && !document.querySelector('#settings-overlay:not(.overlay--hidden),#companion-page[open]') ||
        (root.dataset.maiTheme === 'auto' ? scheme.matches : root.dataset.maiTheme === 'dark');
      if (!overlay.visible || tone === dark) return;
      tone = dark;
      ipcRenderer.send('chat:caption-tone', dark);
    }
    const observer = new MutationObserver(syncCaption);
    observer.observe(root, { attributes: true, attributeFilter: ['data-mai-theme'] });
    for (const node of document.querySelectorAll('#quiet-room,#companion-page,#settings-overlay,#moments-overlay,.history-sidebar,.conversation-workspace')) {
      observer.observe(node, { attributes: true, attributeFilter: ['open', 'class'] });
    }
    observer.observe(document.getElementById('messages'), { childList: true });
    overlay.addEventListener('geometrychange', syncCaption);
    scheme.addEventListener('change', syncCaption);
    syncCaption();
  });
}

contextBridge.exposeInMainWorld('maiWardrobe', {
  open: () => ipcRenderer.invoke('wardrobe:open'),
  get: () => ipcRenderer.invoke('wardrobe:get'),
  set: (id) => ipcRenderer.invoke('wardrobe:set', id),
  onChanged: (callback) => {
    const listener = (_event, state) => callback(state);
    ipcRenderer.on('wardrobe:changed', listener);
    return () => ipcRenderer.removeListener('wardrobe:changed', listener);
  }
});

contextBridge.exposeInMainWorld('maiPet', {
  getSettings: () => ipcRenderer.invoke('pet:get-settings'),
  getContext: () => ipcRenderer.invoke('pet:get-context'),
  home:input=>ipcRenderer.invoke('living:home',input),
  onHome:callback=>ipcRenderer.on('living:home-state',(_,value)=>callback(value)),
  draftNote:day=>ipcRenderer.invoke('living:draft',day),
  getScene: () => ipcRenderer.invoke('living:scene'),
  journal: input=>ipcRenderer.invoke('living:journal',input),
  keepsake: (kind,day)=>ipcRenderer.invoke('living:keepsake',{kind,day}),
  setMovingWallpaper:key=>ipcRenderer.invoke('living:wallpaper',key),
  sceneMetrics:()=>ipcRenderer.invoke('living:metrics'),
  getMailbox: () => ipcRenderer.invoke('living:mail'),
  changeMailbox: input => ipcRenderer.invoke('living:change', input),
  narrateMonth: month => ipcRenderer.invoke('living:narrate',month),
  cancelNarration: () => ipcRenderer.invoke('living:cancel-narration'),
  getMonth: month => ipcRenderer.invoke('living:month', month),
  pickReelImage: () => ipcRenderer.invoke('living:photo'),
  saveReel: bytes => ipcRenderer.invoke('living:export', bytes),
  onScenePolicy: callback => { ipcRenderer.on('living:policy', (_event, state) => callback(state)); },
  getPetActivity: () => ipcRenderer.invoke('pet:activity'),
  onReduceMotion: callback => ipcRenderer.on('pet:reduce-motion', (_event, reduced) => callback(reduced)),
  onScreenLocked: callback => {
    ipcRenderer.on('pet:screen-locked', (_event, locked) => callback(locked));
  },
  moveWindow: (x, y) => ipcRenderer.send('pet:move-window', x, y),
  endDrag: () => ipcRenderer.send('pet:drag-end'),
  showContextMenu: () => ipcRenderer.send('pet:context-menu'),
  hide: () => ipcRenderer.send('pet:hide'),
  openChat: () => ipcRenderer.send('pet:open-chat'),
  openTimer: () => ipcRenderer.send('pet:open-timer'),
  openAssistant: (tab) => ipcRenderer.send('pet:open-assistant', tab),
  setHovering: (hovered) => ipcRenderer.send('pet:hover-changed', hovered),
  setInvisibleMode: (enabled) => ipcRenderer.invoke('pet:set-invisible-mode', enabled),
  onMiniOptions: callback=>ipcRenderer.on('pet:mini-options',(_,state)=>callback(state)),
  onMiniature: callback => ipcRenderer.on('pet:miniature', (_, size) => callback(size)),
  onAction: (callback) => {
    ipcRenderer.on('pet:action', (_event, action) => callback(action));
  },
  onAiReply: (callback) => {
    ipcRenderer.on('pet:ai-reply', (_event, payload) => callback(payload));
  },
  onProactiveGreeting: (callback) => {
    ipcRenderer.on('pet:proactive-greeting', (_event, payload) => callback(payload));
  },
  onReminder: (callback) => {
    ipcRenderer.on('pet:reminder', (_event, payload) => callback(payload));
  },
  onInvisibleMode: (callback) => {
    ipcRenderer.on('pet:invisible-mode', (_event, enabled) => callback(enabled));
  },
  onSyndromeVisible: (callback) => {
    ipcRenderer.on('pet:syndrome-visible', (_event, payload) => callback(payload));
  },
  getTimerState: () => ipcRenderer.invoke('timer:get-state'),
  startTimer: (input) => ipcRenderer.invoke('timer:start', input),
  cancelTimer: () => ipcRenderer.invoke('timer:cancel'),
  onTimerState: (callback) => {
    ipcRenderer.on('timer:state', (_event, state) => callback(state));
  },
  getChatConfig: () => ipcRenderer.invoke('chat:get-config'),
  setWallpaper: (wallpaperId) => ipcRenderer.invoke('chat:set-wallpaper', wallpaperId),
  chooseCustomWallpaper: () => ipcRenderer.invoke('chat:choose-custom-wallpaper'),
  clearCustomWallpaper: () => ipcRenderer.invoke('chat:clear-custom-wallpaper'),
  setAppearance: (appearance) => ipcRenderer.invoke('chat:set-appearance', appearance),
  chooseCustomAvatar: (target) => ipcRenderer.invoke('chat:choose-custom-avatar', target),
  clearCustomAvatar: (target) => ipcRenderer.invoke('chat:clear-custom-avatar', target),
  saveChatConfig: (config) => ipcRenderer.invoke('chat:save-config', config),
  getWorkArchive: (sessionId) => ipcRenderer.invoke('archive:get-work', sessionId),
  saveChatRegion: input => ipcRenderer.invoke('chat-attachment:save-region', input),
  importChatImage: (input) => ipcRenderer.invoke('chat-attachment:image', input),
  selectChatAttachment: (input) => ipcRenderer.invoke('chat-attachment:select', input),
  removeChatAttachment: (input) => ipcRenderer.invoke('chat-attachment:remove', input),
  // Chat 发送和停止都交给 Main；Renderer 不直接操作模型请求或会话文件。
  sendChat: async (payload, onText) => {
    if (typeof onText !== 'function') return ipcRenderer.invoke('chat:send', payload);
    const viewId = crypto.randomUUID();
    const listener = (_event, part) => { if (part.viewId === viewId) onText(part.text); };
    ipcRenderer.on('chat:reply-text', listener);
    try { return await ipcRenderer.invoke('chat:send', { ...payload, viewId }); }
    finally { ipcRenderer.removeListener('chat:reply-text', listener); }
  },
  cancelChatRequest: (sessionId) => ipcRenderer.invoke('chat:cancel-current-request', sessionId),
  quietHours: enabled => ipcRenderer.invoke('chat:quiet-hours', enabled),
  onQuietChanged: callback => ipcRenderer.on('chat:quiet-changed', (_event, value) => callback(value)),
  getChatHistory: () => ipcRenderer.invoke('chat:get-history'),
  getChatState: () => ipcRenderer.invoke('chat:get-state'),
  newChatSession: () => ipcRenderer.invoke('chat:new-session'),
  selectChatSession: (id) => ipcRenderer.invoke('chat:select-session', id),
  renameChatSession: (id, title) => ipcRenderer.invoke('chat:rename-session', id, title),
  deleteChatSession: (id) => ipcRenderer.invoke('chat:delete-session', id),
  clearChatHistory: () => ipcRenderer.invoke('chat:clear-history'),
  getMemories: () => ipcRenderer.invoke('chat:get-memories'),
  getMemoryDiagnostics: () => ipcRenderer.invoke('chat:get-memory-diagnostics'),
  rebuildMemories: () => ipcRenderer.invoke('chat:rebuild-memories'),
  addMemory: (input) => ipcRenderer.invoke('chat:add-memory', input),
  updateMemory: (id, input) => ipcRenderer.invoke('chat:update-memory', id, input),
  correctMemory: (id, action, input) => ipcRenderer.invoke('chat:correct-memory', id, action, input),
  deleteMemory: (id) => ipcRenderer.invoke('chat:delete-memory', id),
  clearMemory: () => ipcRenderer.invoke('chat:clear-memory'),
  getSharedLife: () => ipcRenderer.invoke('chat:get-shared-life'),
  rebuildSharedLife: () => ipcRenderer.invoke('chat:rebuild-shared-life'),
  updateEpisode: (id, input) => ipcRenderer.invoke('chat:update-episode', id, input),
  deleteEpisode: (id) => ipcRenderer.invoke('chat:delete-episode', id),
  setTopicStatus: (id, status) => ipcRenderer.invoke('chat:set-topic-status', id, status),
  deleteTopic: (id) => ipcRenderer.invoke('chat:delete-topic', id),
  getLifeHub: () => ipcRenderer.invoke('chat:get-life-hub'),
  rebuildLifeHub: () => ipcRenderer.invoke('chat:rebuild-life-hub'),
  addPerson: (input) => ipcRenderer.invoke('chat:add-person', input),
  updatePerson: (id, input) => ipcRenderer.invoke('chat:update-person', id, input),
  deletePerson: (id) => ipcRenderer.invoke('chat:delete-person', id),
  getContinuity: () => ipcRenderer.invoke('chat:get-continuity'),
  searchContinuity: (input) => ipcRenderer.invoke('chat:search-continuity', input),
  addProject: (input) => ipcRenderer.invoke('chat:add-project', input),
  updateProject: (id, input) => ipcRenderer.invoke('chat:update-project', id, input),
  deleteProject: (id) => ipcRenderer.invoke('chat:delete-project', id),
  addProjectStep: (projectId, input) => ipcRenderer.invoke('chat:add-project-step', projectId, input),
  updateProjectStep: (projectId, stepId, input) => ipcRenderer.invoke('chat:update-project-step', projectId, stepId, input),
  deleteProjectStep: (projectId, stepId) => ipcRenderer.invoke('chat:delete-project-step', projectId, stepId),
  addHabit: (input) => ipcRenderer.invoke('chat:add-habit', input),
  updateHabit: (id, input) => ipcRenderer.invoke('chat:update-habit', id, input),
  deleteHabit: (id) => ipcRenderer.invoke('chat:delete-habit', id),
  checkInHabit: (id, input) => ipcRenderer.invoke('chat:check-in-habit', id, input),
  getAssistantState: () => ipcRenderer.invoke('assistant:get-state'),
  saveAssistantSettings: (input) => ipcRenderer.invoke('assistant:save-settings', input),
  createAssistantBriefing: (type) => ipcRenderer.invoke('assistant:create-briefing', type),
  answerPromise: (id, response) => ipcRenderer.invoke('assistant:answer-promise', id, response),
  saveFocusReflection: (id, text) => ipcRenderer.invoke('assistant:reflect-focus', id, text),
  startFocusSession: (input) => ipcRenderer.invoke('assistant:start-focus', input),
  getKnowledgeState: () => ipcRenderer.invoke('knowledge:get-state'),
  searchKnowledge: (input) => ipcRenderer.invoke('knowledge:search', input),
  importKnowledgeFiles: (input) => ipcRenderer.invoke('knowledge:import-files', input),
  addKnowledgeNote: (input) => ipcRenderer.invoke('knowledge:add-note', input),
  addKnowledgeLibrary: (input) => ipcRenderer.invoke('knowledge:add-library', input),
  updateKnowledgeLibrary: (id, input) => ipcRenderer.invoke('knowledge:update-library', id, input),
  deleteKnowledgeLibrary: (id) => ipcRenderer.invoke('knowledge:delete-library', id),
  updateKnowledgeDocument: (id, input) => ipcRenderer.invoke('knowledge:update-document', id, input),
  deleteKnowledgeDocument: (id) => ipcRenderer.invoke('knowledge:delete-document', id),
  refreshKnowledge: () => ipcRenderer.invoke('knowledge:refresh'),
  locateSource: (input) => ipcRenderer.invoke('chat:locate-source', input),
  checkDatabase: () => ipcRenderer.invoke('chat:check-database'),
  repairDatabase: () => ipcRenderer.invoke('chat:repair-database'),
  listBackups: () => ipcRenderer.invoke('chat:list-backups'),
  createBackup: () => ipcRenderer.invoke('chat:create-backup'),
  restoreBackup: () => ipcRenderer.invoke('chat:restore-backup'),
  exportData: () => ipcRenderer.invoke('chat:export-data'),
  getLifeState: () => ipcRenderer.invoke('chat:get-life-state'),
  getMomentsState: () => ipcRenderer.invoke('chat:get-moments-state'),
  generateMoment: () => ipcRenderer.invoke('chat:generate-moment'),
  commentOnMoment: (input) => ipcRenderer.invoke('chat:comment-on-moment', input),
  addLifeItem: (input) => ipcRenderer.invoke('chat:add-life-item', input),
  toggleLifeItem: (id, completed) => ipcRenderer.invoke('chat:toggle-life-item', id, completed),
  deleteLifeItem: (id) => ipcRenderer.invoke('chat:delete-life-item', id),
  resetMind: () => ipcRenderer.invoke('chat:reset-mind'),
  refreshWeather: () => ipcRenderer.invoke('chat:refresh-weather'),
  sendProactiveGreeting: () => ipcRenderer.invoke('chat:send-proactive-greeting'),
  sendGirlfriendMessage: () => ipcRenderer.invoke('chat:send-girlfriend-message'),
  onShowChatSettings: (callback) => {
    ipcRenderer.on('chat:show-settings', () => callback());
  },
  onShowLifePanel: (callback) => {
    ipcRenderer.on('chat:show-life', () => callback());
  },
  onChatProactiveGreeting: (callback) => {
    ipcRenderer.on('chat:proactive-greeting', (_event, payload) => callback(payload));
  },
  onMomentsUpdated: (callback) => {
    ipcRenderer.on('chat:moments-updated', (_event, payload) => callback(payload));
  },
  onSharedLifeUpdated: (callback) => {
    ipcRenderer.on('chat:shared-life-updated', (_event, payload) => callback(payload));
  },
  onLifeHubUpdated: (callback) => {
    ipcRenderer.on('chat:life-hub-updated', (_event, payload) => callback(payload));
  },
  onContinuityUpdated: (callback) => {
    ipcRenderer.on('chat:continuity-updated', (_event, payload) => callback(payload));
  },
  onAssistantStateUpdated: (callback) => {
    ipcRenderer.on('assistant:state-updated', (_event, payload) => callback(payload));
  },
  onKnowledgeStateUpdated: (callback) => {
    ipcRenderer.on('knowledge:state-updated', (_event, payload) => callback(payload));
  },
  onAssistantSelectTab: (callback) => {
    ipcRenderer.on('assistant:select-tab', (_event, tab) => callback(tab));
  }
});

contextBridge.exposeInMainWorld('maiDiagnostics', {
  snapshot: () => ipcRenderer.invoke('diagnostics:snapshot'),
  openFolder: () => ipcRenderer.invoke('diagnostics:open-folder'),
  export: () => ipcRenderer.invoke('diagnostics:export'),
  reportError: kind => ipcRenderer.send('diagnostics:renderer-error', kind)
});
