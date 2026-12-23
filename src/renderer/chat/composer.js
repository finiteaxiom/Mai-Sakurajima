function resizeInput() {
  messageInput.style.height = 'auto';
  messageInput.style.height = `${Math.min(messageInput.scrollHeight, 120)}px`;
}

function removeOptimisticMessage(targetConversation, message) {
  const index = targetConversation.indexOf(message);
  if (index >= 0) targetConversation.splice(index, 1);
}

async function cancelChatUiTurn() {
  const view = chatTurnCoordinator.getState();
  if (!view.activeTurnToken || view.cancellationPending) return;
  const result = await chatTurnCoordinator.cancelCurrentTurn({
    onError: () => showChatFeedback('暂时无法确认停止，请等待当前回复或稍后再试。', false)
  });
  const current = chatTurnCoordinator.getState();
  if (current.disposed || current.sessionId !== view.sessionId || current.turnSequence !== view.turnSequence || result?.stale || result?.error) return;
  showNotice(result?.cancelled === true
    ? '本次回复已停止。你可以重新输入，继续聊天。'
    : '当前回复已结束，已更新对话记录。');
}

// 附件正文只在 Main 中存在，发送时随本轮提交一次性标识。
async function sendMessage(options = {}) {
  const draft = String(options.content ?? messageInput.value).trim();
  const content = draft || (pendingAttachment?.kind === 'image' ? '这张图里有什么？' : '');
  if (!content || chatTurnCoordinator.getState().busy) return;
  if (!chatConfig.configured) {
    showNotice('内置模型不可用。请重新安装完整版 Mai，你的草稿仍在这里。');
    return;
  }

  if (choosingAttachment) return;
  const attachment = pendingAttachment;

  hideNotice();
  messageInput.placeholder = '';
  messageInput.focus({ preventScroll: true });
  messageInput.value = '';
  resizeInput();
  const requestSessionId = activeChatSessionId();
  const turnConversation = conversation;
  const optimisticUserMessage = { role: 'user', content };
  const optimisticUserElement = addMessage('user', content, { createdAt: new Date().toISOString() });
  turnConversation.push(optimisticUserMessage);
  const pending = addPendingMessage(attachment?.kind === 'image');
  const turn = chatTurnCoordinator.beginTurn({
    sessionId: requestSessionId,
    removeOptimistic: () => {
      optimisticUserElement.remove();
      removeOptimisticMessage(turnConversation, optimisticUserMessage);
    },
    removePending: () => { if (pending.classList.contains('message--pending')) pending.remove(); }
  });
  if (!turn) {
    pending.remove();
    optimisticUserElement.remove();
    removeOptimisticMessage(turnConversation, optimisticUserMessage);
    messageInput.value = content;
    resizeInput();
    return null;
  }

  pendingAttachment = null;
  renderChatAttachment();
  const sceneAtSend = window.maiLiving?.chatScene?.();
  let frame = 0;
  let visibleText = '';
  const bubble = pending.querySelector('.bubble');
  const reveal = window.createReplyReveal(bubble, { image: attachment?.kind === 'image' });
  function paintStream() {
    frame = 0;
    if (!turn.isCurrent() || !pending.isConnected || !pending.classList.contains('message--pending')) return;
    pending.classList.add('message--streaming');
    pending.removeAttribute('role');
    pending.setAttribute('aria-label', '麻衣正在回复');
    reveal(visibleText);
  }
  return chatTurnCoordinator.runTurn(turn, {
    send: () => api.sendChat({
      sessionId: requestSessionId,
      messages: turnConversation,
      place: window.maiComfort?.takePlace(),
      attachmentId: attachment?.id || '',
      reuseImage: attachment?.reuse === true,
      imageRegion: attachment?.region
    }, text => {
      if (!turn.isCurrent() || !pending.isConnected) return;
      visibleText = text;
      if (!pending.classList.contains('message--streaming')) paintStream();
      else if (!frame) frame = requestAnimationFrame(paintStream);
    }),
    onReply: async (result, currentTurn) => {
      if (!currentTurn.isCurrent()
        || activeChatSessionId() !== requestSessionId
        || conversation !== turnConversation) return;
      if (attachment?.reuse && result.nextImageId) {
        pendingAttachment = { ...attachment, id: result.nextImageId, reuse: false };
        renderChatAttachment();
      }
      if (result.userMessageId) optimisticUserElement.dataset.messageId = result.userMessageId;
      if (result.assistantMessageId) pending.dataset.messageId = result.assistantMessageId;
      pending.classList.remove('message--pending', 'message--streaming');
      pending.removeAttribute('role');
      pending.removeAttribute('aria-label');
      reveal(window.MaiStructuredReply?.visibleHistoryText(result.content) ?? result.content);
      const timestamp = messageTimestamp(result.createdAt);
      const time = document.createElement('time');
      time.className = 'message-time';
      time.textContent = timestamp.label;
      if (timestamp.iso) time.dateTime = timestamp.iso;
      pending.appendChild(time);
      if (result.referenceIds?.length) {
        const references = document.createElement('details');
        references.className = 'turn-references';
        const summary = document.createElement('summary');
        summary.textContent = '本轮提供了 ' + result.referenceIds.length + ' 条记忆';
        references.append(summary);
        references.addEventListener('toggle', async () => {
          if (!references.open) return;
          const lines = document.createElement('p');
          lines.textContent = '仅展示仍可查看的记录，内容以当前修订为准。';
          references.replaceChildren(summary, lines);
          try {
            const available = await api.getMemories();
            for (const fact of available.filter(f => !f.excludeReply && result.referenceIds.includes(f.id))) {
              const item = document.createElement('p');
              item.textContent = fact.text;
              lines.append(item);
            }
          } catch { lines.textContent = '暂时无法读取记忆。'; }
        });
        bubble.after(references);
      }
      groupTimestamp(pending, time, pending.previousElementSibling?.querySelector('time')?.dateTime);
      turnConversation.push({ role: 'assistant', content: result.content });
      conversation = turnConversation.slice(-MAX_RENDER_CONTEXT_MESSAGES);
      if (!currentTurn.isCurrent()) return;
      if (Array.isArray(result.sessions)) runtimeSessions = result.sessions;
      setMood(result);
      window.maiLiving?.respond(pending, result.emotion, content, sceneAtSend);
      const replyView = chatTurnCoordinator.getState();
      if (chatConfig.memoryEnabled) refreshMemories(() => chatTurnCoordinator.isViewCurrent(replyView));
      refreshLifeState(() => chatTurnCoordinator.isViewCurrent(replyView));
      renderHistory();
      renderCompanionWorkspace();
    },
    onError: (error, currentTurn) => {
      if (!currentTurn.isCurrent()) return;
      if (visibleText) {
        optimisticUserElement.classList.add('interrupted');
        pending.classList.remove('message--pending', 'message--streaming');
        pending.classList.add('interrupted');
        pending.removeAttribute('aria-label');
        bubble.textContent = visibleText;
        const hint = document.createElement('small');
        hint.textContent = '回复中断 · 仅本页可见';
        pending.append(hint);
        messagesElement.append(optimisticUserElement, pending);
      }
      const emptyReply = errorText(error).includes('内置模型返回了空回复');
      const visionUnavailable = errorText(error).includes('缺少本地识图组件');
      const reason = visionUnavailable ? '缺少本地识图组件，请安装含视觉模型的完整版。' : emptyReply ? '麻衣这次没有生成回复。' : '本次回复未完成。';
      showChatFeedback(reason + (attachment ? '请重新选择文件后发送。' : emptyReply ? '可以编辑这条消息再试一次。' : '请稍后再次发送。'));
      // Keep the user's draft available. Retrying is an explicit edit/send, never an automatic request.
      if (!messageInput.value.trim()) messageInput.value = content;
      resizeInput();
    }
  });
}
