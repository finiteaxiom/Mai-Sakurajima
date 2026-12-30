function resizeInput() {
  messageInput.style.height = 'auto';
  messageInput.style.height = `${Math.min(messageInput.scrollHeight, 120)}px`;
}

function clearSentDraft() {
  hideNotice();
  messageInput.placeholder = '';
  messageInput.focus({ preventScroll: true });
  messageInput.value = '';
  resizeInput();
}

function addTurnReferences(article, ids) {
  if (!ids?.length) return;
  const references = document.createElement('details');
  references.className = 'turn-references';
  const summary = document.createElement('summary');
  summary.textContent = '相关记忆';
  summary.setAttribute('aria-label', '查看本轮提供的 ' + ids.length + ' 条记忆');
  references.append(summary);
  references.addEventListener('toggle', async () => {
    references.replaceChildren(summary);
    if (!references.open) return;
    const lines = document.createElement('div');
    references.append(lines);
    try {
      const available = await api.getMemories();
      for (const fact of available.filter(f => !f.excludeReply && ids.includes(f.id))) {
        const item = document.createElement('p');
        item.textContent = fact.text;
        lines.append(item);
      }
      if (!lines.childElementCount) lines.textContent = '这些记忆目前不可查看。';
    } catch { lines.textContent = '暂时无法读取记忆。'; }
  });
  article.append(references);
}

async function cancelChatUiTurn() {
  const view = chatTurnCoordinator.getState();
  if (!view.activeTurnToken || view.cancellationPending) return;
  const result = await chatTurnCoordinator.cancelCurrentTurn({
    onError: () => showChatFeedback('暂时无法确认停止，请等待当前回复或稍后再试。', false)
  });
  const current = chatTurnCoordinator.getState();
  if (current.disposed || current.sessionId !== view.sessionId || current.turnSequence !== view.turnSequence || result?.stale || result?.error) return;
  showNotice(result?.beforeSend ? '已撤回，还没有发送。' : result?.cancelled === true
    ? '本次回复已停止。你可以重新输入，继续聊天。'
    : '当前回复已结束，已更新对话记录。');
}

