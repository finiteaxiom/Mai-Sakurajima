'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { registerChatAttachmentIpc } = require('../src/chat/attachments/workspace-capability-ipc');

test('only the Chat frame may select a file with the native picker or remove its token', async () => {
  const handlers = new Map();
  const calls = [];
  registerChatAttachmentIpc({
    ipcMain: { handle: (name, callback) => handlers.set(name, callback) },
    isChatSender: event => event.sender === 'chat',
    gateway: {
      select: (...args) => { calls.push(args); return { id: 'token' }; },
      remove: (...args) => { calls.push(args); }
    }
  });
  assert.deepEqual([...handlers.keys()].sort(), ['chat-attachment:image', 'chat-attachment:remove', 'chat-attachment:save-region', 'chat-attachment:select']);
  assert.equal((await handlers.get('chat-attachment:image')({}, { sessionId: 'first' })).ok, false);
  const select = handlers.get('chat-attachment:select');
  assert.equal((await select({}, { sessionId: 'first' })).ok, false);
  assert.deepEqual(await select({ sender: 'chat' }, { sessionId: 'first', path: 'injected.txt' }), { ok: true, attachment: { id: 'token' } });
  assert.deepEqual(await handlers.get('chat-attachment:remove')({ sender: 'chat' }, { sessionId: 'first', id: 'token' }), { ok: true });
  assert.deepEqual(calls, [['first'], ['first', 'token']]);
});
