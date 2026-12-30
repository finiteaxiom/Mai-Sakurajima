'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createConversationState } = require('../src/chat/conversation-state');
const { normalizeSession, sessionTitleFromMessages } = require('../src/chat/session-record');
const { createSessionService } = require('../src/chat/session-service');
const { createChatRequestLifecycle } = require('../src/chat/chat-request-lifecycle');
const { createChatTurnStateWriter } = require('../src/chat/chat-turn-state');
const { ChatService } = require('../src/chat/chat-service');
const { registerChatIpc } = require('../src/chat/chat-ipc');
const { ChatAttachmentGateway } = require('../src/chat/attachments/workspace-capability-gateway');
const { createSharedLifeService } = require('../src/life/shared-life-service');
const { normalizeMemoryState } = require('../src/persistence/memory-schema');
const { createMemoryStore } = require('../src/persistence/memory-store');
const { createBackupBundle, validateBackupBundle } = require('../src/persistence/backup-engine');
const { timelineContext } = require('../src/chat/chat-timeline');

function message(id, role, content, localTime) {
  return { id, role, content, createdAt: new Date(localTime).toISOString() };
}

function fixture(options = {}) {
  let sequence = 0;
  const data = { memory: normalizeMemoryState({
    activeSessionId: 'live',
    facts: [{ id: 'fact', text: '喜欢热茶', sourceMessageId: 'm1' }],
    sessions: [
      { id: 'live', messages: [
        message('m3', 'user', 'One', '2026-10-11T00:00:00'),
        message('m4', 'assistant', '第二段', '2026-10-11T00:00:00')
      ] },
      { id: 'old', title: '手动命名', messages: [
        message('m1', 'user', '喜欢热茶', '2026-10-09T23:59:59'),
        message('m2', 'assistant', '{"reply":"one 杯","memories":["隐藏字段"]}', '2026-10-10T00:00:00')
      ] }
    ],
    legacyAgentArchive: [{ messages: [message('archive', 'user', '不要带入', '2026-10-11T01:00:00')] }]
  }) };
  const chatAttachmentGateway = new ChatAttachmentGateway({
    assertActiveSession: id => assert.equal(id, data.memory.activeSessionId),
    prepareImage: () => ({ pixels: () => Buffer.from('image-only') })
  });
  const conversationState = createConversationState({
    createSession: () => normalizeSession({ id: 'segment-' + ++sequence }),
    sessionTitleFromMessages, maxSessions: 2, maxMessages: 2, autoContinue: true,
    canContinueProactively: () => !chatAttachmentGateway.hasSelection()
  });
  const chatRequestLifecycle = createChatRequestLifecycle();
  const getMemoryState = () => data.memory;
  const saveMemory = options.saveMemory || (() => {});
  const sessions = createSessionService({
    getMemoryState, conversationState, chatAttachmentGateway, chatRequestLifecycle, saveMemory,
    cancelFollowUp() {}, scheduleGirlfriendFollowUp() {}
  });
  const writer = createChatTurnStateWriter({
    getMemoryState, setMemoryState: value => { data.memory = value; }, conversationState,
    createId: () => 'generated-' + ++sequence, saveMemory
  });
  const requests = [];
  const service = new ChatService({
    sanitizeMessages: rows => rows,
    directReply: options.directReply || (() => null),
    requestReply: async rows => {
      requests.push(rows);
      return { content: '保存了回复' };
    },
    noteUserReply() {}, appendConversationHistory: writer.appendConversationHistory,
    applyReplyState: writer.applyReplyState, mergeCommitments() {},
    extractExplicitMemories: () => [], mergeCandidateMemories() {},
    captureTurnState: () => structuredClone(data.memory),
    restoreTurnState: value => { data.memory = value; },
    saveTurnState: saveMemory, broadcastLifeHubState() {}, publicSessions: sessions.publicSessions
  });
  const event = { sender: { id: 123 } };
  const handlers = new Map();
  registerChatIpc({
    ...sessions, data, chatRequestLifecycle, conversationState, chatAttachmentGateway,
    sanitizeMessages: rows => rows, createLlmDiagnostic() {}, getChatService: () => service,
    assertProductDataWritable: options.assertWritable || (() => {}),
    isChatAttachmentSender: sender => event === sender,
    ipcMain: { handle: (name, handler) => handlers.set(name, handler) }
  });
  return {
    data, sessions, conversationState, chatRequestLifecycle, chatAttachmentGateway, requests,
    call: (name, input, sender = event) => handlers.get('chat:' + name)(sender, input)
  };
}

