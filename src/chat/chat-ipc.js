const { AttachmentError } = require('./attachments/workspace-capability-gateway');

function registerChatIpc({
  assertProductDataWritable, data, sanitizeMessages, conversationState, chatRequestLifecycle,
  isChatAttachmentSender, chatAttachmentGateway, getChatService, createLlmDiagnostic,
  publicSessions, ipcMain, publicSessionMessages, publicChatState, createNewChatSession,
  selectChatSession, renameChatSession, deleteChatSession, clearChatHistory
}) {
  // Renderer 通过 preload 进入普通 Chat。先检查数据可写和会话容量，再为本轮创建 Main 请求。
  const chatSendHandler = async (event, input) => {
    assertProductDataWritable();
    const messages = Array.isArray(input) ? input : input?.messages;
    const sessionId = String(
      (Array.isArray(input) ? data.memory.activeSessionId : input?.sessionId)
      || data.memory.activeSessionId
    );
    const cleanMessages = sanitizeMessages(messages);
    const latestUserText = [...cleanMessages].reverse().find((message) => message.role === 'user')?.content || '';
    conversationState.assertCanAppendTurn(data.memory, {
      sessionId,
      userMessage: latestUserText ? { content: latestUserText } : null
    });
    const request = chatRequestLifecycle.begin({
      sessionId,
      senderId: event?.sender?.id
    });
    try {
      request.assertCurrent();
      const attachmentId = !Array.isArray(input) && input?.attachmentId;
      if (attachmentId && !isChatAttachmentSender(event)) throw new AttachmentError('请在当前聊天中发送附件。');
      let renew;
      const workspaceContext = attachmentId ? chatAttachmentGateway.consume(sessionId, attachmentId, input.imageRegion,
        input.reuseImage === true ? callback => { renew = callback; } : undefined) : null;
      const result = await getChatService().send({
        messages: cleanMessages,
        sessionId,
        requestId: request.requestId,
        signal: request.controller.signal,
        assertRequestCurrent: request.assertCurrent,
        workspaceContext,
        onDelta: typeof input?.viewId === 'string' && /^[a-f0-9-]{36}$/i.test(input.viewId)
          ? (_addition, text) => {
            request.assertCurrent();
            if (!event.sender.isDestroyed()) event.sender.send('chat:reply-text', { viewId: input.viewId, text });
          } : null,
        diagnostic: createLlmDiagnostic('chat_response', 'ChatService.send')
      });
      if (renew && !result.cancelled && !request.controller.signal.aborted) {
        const nextImageId = renew();
        if (nextImageId) return { ...result, nextImageId };
      }
      return result;
    } catch (error) {
      if (request.status === 'cancelled' || request.controller.signal.aborted) {
        return {
          cancelled: true,
          requestId: request.requestId,
          sessionId,
          sessions: publicSessions()
        };
      }
      throw error;
    } finally {
      // 无论成功、取消还是抛错，都要释放本轮的索引；finish 不会删除后来创建的请求。
      request.finish();
    }
  };
  ipcMain.handle('chat:send', chatSendHandler);

  ipcMain.handle('chat:cancel-current-request', (event, sessionId) => ({
    cancelled: chatRequestLifecycle.cancelSessionForSender(sessionId, event?.sender?.id, 'cancelled')
  }));

  ipcMain.handle('chat:get-history', () => publicSessionMessages());

  ipcMain.handle('chat:get-state', () => publicChatState());

  ipcMain.handle('chat:new-session', () => createNewChatSession());

  ipcMain.handle('chat:select-session', (_event, sessionId) => selectChatSession(sessionId));

  ipcMain.handle('chat:rename-session', (_event, sessionId, title) => renameChatSession(sessionId, title));

  ipcMain.handle('chat:delete-session', (_event, sessionId) => deleteChatSession(sessionId));

  ipcMain.handle('chat:clear-history', () => clearChatHistory());
  return chatSendHandler;
}

module.exports = { registerChatIpc };
