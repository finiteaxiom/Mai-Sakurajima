const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createBackupBundle } = require('../src/persistence/backup-engine');
const { restoreBackupFile } = require('../src/persistence/backup-restore');
const { createConversationState } = require('../src/chat/conversation-state');
const { createSessionService } = require('../src/chat/session-service');
const { normalizeSession, sessionTitleFromMessages } = require('../src/chat/session-record');

test('restore publishes committed sessions to the existing session service', (t) => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'mai-session-restore-'));
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }));
  const local = name => path.join(directory, name);
  const paths = {
    memory: local('memory.json'), settings: local('settings.json'), knowledge: local('knowledge.json'),
    work: local('work.json'), wallpaper: local('wallpaper.jpg'),
    avatars: { mai: local('mai.jpg'), user: local('user.jpg') }
  };
  let live = { activeSessionId: 'original', sessions: [normalizeSession({ id: 'original' })] };
  const invalidations = [];
  const sessions = createSessionService({
    getMemoryState: () => live,
    conversationState: createConversationState({
      createSession: () => normalizeSession({}), sessionTitleFromMessages, maxSessions: 10
    }),
    chatAttachmentGateway: { clear: () => invalidations.push('clear') },
    chatRequestLifecycle: { cancelSession: (...args) => invalidations.push(args) },
    saveMemory() {}
  });
  const backupPath = local('backup.json');
  const bundle = createBackupBundle({
    memory: { activeSessionId: 'first', sessions: [{ id: 'first' }, { id: 'second' }] }
  });
  fs.writeFileSync(backupPath, JSON.stringify(bundle));
  const transitions = [];
  const response = restoreBackupFile(backupPath, {
    paths, userDataDirectory: directory,
    snapshotUserDataForBackup: () => ({ memory: live }),
    normalizeAppearanceSettings: (input) => input,
    beforeCommit() {
      assert.equal(sessions.getSession().id, 'original');
      assert.equal(fs.existsSync(paths.memory), false);
    },
    setProtectionState: (state) => transitions.push(state),
    adoptState(state) {
      assert.deepEqual(JSON.parse(fs.readFileSync(paths.memory)), JSON.parse(JSON.stringify(state.memory)));
      live = state.memory;
    },
    refreshViews: () => ({ chat: sessions.publicChatState() })
  });
  assert.deepEqual(transitions, ['restore-in-progress', 'ready']);
  assert.equal(response.chat.activeSessionId, 'first');
  sessions.selectChatSession('first');
  assert.deepEqual(invalidations, []);
  sessions.selectChatSession('second');
  assert.deepEqual(invalidations, ['clear', ['first', 'session_switched']]);
});