test('timeline paginates equal timestamps, searches visible content and locates without changing the active session', () => {
  const { data, sessions, call, conversationState } = fixture({ saveMemory: () => assert.fail('unexpected write') });
  const original = structuredClone(data.memory);
  const recent = call('get-timeline', { limit: 1 });
  assert.equal(recent.total, 4);
  assert.equal(recent.hasOlder, true);
  assert.equal(recent.hasNewer, false);
  assert.equal(recent.messages[0].id, 'm4');
  const older = call('get-timeline', { before: recent.messages[0].cursor, limit: 2 });
  assert.deepEqual(older.messages.map(row => row.id), ['m2', 'm3']);
  assert.equal(older.messages[0].sessionId, 'old');
  assert.equal(older.messages[0].content, 'one 杯');
  assert.equal(call('get-timeline', { keyword: '隐藏字段' }).total, 0);
  assert.equal(call('get-timeline', { keyword: 'ONE' }).total, 2);
  assert.equal(call('get-timeline', { from: '2026-10-10', to: '2026-10-10' }).total, 1);
  assert.deepEqual(call('get-timeline', { ids: ['m1', 'm4'] }).messages.map(row => row.id), ['m1', 'm4']);
  assert.equal(call('get-timeline', { ids: [] }).total, 0);
  assert.equal(call('get-timeline', { after: older.messages[1].cursor }).messages[0].id, 'm4');
  assert.equal(call('get-timeline', { around: 'm2', after: older.messages[1].cursor }).messages[0].id, 'm4');
  assert.equal(call('get-timeline', { around: 'm1', limit: 1 }).messages[0].id, 'm1');
  assert.deepEqual(call('get-timeline', { around: 'missing' }).messages, []);
  const life = createSharedLifeService({ data, ...sessions, conversationState });
  assert.deepEqual(life.locateConversationSource({ readOnly: true, messageId: 'm2' }), {
    found: true, targetMessageId: 'm2', targetSessionId: 'old', activeSessionId: 'live'
  });
  assert.equal(life.locateConversationSource({ readOnly: true, messageId: 'missing', evidence: '喜欢热茶' }).found, false);
  assert.deepEqual(data.memory, original);
});

test('timeline read and deletion require the chat window, bounded inputs and an explicit exact scope', () => {
  const { call, data, chatRequestLifecycle } = fixture();
  const snapshot = structuredClone(data.memory);
  const one = { sessionId: 'live', messageId: 'm4' };
  assert.throws(() => call('get-timeline', {}, {}), /聊天窗口/);
  assert.throws(() => call('delete-messages', one, {}), /聊天窗口/);
  for (const query of [{ limit: 0 }, { limit: 201 }, { ids: [1] }, { before: 'bad' }, { keyword: 'a'.repeat(257) }]) {
    assert.throws(() => call('get-timeline', query));
  }
  for (const query of [null, {}, { messageId: 'm4' }, { from: '2026-10-09' },
    { from: '', to: '2026-10-10' }, { from: '2026-02-30', to: '2026-10-10' },
    { from: '2026-10-11', to: '2026-10-10' }, { ...one, from: '2026-10-10', to: '2026-10-10' }]) {
    assert.throws(() => call('delete-messages', query));
  }
  const pending = chatRequestLifecycle.begin({ sessionId: 'live' });
  assert.throws(() => call('delete-messages', one), /回复结束/);
  pending.finish();
  assert.deepEqual(data.memory, snapshot);
  const protectedMode = fixture({ assertWritable() { throw new Error('protected'); } });
  assert.throws(() => protectedMode.call('delete-messages', one), /protected/);
  assert.equal(protectedMode.call('get-timeline').total, 4);
});

test('paging follows the cursor past a located message and rejects stale or conflicting positions', () => {
  const { call, data } = fixture();
  const query = { around: 'm3', sessionId: 'live', limit: 1 };
  const [anchor] = call('get-timeline', query).messages;
  const before = anchor.cursor;
  assert.equal(call('get-timeline', { ...query, before }).messages[0].id, 'm2');
  assert.equal(call('get-timeline', { ...query, after: before }).messages[0].id, 'm4');
  assert.throws(() => call('get-timeline', { ...query, before, after: before }));
  call('delete-messages', { sessionId: 'live', messageId: 'm3' });
  assert.throws(() => call('get-timeline', { ...query, before }), /记录已更新/);
  assert.equal(data.memory.activeSessionId, 'live');
});

