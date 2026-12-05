(function attachChatTurnCoordinator() {
'use strict';
// 管理当前聊天界面的一轮请求：临时消息、等待状态、停止确认与订阅释放。
// 这里管理的是界面状态；模型请求的取消与会话落盘由 Main 负责。

const TURN_HANDLE = Symbol('chat-turn-handle');

function createChatTurnCoordinator(options = {}) {
  const api = options.api || {};
  const disposers = new Set();
  let sessionId = '';
  let turnSequence = 0;
  let viewGeneration = 0;
  let activeTurn = null;
  let cancelOperation = null;
  let disposed = false;

  function getState() {
    return {
      sessionId,
      activeTurnToken: activeTurn?.token || '',
      activeTurnSessionId: activeTurn?.sessionId || '',
      viewGeneration,
      turnSequence,
      busy: Boolean(activeTurn || cancelOperation),
      cancellationPending: Boolean(cancelOperation),
      disposed
    };
  }

  function publishState() {
    if (disposed) return;
    options.onStateChange?.(getState());
  }

  function isViewCurrent(identity = {}) {
    return !disposed
      && String(identity.sessionId || '') === sessionId
      && Number(identity.viewGeneration) === viewGeneration
      && Number(identity.turnSequence) === turnSequence;
  }

  // 只接受当前轮次、会话和视图代次都匹配的回调；同一会话也可能已重载。
  function isTurnCurrent(turn) {
    return !disposed
      && activeTurn === turn
      && !cancelOperation
      && sessionId === turn.sessionId
      && viewGeneration === turn.viewGeneration;
  }

  function removePending(turn) {
    if (turn.pendingRemoved) return;
    turn.pendingRemoved = true;
    turn.removePending?.();
  }

  // 清理由停止、重载或迟到回调触发；每轮只移除自己创建的临时界面元素一次。
  function cleanupTurn(turn) {
    if (!turn || turn.cleaned) return false;
    turn.cleaned = true;
    removePending(turn);
    turn.removeOptimistic?.();
    return true;
  }

  function settleCancellation(operation, outcome) {
    if (!operation || operation.settled) return;
    operation.settled = true;
    operation.resolve(outcome);
  }

  function ownsCancellation(operation) {
    return !disposed && cancelOperation === operation;
  }

  function cancellationBelongsToCurrentSession(operation) {
    return ownsCancellation(operation) && sessionId === operation.sessionId;
  }

  function abandonCancellation(operation) {
    if (cancelOperation === operation) {
      cancelOperation = null;
      settleCancellation(operation, { kind: 'stale' });
      publishState();
    } else {
      settleCancellation(operation, { kind: 'stale' });
    }
    return { cancelled: false, stale: true };
  }

  function restoreTurnAfterCancelError(operation, error, onError) {
    if (!cancellationBelongsToCurrentSession(operation)) return abandonCancellation(operation);
    cancelOperation = null;
    if (operation.turn.cleaned) {
      settleCancellation(operation, { kind: 'refreshed' });
    } else {
      // Keep the original request alive when Main did not confirm cancellation.
      activeTurn = operation.turn;
      settleCancellation(operation, { kind: 'resume' });
    }
    publishState();
    if (!disposed && sessionId === operation.sessionId && typeof onError === 'function') {
      onError(error);
    }
    return { cancelled: false, error };
  }

  // 完整重载会替换消息视图，即使 sessionId 相同也要废弃旧轮次。
  function applyChatStateInternal(state, projectState = options.onApplyChatState, preservedCancellation = null) {
    if (disposed) return false;
    const nextSessionId = String(state?.activeSessionId || '');
    const staleTurn = activeTurn;
    const staleCancellation = cancelOperation && cancelOperation !== preservedCancellation
      ? cancelOperation
      : null;

    if (staleCancellation) {
      const stale = staleCancellation;
      cancelOperation = null;
      cleanupTurn(stale.turn);
      settleCancellation(stale, { kind: 'stale' });
      try {
        Promise.resolve(api.cancelChatRequest?.(stale.sessionId)).catch(() => {});
      } catch { /* The originating state change still invalidates its Renderer projection. */ }
    }
    if (staleTurn) {
      activeTurn = null;
      cleanupTurn(staleTurn);
      try {
        Promise.resolve(api.cancelChatRequest?.(staleTurn.sessionId)).catch(() => {});
      } catch { /* Main also cancels on its own session-switch path. */ }
    }

    sessionId = nextSessionId;
    viewGeneration += 1;
    projectState?.(state);
    publishState();
    return true;
  }

  function applyChatState(state, projectState = options.onApplyChatState) {
    return applyChatStateInternal(state, projectState);
  }

  // 侧栏刷新只更新会话元数据；若视图或轮次已变化，丢弃该异步快照。
  function applySessionMetadata(state, expectedView) {
    if (!isViewCurrent(expectedView)) return false;
    if (String(state?.activeSessionId || '') !== sessionId) return false;
    options.onApplySessionMetadata?.(state);
    return true;
  }

  async function refreshSessionMetadata(loadState = api.getChatState) {
    if (disposed || typeof loadState !== 'function') return false;
    const expectedView = getState();
    const state = await loadState();
    return applySessionMetadata(state, expectedView);
  }

  function beginTurn(input = {}) {
    if (disposed || activeTurn || cancelOperation) return null;
    const requestedSessionId = String(input.sessionId || sessionId);
    if (!requestedSessionId || requestedSessionId !== sessionId) return null;
    const turn = {
      token: `renderer-chat-turn-${++turnSequence}`,
      sessionId: requestedSessionId,
      viewGeneration,
      requestId: String(input.requestId || ''),
      removeOptimistic: input.removeOptimistic,
      removePending: input.removePending,
      pendingRemoved: false,
      cleaned: false
    };
    activeTurn = turn;
    publishState();

    const handle = {
      token: turn.token,
      sessionId: turn.sessionId,
      requestId: turn.requestId,
      isCurrent: () => isTurnCurrent(turn),
      removePending: () => removePending(turn)
    };
    Object.defineProperty(handle, TURN_HANDLE, { value: turn });
    return Object.freeze(handle);
  }

  async function awaitCancelDecision(turn, result, error) {
    const operation = cancelOperation?.turn === turn ? cancelOperation : null;
    if (!operation) return null;
    if (result !== undefined) operation.pendingResult = result;
    if (error !== undefined) operation.pendingError = error;
    return operation.promise;
  }

  function finishTurn(turn) {
    if (disposed || activeTurn !== turn) return false;
    activeTurn = null;
    publishState();
    return true;
  }

  // 发送请求可能跨过切换或停止操作；更新界面前必须重新检查本轮身份。
  async function runTurn(handle, handlers = {}) {
    const turn = handle?.[TURN_HANDLE];
    if (!turn || typeof handlers.send !== 'function') {
      throw new TypeError('Chat turn execution requires a current turn handle and send().');
    }
    if (!isTurnCurrent(turn)) {
      if (!disposed && activeTurn === turn && !cancelOperation) {
        activeTurn = null;
        cleanupTurn(turn);
        publishState();
      }
      return null;
    }
    try {
      const result = await handlers.send(handle);
      if (result?.cancelled === true) {
        if (!disposed) cleanupTurn(turn);
        return null;
      }

      const cancelOutcome = await awaitCancelDecision(turn, result);
      if (cancelOutcome && cancelOutcome.kind !== 'resume') return result;
      if (disposed) return result;
      if (!isTurnCurrent(turn)) {
        if (!cancelOperation?.turn || cancelOperation.turn !== turn) cleanupTurn(turn);
        return result;
      }

      if (typeof handlers.onReply === 'function') await handlers.onReply(result, handle);
      removePending(turn);
      return result;
    } catch (error) {
      const cancelOutcome = await awaitCancelDecision(turn, undefined, error);
      if (cancelOutcome && cancelOutcome.kind !== 'resume') return null;
      if (disposed) return null;
      cleanupTurn(turn);
      if (isTurnCurrent(turn) && typeof handlers.onError === 'function') handlers.onError(error, handle);
      return null;
    } finally {
      finishTurn(turn);
    }
  }

  async function cancelCurrentTurn(options = {}) {
    if (disposed || !activeTurn || cancelOperation) return { cancelled: false };
    const turn = activeTurn;
    activeTurn = null;
    const operation = {
      turn,
      sessionId: turn.sessionId,
      promise: null,
      resolve: null,
      settled: false,
      pendingResult: undefined,
      pendingError: undefined
    };
    operation.promise = new Promise((resolve) => { operation.resolve = resolve; });
    cancelOperation = operation;
    publishState();

    let result;
    try {
      result = await api.cancelChatRequest(operation.sessionId);
    } catch (error) {
      return restoreTurnAfterCancelError(operation, error, options.onError);
    }
    if (!cancellationBelongsToCurrentSession(operation)) return abandonCancellation(operation);

    if (result?.cancelled === true) {
      cleanupTurn(turn);
      cancelOperation = null;
      settleCancellation(operation, { kind: 'cancelled' });
      publishState();
      return result;
    }

    // Main 没有确认取消时，原请求可能已提交，重新读取 Main 的聊天记录来确定界面内容。
    let state;
    try {
      if (typeof api.getChatState !== 'function') throw new TypeError('Chat state refresh is unavailable.');
      state = await api.getChatState();
    } catch (error) {
      return restoreTurnAfterCancelError(operation, error, options.onError);
    }
    if (!cancellationBelongsToCurrentSession(operation)) return abandonCancellation(operation);

    cleanupTurn(turn);
    applyChatStateInternal(state, undefined, operation);
    if (ownsCancellation(operation)) {
      cancelOperation = null;
      settleCancellation(operation, { kind: 'refreshed' });
      publishState();
    }
    return result || { cancelled: false };
  }

  function addDisposer(disposer) {
    if (typeof disposer !== 'function') return () => {};
    if (disposed) {
      try { disposer(); } catch { /* A late disposer still detaches its own resource. */ }
      return () => {};
    }
    disposers.add(disposer);
    let active = true;
    return () => {
      if (!active) return;
      active = false;
      disposers.delete(disposer);
    };
  }

  function dispose() {
    if (disposed) return false;
    disposed = true;
    const turns = new Set([activeTurn, cancelOperation?.turn].filter(Boolean));
    const operation = cancelOperation;
    activeTurn = null;
    cancelOperation = null;
    for (const turn of turns) cleanupTurn(turn);
    if (operation) settleCancellation(operation, { kind: 'stale' });
    for (const disposer of disposers) {
      try { disposer(); } catch { /* Teardown continues even if one listener fails to detach. */ }
    }
    disposers.clear();
    for (const turn of turns) {
      try { Promise.resolve(api.cancelChatRequest?.(turn.sessionId)).catch(() => {}); }
      catch { /* Main also cancels requests when the Chat window closes. */ }
    }
    return true;
  }

  return {
    addDisposer,
    applyChatState,
    beginTurn,
    cancelCurrentTurn,
    dispose,
    getState,
    applySessionMetadata,
    isViewCurrent,
    refreshSessionMetadata,
    runTurn
  };
}

const api = { createChatTurnCoordinator };
if (typeof module === 'object' && module.exports) module.exports = api;
if (typeof window !== 'undefined') window.MaiChatTurnCoordinator = api;
})();
