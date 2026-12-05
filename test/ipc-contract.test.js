'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const Module = require('node:module');
const path = require('node:path');

function loadPreloadContract() {
  const invokes = [];
  const sends = [];
  const listeners = new Map();
  let exposed = null;
  let diagnostics = null;
  let wardrobe = null;
  const electronMock = {
    contextBridge: {
      exposeInMainWorld(name, api) {
        assert.ok(['maiPet', 'maiDiagnostics', 'maiWardrobe'].includes(name));
        if (name === 'maiPet') exposed = api;
        else if (name === 'maiDiagnostics') diagnostics = api;
        else wardrobe = api;
      }
    },
    ipcRenderer: {
      invoke(channel, ...args) {
        invokes.push({ channel, args });
        return Promise.resolve({ channel, args });
      },
      send(channel, ...args) {
        sends.push({ channel, args });
      },
      on(channel, listener) {
        listeners.set(channel, listener);
      },
      removeListener(channel, listener) {
        if (listeners.get(channel) === listener) listeners.delete(channel);
      }
    }
  };
  const originalLoad = Module._load;
  Module._load = function mockedLoad(request, parent, isMain) {
    if (request === 'electron') return electronMock;
    return originalLoad.call(this, request, parent, isMain);
  };
  try {
    const preloadPath = path.join(__dirname, '..', 'src/app/preload.js');
    delete require.cache[require.resolve(preloadPath)];
    require(preloadPath);
  } finally {
    Module._load = originalLoad;
  }
  return { api: exposed, diagnostics, wardrobe, invokes, sends, listeners };
}

test('preload exposes companion Chat and a read-only archive', async () => {
  const { api, invokes } = loadPreloadContract();
  const payload = { runtimeMode: 'chat', sessionId: 'session-1', messages: [{ role: 'user', content: 'hello' }] };
  await api.sendChat(payload);
  await api.cancelChatRequest('session-1');
  await api.getChatState();
  await api.selectChatSession('session-2');
  await api.renameChatSession('session-2', 'renamed');
  await api.setWallpaper('custom');
  await api.chooseCustomWallpaper();
  await api.clearCustomWallpaper();
  await api.chooseCustomAvatar('mai');
  await api.clearCustomAvatar('user');
  await api.getWorkArchive();
  await api.getWorkArchive('s1');
  await api.selectChatAttachment({ sessionId: 'session-1' });
  await api.removeChatAttachment({ sessionId: 'session-1', id: 'one-time' });
  assert.deepEqual(invokes, [
    { channel: 'chat:send', args: [payload] },
    { channel: 'chat:cancel-current-request', args: ['session-1'] },
    { channel: 'chat:get-state', args: [] },
    { channel: 'chat:select-session', args: ['session-2'] },
    { channel: 'chat:rename-session', args: ['session-2', 'renamed'] },
    { channel: 'chat:set-wallpaper', args: ['custom'] },
    { channel: 'chat:choose-custom-wallpaper', args: [] },
    { channel: 'chat:clear-custom-wallpaper', args: [] },
    { channel: 'chat:choose-custom-avatar', args: ['mai'] },
    { channel: 'chat:clear-custom-avatar', args: ['user'] },
    { channel: 'archive:get-work', args: [undefined] },
    { channel: 'archive:get-work', args: ['s1'] },
    { channel: 'chat-attachment:select', args: [{ sessionId: 'session-1' }] },
    { channel: 'chat-attachment:remove', args: [{ sessionId: 'session-1', id: 'one-time' }] }
  ]);
  assert.equal(api.cancelAction, undefined);
  assert.equal(api.respondAgentApproval, undefined);
});

test('preload omits retired action, project management and voice APIs', () => {
  const { api } = loadPreloadContract();
  assert.deepEqual(Object.keys(api).filter(key => /voice|^(?:getAction|executeAction|configureAction|onActionSession|onAgent|selectAction|listAction|previewAction|cancelAction)|WorkProject|WorkSession|WorkData/i.test(key)), []);
});

test('diagnostic preload exposes fixed operations without filesystem or export path input', async () => {
  const { diagnostics, invokes, sends } = loadPreloadContract();
  await diagnostics.snapshot('ignored'); await diagnostics.openFolder('ignored'); await diagnostics.export('ignored'); diagnostics.reportError('script-error');
  assert.deepEqual(invokes, ['snapshot','open-folder','export'].map(name => ({channel:`diagnostics:${name}`,args:[]})));
  assert.deepEqual(sends, [{channel:'diagnostics:renderer-error',args:['script-error']}]);
});

test('wardrobe preload exposes only fixed operations and detachable notifications', async () => {
  const { wardrobe, invokes, listeners } = loadPreloadContract();
  await wardrobe.open(); await wardrobe.get(); await wardrobe.set('school');
  assert.deepEqual(invokes, [
    { channel: 'wardrobe:open', args: [] }, { channel: 'wardrobe:get', args: [] },
    { channel: 'wardrobe:set', args: ['school'] }
  ]);
  let received;
  const detach = wardrobe.onChanged(state => { received = state; });
  listeners.get('wardrobe:changed')({}, { outfitId: 'school' });
  assert.deepEqual(received, { outfitId: 'school' }); detach();
  assert.equal(listeners.has('wardrobe:changed'), false);
});