test('favorites distinguish reused message IDs across legacy segments and support mixed selections', () => {
  const { data, call } = fixture();
  data.memory.sessions.find(session => session.id === 'old').messages[0].id = 'm3';
  const selected = { sessionId: 'live', messageId: 'm3' };
  const read = ids => call('get-timeline', { ids }).messages.map(row => [row.sessionId, row.id]);
  assert.deepEqual(read([selected]), [['live', 'm3']]);
  assert.deepEqual(read(['m3']), [['old', 'm3'], ['live', 'm3']]);
  assert.deepEqual(read(['m2', selected, selected]), [['old', 'm2'], ['live', 'm3']]);
  assert.deepEqual(read([{ sessionId: 'missing', messageId: 'm3' }]), []);
  assert.throws(() => read([{ messageId: 'm3' }]));
  assert.throws(() => read([{ ...selected, content: 'extra' }]));
  assert.throws(() => read(Array(10001).fill(selected)));
});

test('deletion preserves session IDs, custom titles, facts, unrelated records and restores on save failure', () => {
  const { data, call } = fixture();
  const facts = structuredClone(data.memory.facts);
  const one = { sessionId: 'live', messageId: 'm3' };
  assert.equal(call('get-timeline').total, 4);
  assert.equal(call('delete-messages', one).deleted, 1);
  assert.equal(call('delete-messages', one).deleted, 0);
  assert.equal(call('delete-messages', { from: '2026-10-09', to: '2026-10-10' }).deleted, 2);
  assert.deepEqual(call('get-timeline').messages.map(row => row.id), ['m4']);
  assert.equal(data.memory.activeSessionId, 'live');
  assert.deepEqual(data.memory.sessions.map(row => [row.id, row.title]), [['live', '新对话'], ['old', '手动命名']]);
  assert.deepEqual(data.memory.facts, facts);
  assert.equal(data.memory.legacyAgentArchive[0].messages[0].id, 'archive');
  const failed = fixture({ saveMemory() { throw new Error('disk'); } });
  const before = structuredClone(failed.data.memory);
  assert.throws(() => failed.call('delete-messages', one), /disk/);
  assert.deepEqual(failed.data.memory, before);
  failed.data.memory.sessions[0].messages.push(structuredClone(before.sessions[0].messages[0]));
  assert.throws(() => failed.call('delete-messages', one), /重复/);
});

test('continuous send reconstructs context, separates the quoted text from the latest message, and commits to a fresh segment', async () => {
  const { call, data, requests, conversationState } = fixture({ directReply: () => assert.fail('combined input must reach model') });
  const original = structuredClone(data.memory.sessions);
  const latest = { role: 'user', content: '现在几点？\u2029我们晚点见' };
  conversationState.assertCanAppendTurn(data.memory, { sessionId: 'live', userMessage: latest });
  assert.deepEqual(data.memory.sessions, original);
  const result = await call('send', {
    timeline: true, sessionId: 'live', messages: [{ role: 'user', content: '伪造的历史' }, latest],
    quote: { sessionId: 'old', messageId: 'm2' }
  });
  assert.equal(result.previousSessionId, 'live');
  assert.equal(result.sessionId, data.memory.activeSessionId);
  assert.notEqual(result.sessionId, 'live');
  assert.deepEqual(data.memory.sessions.slice(1), original);
  assert.deepEqual(data.memory.sessions[0].messages.map(row => row.id), [result.userMessageId, result.assistantMessageId]);
  assert.equal(data.memory.sessions[0].messages[0].content, latest.content);
  assert.equal(data.memory.relationship.waitingSessionId, result.sessionId);
  assert.doesNotMatch(JSON.stringify(requests[0]), /伪造的历史|不要带入|隐藏字段/);
  assert.match(requests[0].at(-2).content, /来自麻衣.*\none 杯/);
  assert.deepEqual(requests[0].at(-1), latest);
  const restored = normalizeMemoryState(JSON.parse(JSON.stringify(data.memory)));
  assert.equal(restored.activeSessionId, result.sessionId);
  assert.deepEqual(restored.sessions.map(row => row.id), [result.sessionId, 'live', 'old']);
  assert.equal(call('get-timeline').total, 6);
  await assert.rejects(call('send', { timeline: true, sessionId: 'live', messages: [latest] }), /记录已更新/);
});

test('failed commits do not publish a rollover or replace the old records', async () => {
  const { call, data } = fixture({ saveMemory() { throw new Error('disk'); } });
  const snapshot = structuredClone(data.memory);
  await assert.rejects(call('send', {
    timeline: true, sessionId: 'live', messages: [{ role: 'user', content: '你好' }]
  }), /disk/);
  assert.deepEqual(data.memory, snapshot);
});

test('legacy chat:send keeps its explicit segment boundary without calling the model', async () => {
  const { call, data, requests } = fixture();
  const before = structuredClone(data.memory);
  const messages = [{ role: 'user', content: '现在几点？' }];
  for (const input of [messages, { sessionId: 'live', messages }]) {
    await assert.rejects(call('send', input), { code: 'CHAT_HISTORY_LIMIT_REACHED' });
  }
  assert.equal(requests.length, 0);
  assert.deepEqual(data.memory, before);
});

