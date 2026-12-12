const path = require('path');
const { app } = require('electron');
const { measurePerformanceSync, measurePerformanceAsync } = require('./performance-sampling');
const fs = require('fs');

function createStoragePerformanceSmoke({
  data, workStore, loadMemory, publicChatState, buildSystemPrompt, getChatSendHandler,
  memoryPath, checkpointMemory
}) {
  async function runStoragePerformanceSmoke(outputPath) {
    const assert = require('node:assert/strict');
    const resolvedOutput = path.resolve(String(outputPath || ''));
    if (!outputPath) throw new Error('MAI_STORAGE_PERF_OUTPUT is required.');
    const expectedUserData = path.resolve(String(process.env.MAI_EXPECTED_USER_DATA_DIR || ''));
    const actualUserData = path.resolve(app.getPath('userData'));
    assert.ok(expectedUserData, 'The benchmark must assert its isolated Electron userData directory.');
    assert.equal(actualUserData, expectedUserData, 'Electron userData must match the benchmark temporary directory.');

    const smallSession = data.memory.sessions.find((session) => session.id === 'chat-ordinary-0');
    const largeSession = data.memory.sessions.find((session) => session.id === 'chat-near-cap');
    const submitSessionIds = Array.from({ length: 5 }, (_, index) => `chat-submit-${index}`);
    const workSession = workStore.getSession('synthetic-work-session-0-0');
    assert.ok(smallSession && largeSession && workSession, 'Synthetic Chat and Work fixtures did not load.');
    assert.equal(largeSession.messages.length, 1998, 'The large Chat fixture must leave two slots for one turn.');

    const output = {
      ok: false,
      benchmark: 'synthetic-storage-performance',
      environment: {
        platform: process.platform,
        architecture: process.arch,
        node: process.versions.node,
        electron: process.versions.electron,
        appVersion: app.getVersion(),
        mainThreadBlockingMeaning: 'Synchronous operation wall time on Electron Main; this is not a GUI paint or input-latency measurement.',
        heapMeasurementMeaning: 'heapUsed before and after each sampled block without forced GC; includes process baseline and GC noise.'
      },
      userDataIsolation: {
        expectedDirectoryMatched: true,
        resolvedDirectory: actualUserData
      },
      scenarios: {},
    };

    output.scenarios.memoryLoadAndNormalization = measurePerformanceSync(() => loadMemory(), 3);
    output.scenarios.workLoadAndNormalization = measurePerformanceSync(() => workStore.load(), 3);
    output.scenarios.chatStateSmall = {
      ...measurePerformanceSync(() => {
        const state = publicChatState(smallSession.id);
        output.scenarios.chatStateSmallPayloadBytes = Buffer.byteLength(JSON.stringify(state));
      }),
      messageCount: smallSession.messages.length
    };
    output.scenarios.chatStateLarge = {
      ...measurePerformanceSync(() => {
        const state = publicChatState(largeSession.id);
        output.scenarios.chatStateLargePayloadBytes = Buffer.byteLength(JSON.stringify(state));
      }),
      messageCount: largeSession.messages.length
    };
    output.scenarios.promptConstructionSmall = {
      ...measurePerformanceSync(() => {
        output.scenarios.promptConstructionSmallCharacters = buildSystemPrompt(
          true, smallSession.messages, '', '', smallSession.id
        ).length;
      }),
      messageCount: smallSession.messages.length
    };
    output.scenarios.promptConstructionLarge = {
      ...measurePerformanceSync(() => {
        output.scenarios.promptConstructionLargeCharacters = buildSystemPrompt(
          true, largeSession.messages, '', '', largeSession.id
        ).length;
      }),
      messageCount: largeSession.messages.length
    };

    const sender = { id: 987654, isDestroyed: () => false, send: () => {} };
    output.scenarios.chatTurnAndMemoryJsonPersistence = await measurePerformanceAsync(async (index) => {
      const response = await getChatSendHandler()({ sender }, {
        sessionId: submitSessionIds[index],
        messages: [{ role: 'user', content: '现在几点？' }]
      });
      assert.ok(response?.content, 'The local-time Chat path must return its ordinary reply.');
    }, submitSessionIds.length);

    checkpointMemory();
    const nearCapDiskBefore = fs.statSync(memoryPath()).size;
    const nearCapResponse = await getChatSendHandler()({ sender }, {
      sessionId: largeSession.id,
      messages: [{ role: 'user', content: '现在几点？' }]
    });
    assert.ok(nearCapResponse?.content, 'A Chat turn with two remaining message slots must be accepted.');
    const nearCapAfter = data.memory.sessions.find((session) => session.id === largeSession.id);
    assert.equal(nearCapAfter.messages.length, 2000);
    checkpointMemory();
    const fullCapBytes = fs.readFileSync(memoryPath());
    let fullCapRefusalCode = '';
    try {
      await getChatSendHandler()({ sender }, {
        sessionId: largeSession.id,
        messages: [{ role: 'user', content: '现在几点？' }]
      });
    } catch (error) {
      fullCapRefusalCode = String(error?.code || '');
    }
    assert.equal(fullCapRefusalCode, 'CHAT_HISTORY_LIMIT_REACHED');
    checkpointMemory();
    assert.deepEqual(fs.readFileSync(memoryPath()), fullCapBytes, 'A full-cap refusal must not persist another turn.');
    output.scenarios.chatNearCapacityBoundary = {
      messagesBefore: 1998,
      messagesAfterAcceptedTurn: nearCapAfter.messages.length,
      bytesBeforeAcceptedTurn: nearCapDiskBefore,
      bytesAfterAcceptedTurn: fullCapBytes.length,
      fullCapRefusalCode,
      refusalLeftBytesUnchanged: true
    };

    output.scenarios.workSnapshot = measurePerformanceSync(() => {
      const snapshot = workStore.snapshot();
      output.scenarios.workSnapshotPayloadBytes = Buffer.byteLength(JSON.stringify(snapshot));
    });
    output.scenarios.workTurnAndJsonPersistence = await measurePerformanceAsync(async (index) => {
      workStore.appendMessage(workSession.id, {
        role: 'user', content: `合成 Work 提交样本 ${index}`
      });
      workStore.appendMessage(workSession.id, {
        role: 'assistant', content: `合成 Work 最终回复 ${index}`
      });
    }, 5);

    const persistedWork = fs.readFileSync(workStore.filePath);
    output.scenarios.archiveIndex = measurePerformanceSync(() => workStore.archive(), 5);
    output.scenarios.archiveSession = measurePerformanceSync(() => workStore.archive(workSession.id), 5);
    assert.deepEqual(fs.readFileSync(workStore.filePath), persistedWork);

    output.summary = {
      chatSmallPayloadBytes: output.scenarios.chatStateSmallPayloadBytes,
      chatLargePayloadBytes: output.scenarios.chatStateLargePayloadBytes,
      workSnapshotPayloadBytes: output.scenarios.workSnapshotPayloadBytes,
    };
    output.ok = true;
    fs.mkdirSync(path.dirname(resolvedOutput), { recursive: true });
    fs.writeFileSync(resolvedOutput, `${JSON.stringify(output, null, 2)}\n`, 'utf8');
    console.log(JSON.stringify({
      diagnostic: 'Synthetic Storage Performance Smoke',
      summary: output.summary,
    }));
    app.exit(0);
  }

  return {
    runStoragePerformanceSmoke
  };
}

module.exports = { createStoragePerformanceSmoke };
