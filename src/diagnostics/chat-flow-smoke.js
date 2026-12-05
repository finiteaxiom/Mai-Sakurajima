const { parseStructuredReply } = require('../chat/reply');
const fs = require('fs');
const { normalizeMemoryState } = require('../persistence/memory-schema');
const { extractExplicitMemoryCandidates } = require('../memory/memory-extractor');
const path = require('path');
const { app } = require('electron');

function createChatFlowSmoke({
  createNewChatSession, getChatSendHandler, publicChatState, getChatService, memoryPath,
  MAX_CHAT_MESSAGE_CHARS, data, mergeCandidateMemories
}) {
  async function runP0ChatFlowSmoke(outputPath) {
    let result = null;
    try {
      const recoveredReply = parseStructuredReply('{"reply":"我在。","memories":["invalid-candidate"],"mind":');
      if (recoveredReply.content !== '我在。' || recoveredReply.memories.length
        || Object.keys(recoveredReply.mind).length) {
        throw new Error('Truncated structured reply must not expose metadata or consume state candidates.');
      }
      let incompleteReplyRejected = false;
      try { parseStructuredReply('{"reply":"未结束'); }
      catch (error) { incompleteReplyRejected = error.code === 'INVALID_STRUCTURED_REPLY'; }
      if (!incompleteReplyRejected) throw new Error('Incomplete visible reply must be rejected.');
      const session = createNewChatSession();
      const reply = await getChatSendHandler()({
        sender: { id: -1, isDestroyed: () => false, send: () => {} }
      }, {
        runtimeMode: 'chat',
        sessionId: session.activeSessionId,
        messages: [{ id: 'p0-chat-user-message', role: 'user', content: '现在几点？' }]
      });
      const after = publicChatState(reply.sessionId);
      const workspaceSession = createNewChatSession();
      const workspaceMarker = 'P0_WORKSPACE_FILE_MARKER_DO_NOT_PERSIST';
      const workspaceReply = await getChatService().send({
        sessionId: workspaceSession.activeSessionId,
        messages: [{ id: 'p0-workspace-user-message', role: 'user', content: '现在几点？' }],
        workspaceContext: {
          payload: { kind: 'workspace_file', relativePath: 'note.txt', content: workspaceMarker }
        }
      });
      const persistedAfterWorkspaceTurn = JSON.parse(fs.readFileSync(memoryPath(), 'utf8'));
      const workspaceStoredSession = persistedAfterWorkspaceTurn.sessions.find((item) => item.id === workspaceReply.sessionId);
      const workspaceStoredUser = workspaceStoredSession?.messages.find((message) => (
        message.role === 'user' && message.content === '现在几点？'
      ));
      const workspaceMarkerExcluded = !JSON.stringify(persistedAfterWorkspaceTurn).includes(workspaceMarker);
      const originalRequestReply = getChatService().dependencies.requestReply;
      let overlongProviderCalled = false;
      getChatService().dependencies.requestReply = async () => {
        overlongProviderCalled = true;
        throw new Error('The provider must not receive an overlong Chat message.');
      };
      let overlongMessageRejected = false;
      try {
        await getChatSendHandler()({ sender: { id: -2, isDestroyed: () => false, send: () => {} } }, {
          sessionId: workspaceSession.activeSessionId,
          messages: [{ role: 'user', content: 'x'.repeat(MAX_CHAT_MESSAGE_CHARS + 1) }]
        });
      } catch (error) {
        overlongMessageRejected = error?.code === 'CHAT_MESSAGE_TOO_LARGE';
      } finally {
        getChatService().dependencies.requestReply = originalRequestReply;
      }
      const legacyLongText = `legacy-${'x'.repeat(15000)}`;
      const normalizedLongHistory = normalizeMemoryState({
        ...data.memory,
        activeSessionId: reply.sessionId,
        sessions: [
          ...data.memory.sessions,
          {
            id: 'p0-legacy-long-history',
            title: '旧长消息',
            messages: [{ id: 'p0-legacy-long-message', role: 'user', content: legacyLongText }]
          }
        ]
      });
      const longHistoryPreserved = normalizedLongHistory.sessions
        .find((item) => item.id === 'p0-legacy-long-history')
        ?.messages[0]?.content === legacyLongText;
      const firstCoffeeSource = '我喜欢喝拿铁。';
      mergeCandidateMemories([
        ...extractExplicitMemoryCandidates(firstCoffeeSource),
        {
          text: '用户偏爱拿铁', key: 'preference.item.拿铁', category: 'preference', importance: 4,
          evidence: firstCoffeeSource, confidence: 0.95, temporalStatus: 'current'
        }
      ], {
        sourceText: firstCoffeeSource,
        sourceSessionId: reply.sessionId,
        sourceMessageId: 'memory-confirmation-1',
        sourceCreatedAt: '2026-08-01T10:00:00.000Z'
      });
      mergeCandidateMemories(extractExplicitMemoryCandidates(firstCoffeeSource), {
        sourceText: firstCoffeeSource,
        sourceSessionId: reply.sessionId,
        sourceMessageId: 'memory-confirmation-2',
        sourceCreatedAt: '2026-08-02T10:00:00.000Z'
      });
      const changedCoffeeSource = '我现在不怎么喝拿铁了，更喜欢美式。';
      mergeCandidateMemories(extractExplicitMemoryCandidates(changedCoffeeSource), {
        sourceText: changedCoffeeSource,
        sourceSessionId: reply.sessionId,
        sourceMessageId: 'memory-correction-1',
        sourceCreatedAt: '2026-08-03T10:00:00.000Z'
      });
      const firstLocationSource = '我住在西安。';
      mergeCandidateMemories(extractExplicitMemoryCandidates(firstLocationSource), {
        sourceText: firstLocationSource,
        sourceSessionId: reply.sessionId,
        sourceMessageId: 'location-1',
        sourceCreatedAt: '2026-08-01T11:00:00.000Z'
      });
      const movedLocationSource = '我现在搬到东京了。';
      mergeCandidateMemories(extractExplicitMemoryCandidates(movedLocationSource), {
        sourceText: movedLocationSource,
        sourceSessionId: reply.sessionId,
        sourceMessageId: 'location-2',
        sourceCreatedAt: '2026-08-02T11:00:00.000Z'
      });
      const autoLocationChanged = data.memory.facts.some((fact) => (
        fact.key === 'identity.location'
        && fact.text === '用户现在住在东京'
        && fact.history?.some((entry) => entry.text === '用户现在住在西安')
      ));
      const plannedExamSource = '我准备今年考 N2。';
      mergeCandidateMemories(extractExplicitMemoryCandidates(plannedExamSource), {
        sourceText: plannedExamSource,
        sourceSessionId: reply.sessionId,
        sourceMessageId: 'goal-1',
        sourceCreatedAt: '2026-08-01T12:00:00.000Z'
      });
      const completedExamSource = 'N2 已经考完了。';
      mergeCandidateMemories(extractExplicitMemoryCandidates(completedExamSource), {
        sourceText: completedExamSource,
        sourceSessionId: reply.sessionId,
        sourceMessageId: 'goal-2',
        sourceCreatedAt: '2026-08-05T12:00:00.000Z'
      });
      const completedGoal = data.memory.facts.find((fact) => fact.key === 'goal.exam.n2');
      mergeCandidateMemories([{
        text: '用户现在住在西安', key: 'identity.location', category: 'identity', importance: 5, temporalStatus: 'current'
      }], { force: true, source: 'manual', pinned: true, save: false });
      const locationCorrection = '我现在搬到东京了。';
      mergeCandidateMemories(extractExplicitMemoryCandidates(locationCorrection), {
        sourceText: locationCorrection,
        sourceSessionId: reply.sessionId,
        sourceMessageId: 'protected-correction-1',
        sourceCreatedAt: '2026-08-04T10:00:00.000Z'
      });
      const latte = data.memory.facts.find((fact) => fact.key === 'preference.item.拿铁');
      const americano = data.memory.facts.find((fact) => fact.key === 'preference.item.美式');
      const protectedLocation = data.memory.facts.find((fact) => fact.key === 'identity.location');
      const previousLatte = latte?.history?.at(-1);
      const persisted = JSON.parse(fs.readFileSync(memoryPath(), 'utf8'));
      const storedSession = persisted.sessions.find((item) => item.id === reply.sessionId);
      result = {
        ok: Boolean(
          reply.runtimeMode === 'chat'
          && reply.localTimeAnswer === true
          && after.activeSessionId === reply.sessionId
          && storedSession?.messages?.some((message) => message.role === 'user' && message.content === '现在几点？')
          && storedSession?.messages?.some((message) => message.role === 'assistant')
          && workspaceStoredUser?.contextSource === 'workspace'
          && workspaceMarkerExcluded
          && overlongMessageRejected
          && !overlongProviderCalled
          && longHistoryPreserved
          && latte?.text.includes('不怎么喜欢拿铁')
          && latte?.history?.length === 1
          && previousLatte?.evidenceTrail?.length === 2
          && americano?.temporalStatus === 'current'
          && autoLocationChanged
          && completedGoal?.temporalStatus === 'historical'
          && completedGoal?.history?.some((entry) => entry.text.includes('准备参加N2考试'))
          && protectedLocation?.text === '用户现在住在西安'
          && protectedLocation?.source === 'manual'
          && protectedLocation?.pinned === true
        ),
        runtimeMode: reply.runtimeMode,
        localTimeAnswer: reply.localTimeAnswer === true,
        sessionId: reply.sessionId,
        stateMessages: after.messages.length,
        persistedMessages: storedSession?.messages?.length || 0,
        persistedUserMessage: storedSession?.messages?.some((message) => message.role === 'user' && message.content === '现在几点？') === true,
        workspaceSessionId: workspaceReply.sessionId,
        workspaceSourceMarked: workspaceStoredUser?.contextSource === 'workspace',
        workspaceMarkerExcluded,
        overlongMessageRejected,
        overlongProviderSkipped: !overlongProviderCalled,
        longHistoryPreserved,
        memoryCorrectionApplied: latte?.text.includes('不怎么喜欢拿铁') === true,
        evidenceTrailPreserved: previousLatte?.evidenceTrail?.length === 2,
        sameSourceDeduplicated: latte?.history?.length === 1,
        currentPreferenceAdded: americano?.temporalStatus === 'current',
        locationChangeApplied: autoLocationChanged,
        completedGoalArchived: completedGoal?.temporalStatus === 'historical'
          && completedGoal?.history?.some((entry) => entry.text.includes('准备参加N2考试')),
        pinnedManualProtected: protectedLocation?.text === '用户现在住在西安'
      };
    } catch (error) {
      result = { ok: false, error: String(error?.stack || error?.message || error) };
    } finally {
      try {
        fs.mkdirSync(path.dirname(outputPath), { recursive: true });
        fs.writeFileSync(outputPath, JSON.stringify(result, null, 2), 'utf8');
      } finally {
        app.exit(result?.ok ? 0 : 1);
      }
    }
  }

  return {
    runP0ChatFlowSmoke
  };
}

module.exports = { createChatFlowSmoke };
