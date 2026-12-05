const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const packageJson = require('../package.json');
const { initializeStorage, MEMORY_FILE, SETTINGS_FILE } = require('../src/persistence/storage');
const mainSource = fs.readFileSync(path.join(__dirname, '..', 'src/app/main.js'), 'utf8');

test('v7.1 keeps the stable app identity and packages offline companion and read-only historical Work data', () => {
  assert.equal(packageJson.version, '7.1.0');
  assert.equal(packageJson.build.appId, 'com.mai.sakurajima.desktop');
  assert.equal(packageJson.build.productName, 'Mai Sakurajima');
  for (const runtimeModule of [
    'src/app/window-manager.js',
    'src/life/assistant-ipc.js',
    'src/life/timer-ipc.js',
    'src/pet/pet-visibility.js',
    'src/persistence/automatic-backup-service.js',
    'src/persistence/json-persistence.js',
    'src/persistence/file-set-transaction.js',
    'src/persistence/api-key-storage.js',
    'src/chat/chat-turn-state.js',
    'src/life/companion-state.js',
    'src/chat/conversation-state.js',
    'src/chat/chat-service.js',
    'src/chat/chat-request-service.js',
    'src/chat/chat-history-boundary.js',
    'src/model/model-gateway.js',
    'src/model/model-provider-registry.js',
    'src/model/embedded-model-provider.js',
    'src/chat/attachments/workspace-capability-ipc.js',
    'src/archive/work-store.js',
    'src/diagnostics/smoke-diagnostics.js',
    'src/pet/wallpaper-catalog.js',
    'src/pet/avatar-catalog.js'
  ]) {
    assert.ok(packageJson.build.files.includes('src/**/*') && fs.existsSync(path.join(__dirname, '..', runtimeModule)), `${runtimeModule} must be packaged`);
  }
  assert.equal(packageJson.build.files.some(file => /voice|tts/.test(file)), false);
  assert.equal(fs.existsSync(path.join(__dirname, '..', 'voice-engine')), false);
  assert.equal(packageJson.build.files.includes('assets/wallpapers/**/*'), false);
  assert.equal(packageJson.build.files.includes('assets/avatars/**/*'), false);
  assert.ok(!packageJson.build.files.includes('action-ipc.js'));
  assert.ok(!packageJson.build.files.includes('agent/**/*'));
  assert.equal(packageJson.scripts['dist:portable'], undefined);
  assert.deepEqual(packageJson.build.win.target.map((target) => target.target), ['nsis']);
});

test('initializing v7 never overwrites an existing memory database or settings', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'mai-upgrade-test-'));
  try {
    const stableDirectory = path.join(root, 'Mai Sakurajima');
    fs.mkdirSync(stableDirectory, { recursive: true });
    const memoryText = JSON.stringify({ version: 6, facts: [{ id: 'keep-me', text: '必须保留的记忆' }] });
    const settingsText = JSON.stringify({ deepseek: { personality: 'open' } });
    fs.writeFileSync(path.join(stableDirectory, MEMORY_FILE), memoryText, 'utf8');
    fs.writeFileSync(path.join(stableDirectory, SETTINGS_FILE), settingsText, 'utf8');
    const app = {
      getPath(name) {
        if (name === 'appData') return root;
        if (name === 'userData') return path.join(root, 'Mai Sakurajima');
        throw new Error(`unexpected path: ${name}`);
      },
      setPath(name, value) {
        assert.equal(name, 'userData');
        assert.equal(value, stableDirectory);
      }
    };
    const storage = initializeStorage(app, []);
    assert.equal(storage.userDataDirectory, stableDirectory);
    assert.equal(fs.readFileSync(storage.memoryPath, 'utf8'), memoryText);
    assert.equal(fs.readFileSync(storage.settingsPath, 'utf8'), settingsText);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('v7 retains task archives without registering an action runtime', () => {
  assert.doesNotMatch(mainSource, /registerActionIpc|createProductionActionRuntimeManager/);
  assert.match(mainSource, /ipcMain\.handle\('archive:get-work'/);
  const { normalizeMemoryState } = require('../src/persistence/memory-schema');
  const archive = { id: 'retired', messages: [{ role: 'user', content: '旧任务' }] };
  const migrated = normalizeMemoryState({ agentSessions: [archive] });
  assert.equal(migrated.legacyAgentArchive[0].messages[0].content, '旧任务');
  assert.equal(migrated.legacyAgentArchive[0].source, 'retired-agent-v5');
  assert.deepEqual(normalizeMemoryState(migrated).legacyAgentArchive, migrated.legacyAgentArchive);
  assert.equal(Object.hasOwn(migrated, 'agentSessions'), false);
  const chatServiceSource = fs.readFileSync(path.join(__dirname, '..', 'src/chat/chat-service.js'), 'utf8');
  const memorySource = fs.readFileSync(path.join(__dirname, '..', 'src/memory/memory-engine.js'), 'utf8');
  assert.doesNotMatch(chatServiceSource, /action-runtime|agent\//i);
  assert.doesNotMatch(memorySource, /action-runtime|agent\//i);
});