// 附件正文只在 Main 中存在，发送时随本轮提交一次性标识。
async function sendMessage(options = {}) {
  const draft = String(options.content ?? messageInput.value).trim();
  let content = draft || (pendingAttachment?.kind === 'image' ? '这张图里有什么？' : '');
  const view = chatTurnCoordinator.getState();
  if (editingRecords || !content || choosingAttachment || view.disposed || !view.sessionId || (view.busy && !view.collecting)) return;
  if (!chatConfig.configured) {
    showNotice('内置模型不可用。请重新安装完整版 Mai，你的草稿仍在这里。');
    return;
  }

  if (view.collecting) {
    if (!pendingAttachment) chatTurnCoordinator.appendToTurn(content);
    return;
  }
  const attachment = pendingAttachment;
  const image = attachment?.kind === 'image';
  const { separator, userParts } = window.MaiChatBubbles;
  let pending, reveal, optimisticUserElement, quote;
  let frame = 0;
  let visibleText = '';
  let committed = false;
  const turn = chatTurnCoordinator.beginTurn({
    sessionId: view.sessionId,
    append: attachment ? null : next => {
      const combined = content + separator + next;
      if (combined.length > 12000 || userParts(combined).length === 1) {
        showNotice('这几句已经够长了。下一句还在输入框里，稍后可以继续发。');
        return false;
      }
      content = combined;
      clearSentDraft();
      for (const part of userParts(next)) appendBubble(optimisticUserElement, part);
      scrollToLatest();
      return true;
    },
    removeOptimistic: () => { if (!committed) optimisticUserElement.remove(); },
    removePending: () => {
      if (frame) cancelAnimationFrame(frame);
      if (pending?.classList.contains('message--pending')) pending.remove();
    },
    restoreDraft: () => {
      if (committed || messageInput.value.trim()) return;
      messageInput.value = content;
      if (quote) window.maiLetters?.restoreQuote(quote);
      resizeInput();
    }
  });
  if (!turn) return;
  quote = window.maiLetters?.takeQuote();
  clearSentDraft();
  updateChatTurnControls(chatTurnCoordinator.getState());
  optimisticUserElement = addMessage('user', content, { optimistic: true });
  pendingAttachment = null;
  renderChatAttachment();
  function paintStream() {
    frame = 0;
    if (!turn.isCurrent() || !pending.isConnected || !pending.classList.contains('message--pending')) return;
    pending.classList.add('message--streaming');
    pending.removeAttribute('role');
    pending.setAttribute('aria-label', '麻衣正在回复');
    reveal(visibleText);
  }
  return chatTurnCoordinator.runTurn(turn, {
    send: () => {
      // 同一时间主动消息可能已先落盘。Main 从最新记录组装上下文，这里只提交用户本轮原话。
      if (messagesElement.lastElementChild !== optimisticUserElement) messagesElement.append(optimisticUserElement);
      pending = addPendingMessage(image);
      reveal = window.createReplyBubbles(pending, { image, prompt: content });
      return api.sendChat({
        sessionId: turn.sessionId,
        timeline: true,
        messages: [{ role: 'user', content }],
        quote: quote && { sessionId: quote.sessionId, messageId: quote.messageId },
        place: window.maiComfort?.takePlace(),
        attachmentId: attachment?.id || '',
        reuseImage: attachment?.reuse === true,
        imageRegion: attachment?.region
      }, text => {
        if (!text || !turn.isCurrent() || !pending.isConnected || committed) return;
        visibleText = text;
        if (!pending.classList.contains('message--streaming')) paintStream();
        else if (!frame) frame = requestAnimationFrame(paintStream);
      });
    },
    onReply: (result, currentTurn) => {
      if (!currentTurn.isCurrent()) return;
      committed = true;
      if (result.previousSessionId === displayedSession) displayedSession = currentTurn.sessionId;
      conversation.push({ role: 'user', content }, { role: 'assistant', content: result.content });
      conversation = conversation.slice(-MAX_RENDER_CONTEXT_MESSAGES);
      if (attachment?.reuse && result.nextImageId) {
        pendingAttachment = { ...attachment, id: result.nextImageId, reuse: false };
        renderChatAttachment();
      }
      const metadata = { sessionId: currentTurn.sessionId, createdAt: result.createdAt };
      if (quote && result.userMessageId) window.maiLetters?.saveQuote({ ...metadata, messageId: result.userMessageId }, quote);
      confirmChatMessage(optimisticUserElement, 'user', content, { ...metadata, messageId: result.userMessageId });
      pending.classList.remove('message--pending', 'message--streaming');
      pending.removeAttribute('role');
      pending.removeAttribute('aria-label');
      const reply = window.MaiStructuredReply?.visibleHistoryText(result.content) ?? result.content;
      reveal(reply);
      confirmChatMessage(pending, 'assistant', reply, { ...metadata, messageId: result.assistantMessageId });
      addTurnReferences(pending, result.referenceIds);
      if (!currentTurn.isCurrent()) return;
      setMood(result);
      window.maiLiving?.respond(pending, result.emotion);
      const replyView = chatTurnCoordinator.getState();
      if (chatConfig.memoryEnabled) refreshMemories(() => chatTurnCoordinator.isViewCurrent(replyView));
      refreshLifeState(() => chatTurnCoordinator.isViewCurrent(replyView));
      renderCompanionWorkspace();
    },
    onError: (error, currentTurn) => {
      if (!currentTurn.isCurrent()) return;
      if (committed) return showChatFeedback('回复已保存，重新打开聊天即可查看。', false);
      if (visibleText) {
        optimisticUserElement.classList.add('interrupted');
        pending.classList.remove('message--pending', 'message--streaming');
        pending.classList.add('interrupted');
        pending.removeAttribute('aria-label');
        reveal(visibleText);
        const hint = document.createElement('small');
        hint.textContent = '回复中断 · 仅本页可见';
        pending.append(hint);
        messagesElement.append(optimisticUserElement, pending);
      }
      const emptyReply = errorText(error).includes('内置模型返回了空回复');
      const visionUnavailable = errorText(error).includes('缺少本地识图组件');
      const reason = visionUnavailable ? '缺少本地识图组件，请安装含视觉模型的完整版。' : emptyReply ? '麻衣这次没有生成回复。' : '本次回复未完成。';
      showChatFeedback(reason + (attachment ? '请重新选择文件后发送。' : emptyReply ? '可以编辑这条消息再试一次。' : '请稍后再次发送。'));
    }
  });
}
