// 创建并管理桌宠、Chat、计时、助手和衣橱窗口及托盘；通过回调交由 Main 处理业务生命周期。
const petCatalog = require('../renderer/pet/pet-catalog');

function createWindowManager({
  desktopScenes, setQuietHours,
  app,
  screen,
  BrowserWindow,
  Menu,
  Tray,
  nativeImage,
  path,
  rootDirectory,
  windowWidth,
  windowHeight,
  getMainWindow,
  setMainWindow,
  getChatWindow,
  setChatWindow,
  getTimerWindow,
  setTimerWindow,
  getTray,
  setTray,
  getSettings,
  isQuitting,
  positionIsVisible,
  defaultPosition,
  applyInvisibleOpacity,
  saveSettings,
  onChatClosed,
  publicReminderState,
  reminderMenuLabel,
  cancelReminder,
  applyLoginSetting,
  scheduleProactiveGreeting,
  resetRelationshipWaiting,
  saveMemory,
  scheduleGirlfriendFollowUp,
  setInvisibleMode,
  requestQuit
}) {
  const assetPath = (...parts) => path.join(rootDirectory, ...parts);
  let wardrobeWindow = null;
  let miniature = desktopScenes?.state.size || 0;
  const createWebPreferences = () => ({
    preload: assetPath('src/app/preload.js'),
    contextIsolation: true,
    nodeIntegration: false,
    sandbox: true
  });

  function createWindow() {
    const settings = getSettings();
    const storedPosition = positionIsVisible(settings.position) ? settings.position : defaultPosition();
    const mainWindow = new BrowserWindow({
      width: windowWidth,
      height: windowHeight,
      x: storedPosition.x,
      y: storedPosition.y,
      transparent: true,
      frame: false,
      resizable: false,
      maximizable: false,
      minimizable: false,
      fullscreenable: false,
      skipTaskbar: true,
      alwaysOnTop: settings.alwaysOnTop,
      hasShadow: false,
      show: false,
      backgroundColor: '#00000000',
      title: 'Mai Sakurajima',
      icon: assetPath('assets', 'mai-icon.png'),
      webPreferences: createWebPreferences()
    });
    setMainWindow(mainWindow);

    mainWindow.setAlwaysOnTop(settings.alwaysOnTop, 'screen-saver');
    mainWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
    mainWindow.setMenuBarVisibility(false);
    mainWindow.loadFile(assetPath('src/renderer', 'index.html'));
    mainWindow.once('ready-to-show', () => {
      mainWindow.showInactive();
      desktopScenes?.apply();
      if (miniature) mainWindow.webContents.send('pet:miniature', miniature);
      applyInvisibleOpacity();
      mainWindow.webContents.send('pet:action', process.argv.includes('--startup') ? 'wake' : 'hello');
    });
    mainWindow.on('close', (event) => {
      if (!isQuitting()) {
        event.preventDefault();
        mainWindow.hide();
      }
    });
    mainWindow.on('moved', persistPosition);
  }

  function openChat(showSettings = false, showLife = false) {
    let chatWindow = getChatWindow();
    if (chatWindow && !chatWindow.isDestroyed()) {
      if (chatWindow.isMinimized()) chatWindow.restore();
      chatWindow.show();
      chatWindow.focus();
      if (showSettings) chatWindow.webContents.send('chat:show-settings');
      if (showLife) chatWindow.webContents.send('chat:show-life');
      return;
    }
    // Reserve space for the native frame. Keep small displays usable without locking resizing.
    const area = screen?.getPrimaryDisplay().workAreaSize ?? { width: 1366, height: 800 };
    const width = Math.max(900, Math.min(1280, area.width - 32, Math.floor((area.height - 56) * 16 / 9)));
    chatWindow = new BrowserWindow({
      useContentSize: true,
      width,
      height: Math.max(640, Math.round(width * 9 / 16)),
      minWidth: 900,
      minHeight: 640,
      ...(process.platform === 'win32' && {
        titleBarStyle: 'hidden',
        titleBarOverlay: { color: '#00000000', symbolColor: '#393441', height: 48 }
      }),
      show: false,
      autoHideMenuBar: true,
      backgroundColor: '#ffffff',
      title: 'Mai Sakurajima · 陪伴与对话',
      icon: assetPath('assets', 'mai-icon.png'),
      webPreferences: createWebPreferences()
    });
    setChatWindow(chatWindow);
    if (process.platform === 'win32') {
      chatWindow.webContents.ipc?.on('chat:caption-tone', (event, dark) => {
        if (typeof dark !== 'boolean' || chatWindow.isDestroyed() ||
            event.senderFrame !== chatWindow.webContents.mainFrame) return;
        chatWindow.setTitleBarOverlay({ symbolColor: dark ? '#f7f3fa' : '#393441' });
      });
    }
    const chatWebContentsId = chatWindow.webContents.id;

    // Only the local Chat main frame may enter HTML fullscreen.
    const chatSession = chatWindow.webContents.session;
    const chatUrl = require('node:url').pathToFileURL(assetPath('src/renderer', 'chat.html')).href;
    const allowFullscreen = (contents, permission, details) =>
      permission === 'fullscreen' && !!chatWindow && !chatWindow.isDestroyed() &&
      contents === chatWindow.webContents && contents.getURL() === chatUrl &&
      details?.isMainFrame === true;
    chatSession.setPermissionRequestHandler((contents, permission, callback, details) =>
      callback(allowFullscreen(contents, permission, details)));
    chatSession.setPermissionCheckHandler((contents, permission, origin, details) =>
      allowFullscreen(contents, permission, details));
    chatWindow.setMenuBarVisibility(false);
    chatWindow.loadFile(assetPath('src/renderer', 'chat.html'));
    chatWindow.once('ready-to-show', () => {
      if (process.env.MAI_CLOSE_CHAT_SMOKE === '1') {
        chatWindow?.hide();
        return;
      }
      chatWindow?.show();
      if (showSettings) chatWindow?.webContents.send('chat:show-settings');
      if (showLife) chatWindow?.webContents.send('chat:show-life');
    });
    chatWindow.on('closed', () => {
      onChatClosed(chatWebContentsId);
      setChatWindow(null);
    });
  }

  function openTimerWindow() {
    let timerWindow = getTimerWindow();
    if (timerWindow && !timerWindow.isDestroyed()) {
      if (timerWindow.isMinimized()) timerWindow.restore();
      timerWindow.show();
      timerWindow.focus();
      timerWindow.webContents.send('timer:state', publicReminderState());
      return;
    }
    timerWindow = new BrowserWindow({
      width: 520,
      height: 700,
      minWidth: 440,
      minHeight: 620,
      resizable: true,
      show: false,
      autoHideMenuBar: true,
      backgroundColor: '#ffffff',
      title: '麻衣的番茄钟',
      icon: assetPath('assets', 'mai-icon.png'),
      webPreferences: createWebPreferences()
    });
    setTimerWindow(timerWindow);
    timerWindow.setMenuBarVisibility(false);
    timerWindow.loadFile(assetPath('src/renderer', 'timer.html'));
    timerWindow.once('ready-to-show', () => timerWindow?.show());
    timerWindow.on('closed', () => setTimerWindow(null));
  }

  function openAssistantWindow(initialTab = 'today') {
    openChat();
    const chat = getChatWindow();
    const select = () => chat.webContents.send('assistant:select-tab', initialTab);
    if (chat.webContents.isLoadingMainFrame()) chat.webContents.once('did-finish-load', select);
    else select();
  }

  function openWardrobe() {
    if (wardrobeWindow && !wardrobeWindow.isDestroyed()) {
      if (wardrobeWindow.isMinimized()) wardrobeWindow.restore();
      wardrobeWindow.show(); wardrobeWindow.focus(); return;
    }
    wardrobeWindow = new BrowserWindow({
      width: 760, height: 780, minWidth: 600, minHeight: 640,
      show: false, autoHideMenuBar: true, backgroundColor: '#FAF9F7',
      title: 'Mai · 衣橱与动作', icon: assetPath('assets', 'mai-icon.png'),
      webPreferences: createWebPreferences()
    });
    wardrobeWindow.loadFile(assetPath('src/renderer', 'wardrobe.html'));
    wardrobeWindow.once('ready-to-show', () => wardrobeWindow?.show());
    wardrobeWindow.on('closed', () => { wardrobeWindow = null; });
  }

  function persistPosition() {
    const mainWindow = getMainWindow();
    if (!mainWindow || mainWindow.isDestroyed()) return;
    const [x, y] = mainWindow.getPosition();
    getSettings().position = { x, y };
    saveSettings();
  }

  function showPet(action = 'hello') {
    const mainWindow = getMainWindow();
    if (!mainWindow || mainWindow.isDestroyed()) return;
    if (!positionIsVisible({ x: mainWindow.getBounds().x, y: mainWindow.getBounds().y })) {
      const position = defaultPosition();
      mainWindow.setPosition(position.x, position.y);
    }
    mainWindow.showInactive();
    mainWindow.setAlwaysOnTop(getSettings().alwaysOnTop, 'screen-saver');
    applyInvisibleOpacity();
    mainWindow.webContents.send('pet:action', action);
  }

  function sendAction(action) {
    showPet(action);
  }

  function actionMenuItems() {
    const outfit = petCatalog.get(petCatalog.normalize(getSettings().petWardrobe?.outfitId));
    return [
      { label: '摸摸头', click: () => sendAction('pet') },
      { type: 'separator' },
      { label: '让她偷懒一会儿', click: () => sendAction('lazy') },
      { label: '让她睡一会儿', click: () => sendAction('sleep') },
      { label: '给她吃零食', click: () => sendAction('snack') },
      { label: '一起学习', click: () => sendAction('study') },
      { label: '一起认真工作', click: () => sendAction('work') },
      { type: 'separator' },
      { label: outfit.primary, click: () => sendAction('outfitPrimary') },
      { label: outfit.secondary, click: () => sendAction('outfitSecondary') }
    ];
  }

  function buildMenu() {
    const settings = getSettings();
    const reminderItems = publicReminderState().active
      ? [
          { label: reminderMenuLabel(), enabled: false },
          { label: '取消当前提醒', click: cancelReminder }
        ]
      : [];
    return Menu.buildFromTemplate([
      { label: '和麻衣聊天…', click: () => openChat(false) },
      { label: '召唤麻衣', click: () => showPet('hello') },
      { type: 'separator' },
      { label: '互动', submenu: actionMenuItems() },
      { label: '衣橱与动作…', click: openWardrobe },
      {
        label: '状态与陪伴',
        submenu: [
          {
            label: settings.deepseek?.quietUntil > Date.now() ? '恢复主动联系' : '安静到明早 8 点',
            click: () => {
              try { setQuietHours(!(getSettings().deepseek.quietUntil > Date.now())); }
              catch { console.warn('未能保存主动联系偏好'); }
            }
          },
          {
            label: '海边小屋',
            submenu: ['仅桌宠','小','中','大'].map((label,size) => ({
              label, type:'radio', checked: miniature === size,
              click: () => {
                desktopScenes?.configure({size});
                miniature = size;
                const pet = getMainWindow();
                if (pet && !pet.isDestroyed()) pet.webContents.send('pet:miniature', size);
                refreshTrayMenu();
              }
            }))
          },
          {
            label:'锁定小屋位置',type:'checkbox',checked:!!desktopScenes?.state.lock,
            click:item=>{desktopScenes?.configure({lock:item.checked});refreshTrayMenu()}
          },
          {
            label:'小屋鼠标穿透（托盘取消）',type:'checkbox',checked:!!desktopScenes?.state.pass,
            click:item=>{desktopScenes?.configure({pass:item.checked});refreshTrayMenu()}
          },
          { label:'停止动态壁纸',click:()=>desktopScenes?.wallpaper('off') },
          {
            label: '始终置顶', type: 'checkbox', checked: settings.alwaysOnTop,
            click: (item) => {
              settings.alwaysOnTop = item.checked;
              getMainWindow()?.setAlwaysOnTop(item.checked, 'screen-saver');
              saveSettings();
              refreshTrayMenu();
            }
          },
          {
            label: '主动聊天', type: 'checkbox', checked: settings.deepseek.proactiveGreetingEnabled !== false,
            click: (item) => {
              settings.deepseek.proactiveGreetingEnabled = item.checked;
              saveSettings();
              scheduleProactiveGreeting(true);
              refreshTrayMenu();
            }
          },
          {
            label: '女友陪伴模式', type: 'checkbox', checked: settings.deepseek.girlfriendModeEnabled === true,
            click: (item) => {
              settings.deepseek.girlfriendModeEnabled = item.checked;
              saveSettings();
              if (!item.checked) {
                resetRelationshipWaiting();
                saveMemory();
              }
              scheduleProactiveGreeting(true);
              scheduleGirlfriendFollowUp();
              refreshTrayMenu();
            }
          },
          { label: '青春期综合征模式', type: 'checkbox', checked: settings.invisibleMode === true, click: (item) => setInvisibleMode(item.checked) },
          { type: 'separator' },
          {
            label: '重置到右下角', click: () => {
              const position = defaultPosition();
              getMainWindow()?.setPosition(position.x, position.y);
              persistPosition();
              showPet('jump');
            }
          }
        ]
      },
      {
        label: '设置与管理',
        submenu: [
          { label: '共同生活与资料库…', click: () => openAssistantWindow('today') },
          { label: '共同生活面板…', click: () => openChat(false, true) },
          { label: '设置提醒 / 番茄钟…', click: openTimerWindow },
          ...reminderItems,
          { type: 'separator' },
          { label: '模型与聊天设置…', click: () => openChat(true) },
          {
            label: '开机自动召唤', type: 'checkbox', checked: settings.openAtLogin,
            click: (item) => {
              applyLoginSetting(item.checked);
              refreshTrayMenu();
            }
          }
        ]
      },
      { type: 'separator' },
      { label: '暂时隐藏', click: () => getMainWindow()?.hide() },
      { type: 'separator' },
      { label: '退出 Mai Sakurajima', click: requestQuit }
    ]);
  }

  function refreshTrayMenu() {
    getTray()?.setContextMenu(buildMenu());
  }

  function createTrayImage() {
    let trayImage = nativeImage.createFromPath(assetPath('assets', 'mai-icon.png'));
    if (!trayImage.isEmpty()) trayImage = trayImage.resize({ width: 32, height: 32, quality: 'best' });
    return trayImage;
  }

  function createTray() {
    const tray = new Tray(createTrayImage());
    setTray(tray);
    tray.setToolTip('Mai Sakurajima · 她一直在陪着你');
    refreshTrayMenu();
    tray.on('click', () => showPet('hello'));
    tray.on('double-click', () => showPet('jump'));
  }

  return {
    createWindow,
    openChat,
    openTimerWindow,
    openAssistantWindow,
    openWardrobe,
    getWardrobeWindow: () => wardrobeWindow,
    persistPosition,
    showPet,
    buildMenu,
    refreshTrayMenu,
    createTray
  };
}

module.exports = { createWindowManager };
