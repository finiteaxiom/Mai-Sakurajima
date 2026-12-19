const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { createWindowManager } = require('../src/app/window-manager');

class FakeWindow {
  constructor(options) {
    this.options = options;
    this.events = new Map();
    this.destroyed = false;
    this.minimized = false;
    this._webContents = {
      ipc: new (require('node:events').EventEmitter)(),
      mainFrame: {},
      id: FakeWindow.nextId++,
      sent: [],
      send: (channel, payload) => this.webContents.sent.push([channel, payload]),
      session: {
        setPermissionRequestHandler: (handler) => { this.permissionRequestHandler = handler; },
        setPermissionCheckHandler: (handler) => { this.permissionCheckHandler = handler; }
      }
    };
  }

  get webContents() {
    if (this.destroyed) throw new Error('Object has been destroyed');
    return this._webContents;
  }

  setAlwaysOnTop() {}
  setVisibleOnAllWorkspaces() {}
  setMenuBarVisibility() {}
  loadFile(file) { this.loadedFile = file; }
  once(name, handler) { this.events.set(name, handler); }
  on(name, handler) { this.events.set(name, handler); }
  isDestroyed() { return this.destroyed; }
  isMinimized() { return this.minimized; }
  restore() { this.minimized = false; }
  show() {}
  showInactive() {}
  focus() {}
  hide() {}
  getPosition() { return [31, 47]; }
  getBounds() { return { x: 31, y: 47 }; }
  setPosition() {}
}
FakeWindow.nextId = 1;

function createHarness(workAreaSize = { width: 1920, height: 1040 }) {
  const state = { main: null, chat: null, timer: null, assistant: null, tray: null };
  let stopped = 0;
  const closedWebContentsIds = [];
  const manager = createWindowManager({
    screen: { getPrimaryDisplay: () => ({ workAreaSize }) },
    app: { quit() {} },
    BrowserWindow: FakeWindow,
    Menu: { buildFromTemplate: (items) => ({ items, popup() {} }) },
    Tray: class { setToolTip() {} setContextMenu() {} on() {} },
    nativeImage: { createFromPath: () => ({ isEmpty: () => true }) },
    path,
    rootDirectory: '/mai',
    windowWidth: 310,
    windowHeight: 390,
    getMainWindow: () => state.main,
    setMainWindow: (window) => { state.main = window; },
    getChatWindow: () => state.chat,
    setChatWindow: (window) => { state.chat = window; },
    getTimerWindow: () => state.timer,
    setTimerWindow: (window) => { state.timer = window; },
    getAssistantWindow: () => state.assistant,
    setAssistantWindow: (window) => { state.assistant = window; },
    getTray: () => state.tray,
    setTray: (tray) => { state.tray = tray; },
    getSettings: () => ({ alwaysOnTop: true, position: null, deepseek: {} }),
    isQuitting: () => false,
    positionIsVisible: () => false,
    defaultPosition: () => ({ x: 100, y: 200 }),
    applyInvisibleOpacity() {},
    saveSettings() {},
    onChatClosed: (senderId) => { stopped += 1; closedWebContentsIds.push(senderId); },
    publicReminderState: () => ({ active: false }),
    reminderMenuLabel: () => '',
    cancelReminder() {},
    applyLoginSetting() {},
    scheduleProactiveGreeting() {},
    resetRelationshipWaiting() {},
    saveMemory() {},
    scheduleGirlfriendFollowUp() {},
    setInvisibleMode() {},
    requestQuit() {}
  });
  return { manager, state, stopped: () => stopped, closedWebContentsIds };
}

test('window manager creates the pet window with the existing secure preload boundary', () => {
  const { manager, state } = createHarness();
  manager.createWindow();
  assert.equal(state.main.options.width, 310);
  assert.equal(state.main.options.x, 100);
  assert.equal(state.main.options.webPreferences.contextIsolation, true);
  assert.equal(state.main.options.webPreferences.nodeIntegration, false);
  assert.equal(state.main.options.webPreferences.sandbox, true);
  assert.match(state.main.loadedFile, /renderer[\\/]index\.html$/);
});