test('only explicit image reuse crosses the commit boundary and no image bytes are persisted', async () => {
  const { call, data, chatAttachmentGateway, conversationState } = fixture();
  const image = chatAttachmentGateway.importImage('live', 'a.png', new Uint8Array([0, 1]));
  assert.throws(() => conversationState.assertCanAppendTurn(data.memory, { sessionId: 'live', userMessage: null }),
    { code: 'CHAT_HISTORY_LIMIT_REACHED' });
  const result = await call('send', {
    timeline: true, sessionId: 'live', messages: [{ role: 'user', content: '看看' }],
    attachmentId: image.id, reuseImage: true
  });
  assert.ok(result.nextImageId);
  assert.notEqual(result.nextImageId, image.id);
  assert.throws(() => chatAttachmentGateway.consume(result.sessionId, image.id));
  assert.equal(chatAttachmentGateway.consume(result.sessionId, result.nextImageId).payload.bytes.toString(), 'image-only');
  assert.throws(() => chatAttachmentGateway.consume(result.sessionId, result.nextImageId));
  assert.doesNotMatch(JSON.stringify(data.memory), /image-only|a\.png/);
  const proactive = conversationState.appendProactiveMessage(data.memory, {
    sessionId: result.sessionId, message: message('p', 'assistant', '晚安', '2026-10-12T01:00:00')
  });
  assert.notEqual(proactive.id, result.sessionId);
  assert.equal(proactive.id, data.memory.activeSessionId);
});

test('quoted records respect exclusions, expired IDs and the single-message delete boundary', () => {
  const { data, call, conversationState } = fixture();
  const latest = { role: 'user', content: '那件事' };
  const quote = { sessionId: 'old', messageId: 'm2' };
  data.memory.facts[0].excludeReply = true;
  assert.doesNotMatch(JSON.stringify(timelineContext(data.memory, latest, quote)), /喜欢热茶|one 杯/);
  data.memory.facts[0].excludeReply = false;
  call('delete-messages', quote);
  assert.doesNotMatch(JSON.stringify(timelineContext(data.memory, latest, quote)), /本轮引用|one 杯/);
  call('delete-messages', { sessionId: 'live', messageId: 'm4' });
  const { storedUserMessage } = conversationState.appendConversationTurn(data.memory, {
    sessionId: 'live', userMessage: { id: 'resent', role: 'user', content: 'One' },
    assistantMessage: { id: 'reply', role: 'assistant', content: '收到' }, updatedAt: new Date().toISOString()
  });
  assert.equal(storedUserMessage.id, 'resent');
  assert.equal(data.memory.sessions.find(row => row.id === 'live').messages[0].id, 'm3');
});

test('large legacy history, verified backup and SQLite recovery preserve old IDs across continuation and targeted deletion', async t => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'mai-timeline-'));
  const file = path.join(directory, 'memory.json');
  const { data, call } = fixture({ saveMemory: () => store.saveMemory() });
  const store = createMemoryStore({ data, memoryPath: () => file, assertProductDataWritable() {} });
  t.after(() => {
    store.checkpointMemory();
    fs.rmSync(directory, { recursive: true, force: true });
  });
  const legacyText = '旧'.repeat(750000);
  data.memory.sessions.push(normalizeSession({
    id: 'legacy',
    messages: [message('extra-long', 'user', legacyText, '2021-01-01T11:00:00')]
  }));
  const original = JSON.stringify(data.memory);
  fs.writeFileSync(file, original);
  store.loadMemory();
  const result = await call('send', {
    timeline: true, sessionId: 'live', messages: [{ role: 'user', content: '你好' }]
  });
  assert.ok(fs.existsSync(file + '.sessions.sqlite'));
  const backup = createBackupBundle({ memory: data.memory });
  assert.ok(validateBackupBundle(backup).ok);
  call('delete-messages', { sessionId: 'old', messageId: 'm2' });
  store.loadMemory();
  assert.equal(data.memory.activeSessionId, result.sessionId);
  assert.equal(call('get-timeline', { ids: ['extra-long'] }).messages[0].content.length, legacyText.length);
  assert.equal(call('get-timeline', { ids: ['m2'] }).total, 0);
  assert.equal(call('get-timeline', { ids: [result.userMessageId, result.assistantMessageId] }).total, 2);
  assert.equal(backup.payload.memory.sessions.find(s => s.id === 'old').messages[1].id, 'm2');
  assert.equal(fs.readFileSync(file + '.before-sqlite.backup.json', 'utf8'), original);
});
