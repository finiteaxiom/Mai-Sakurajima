'use strict';

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const test = require('node:test');
const assert = require('node:assert/strict');
const { createChatTurnCoordinator } = require('../src/renderer/chat/chat-turn-coordinator');

function loadProactiveGreetingCallback(sandbox) {
  const source = fs.readFileSync(path.join(__dirname, '..', 'src/renderer', 'chat/chat.js'), 'utf8');
  const registration = source.indexOf('api.onChatProactiveGreeting(async (payload) => {');
  const start = source.indexOf('async (payload) => {', registration);
  const end = source.indexOf('\n});', start) + 2;
  assert.ok(registration >= 0 && start > registration && end > start, 'proactive greeting callback should exist');
  vm.runInNewContext(`this.handleProactiveGreeting = (${source.slice(start, end)});`, sandbox);
  return sandbox.handleProactiveGreeting;
}

test('production Chat omits all retired Work scripts', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', 'src/renderer', 'chat.html'), 'utf8');
  assert.match(html, /chat-turn-coordinator\.js/);
  assert.doesNotMatch(html, /work-renderer-|workspace-explorer-controller\.js/);
});

test('a proactive greeting updates the visible chat and presence without resetting the view', async () => {
  const state = { activeSessionId: 'chat-session', sessions: [{ id: 'chat-session', messageCount: 2 }] };
  const metadata = [];
  let refreshed = 0;
  const coordinator = createChatTurnCoordinator({ api: {}, onApplySessionMetadata: value => metadata.push(value) });
  coordinator.applyChatState({ ...state, messages: [] });
  const rendered = [];
  const sandbox = {
    chatTurnCoordinator: coordinator,
    conversation: [],
    messageInput: { placeholder: '想和麻衣聊些什么？' },
    MAX_RENDER_CONTEXT_MESSAGES: 30,
    addMessage: (...args) => rendered.push(args),
    setMood() {},
    api: { getChatState: async () => state },
    refreshLifeState: async current => { if (current()) refreshed++; }
  };
  try {
    const greeting = loadProactiveGreetingCallback(sandbox);
    await greeting({ id: 'greeting', sessionId: 'chat-session', content: '早上好' });
    assert.equal(rendered.length, 1);
    assert.equal(rendered[0][1], '早上好');
    assert.equal(sandbox.conversation[0].content, '早上好');
    assert.equal(metadata.length, 0);
    assert.equal(refreshed, 1);
    assert.equal(sandbox.messageInput.placeholder, '');
    await greeting({ sessionId: 'elsewhere', content: '旧通知' });
    assert.equal(rendered.length, 1);
    assert.equal(refreshed, 1);
  } finally { coordinator.dispose(); }
});