test('Chat starts in widescreen where space permits and adapts to smaller desktops', () => {
  for (const [width, height] of [[1920, 1040], [1280, 760], [1024, 710]]) {
    const { manager, state } = createHarness({ width, height });
    manager.openChat();
    const options = state.chat.options;
    assert.equal(options.useContentSize, true);
    assert.ok(options.width <= width && options.height <= height);
    assert.ok(options.width >= 900 && options.height >= 640);
    if (width === 1920) assert.deepEqual([options.width, options.height], [1280, 720]);
    assert.notEqual(options.resizable, false);
  }
});

test('Windows chat reserves native controls and accepts caption contrast only from its main frame', {skip: process.platform !== 'win32'}, () => {
  const { manager, state } = createHarness();
  manager.openChat();
  const { options, webContents } = state.chat;
  assert.equal(options.titleBarStyle, 'hidden');
  assert.equal(options.titleBarOverlay.color, '#00000000');
  const updates = [];
  state.chat.setTitleBarOverlay = value => updates.push(value);
  const send = (senderFrame, tone) => webContents.ipc.emit('chat:caption-tone', { senderFrame }, tone);
  send({}, true);
  send(webContents.mainFrame, 'dark');
  send(webContents.mainFrame, true);
  send(webContents.mainFrame, false);
  assert.deepEqual(updates, [{symbolColor: '#f7f3fa'}, {symbolColor: options.titleBarOverlay.symbolColor}]);
});

test('window manager denies media permission and preserves Chat close ownership', () => {
  const { manager, state, stopped, closedWebContentsIds } = createHarness();
  manager.openChat();
  const chat = state.chat;
  let granted;
  chat.permissionRequestHandler(chat.webContents, 'media', value => { granted = value; });
  assert.equal(granted, false);
  assert.equal(chat.permissionCheckHandler(chat.webContents, 'media'), false);
  assert.equal(chat.permissionCheckHandler({ id: 999 }, 'media'), false);
  const contents = chat.webContents;
  contents.getURL = () => require('node:url').pathToFileURL(chat.loadedFile).href;
  const request = (source, isMainFrame) => {
    chat.permissionRequestHandler(source, 'fullscreen', value => { granted = value; }, { isMainFrame });
    return granted;
  };
  assert.equal(request(contents, true), true);
  assert.equal(request(contents, false), false);
  assert.equal(request({}, true), false);
  contents.getURL = () => 'about:blank';
  assert.equal(request(contents, true), false);
  const capturedWebContentsId = chat.webContents.id;
  chat.destroyed = true;
  chat.events.get('closed')();
  assert.equal(state.chat, null);
  assert.equal(stopped(), 1);
  assert.deepEqual(closedWebContentsIds, [capturedWebContentsId]);
});

test('pet context menu keeps common actions at the top level and groups secondary controls', () => {
  const { manager } = createHarness();
  const menu = manager.buildMenu();
  assert.deepEqual(
    menu.items.filter((item) => item.label).map((item) => item.label),
    ['和麻衣聊天…', '召唤麻衣', '互动', '衣橱与动作…', '状态与陪伴', '设置与管理', '暂时隐藏', '退出 Mai Sakurajima']
  );
  const interaction = menu.items.find((item) => item.label === '互动');
  const companion = menu.items.find((item) => item.label === '状态与陪伴');
  const management = menu.items.find((item) => item.label === '设置与管理');
  assert.equal(interaction.submenu[0].label, '摸摸头');
  assert.ok(companion.submenu.some((item) => item.label === '主动聊天' && item.type === 'checkbox'));
  assert.ok(management.submenu.some((item) => item.label === '模型与聊天设置…'));
});

test('wardrobe is a reusable independent window; closing it does not close Chat', () => {
  const { manager, stopped } = createHarness();
  manager.openChat(); manager.openWardrobe();
  const first = manager.getWardrobeWindow();
  manager.openWardrobe(); assert.equal(manager.getWardrobeWindow(), first);
  assert.equal(first.options.webPreferences.sandbox, true);
  first.destroyed = true; first.events.get('closed')();
  assert.equal(manager.getWardrobeWindow(), null); assert.equal(stopped(), 0);
  manager.openWardrobe(); assert.notEqual(manager.getWardrobeWindow(), first);
});
