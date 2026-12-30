const { AttachmentError } = require('./attachments/workspace-capability-gateway');
const { timelineContext } = require('./chat-timeline');

// 允许携带产品内的地点名，拒绝自由文本进入系统指令。
const places = new Set(['樱花车站','春日校园','夏日海风','夏日祭典','银杏小径','黄昏图书馆','窗外初雪','圣诞灯街',
  '深夜列车','蓝色水族馆','清晨的红茶','午后书桌','湘南海边的晚班电车','窗外的雨','夏日烟花','深夜的房间']);

function registerChatIpc({
  assertProductDataWritable, data, sanitizeMessages, conversationState, chatRequestLifecycle,
  isChatAttachmentSender, chatAttachmentGateway, getChatService, createLlmDiagnostic,
  publicSessions, ipcMain, publicSessionMessages, publicChatState, createNewChatSession,
  selectChatSession, renameChatSession, deleteChatSession, clearChatHistory,
  getChatTimeline, deleteChatMessages
}) {
  function requireChatWindow(event) {
    if (!isChatAttachmentSender(event)) throw new Error('请在聊天窗口操作。');
  }

  // Renderer 通过 preload 进入普通 Chat。先检查数据可写和会话容量，再为本轮创建 Main 请求。
  const chatSendHandler = async (event, input) => {
    const temporary = input?.temporary === true;
    if (temporary && (!isChatAttachmentSender(event) || input.attachmentId)) throw new Error('请在临时聊天中发送文字。');
    if (!temporary) assertProductDataWritable();
    const messages = Array.isArray(input) ? input : input?.messages;
    const sessionId = temporary ? 'temporary-' + event.sender.id : String(
      (Array.isArray(input) ? data.memory.activeSessionId : input?.sessionId)
      || data.memory.activeSessionId
    );
    let context = messages;
    if (!temporary && input?.timeline === true) {
      requireChatWindow(event);
      if (sessionId !== data.memory.activeSessionId) throw new Error('聊天记录已更新，请重试。');
      context = timelineContext(data.memory, Array.isArray(messages) && messages.at(-1), input.quote);
    }
    const cleanMessages = sanitizeMessages(context);
    const latestUserText = [...cleanMessages].reverse().find((message) => message.role === 'user')?.content || '';
    if (!temporary) conversationState.assertCanAppendTurn(data.memory, {
      sessionId,
      // 旧调用方按指定会话写入，无法跟随自动续段，仍在请求前执行原容量检查。
      allowContinuation: input?.timeline === true,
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
        temporary,
        responseInstruction: !temporary && places.has(input?.place)
          ? '本轮场景：你和用户刚才停留的虚拟场景名是「' + input.place + '」。如果问到刚才的场景，请直接说出这个名字。不要当成现实地点，不加入长期记忆。' : '',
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
      if (temporary) return result.cancelled ? { cancelled: true } : { content: result.content };
      if (renew && !result.cancelled && !request.controller.signal.aborted) {
        const nextImageId = renew(result.previousSessionId === sessionId ? result.sessionId : sessionId);
        if (nextImageId) return { ...result, nextImageId };
      }
      return result;
    } catch (error) {
      if (request.status === 'cancelled' || request.controller.signal.aborted) {
        if (temporary) return { cancelled: true };
        return {
          cancelled: true,
          requestId: request.requestId,
          sessionId,
          sessions: publicSessions()
        };
      }
      if (temporary) throw new Error('临时回复未完成，请检查本机模型后重试。');
      throw error;
    } finally {
      // 无论成功、取消还是抛错，都要释放本轮的索引；finish 不会删除后来创建的请求。
      request.finish();
    }
  };
  ipcMain.handle('chat:send', chatSendHandler);

  ipcMain.handle('chat:cancel-current-request', (event, sessionId) => ({
    cancelled: chatRequestLifecycle.cancelSessionForSender(sessionId === 'temporary' ? 'temporary-' + event.sender.id : sessionId, event?.sender?.id, 'cancelled')
  }));

  ipcMain.handle('chat:get-history', () => publicSessionMessages());

  ipcMain.handle('chat:get-state', () => publicChatState());

  ipcMain.handle('chat:get-timeline', (event, input) => {
    requireChatWindow(event);
    return getChatTimeline(input);
  });

  ipcMain.handle('chat:delete-messages', (event, input) => {
    requireChatWindow(event);
    assertProductDataWritable();
    return deleteChatMessages(input);
  });

  ipcMain.handle('chat:new-session', () => createNewChatSession());

  ipcMain.handle('chat:select-session', (_event, sessionId) => selectChatSession(sessionId));

  ipcMain.handle('chat:rename-session', (_event, sessionId, title) => renameChatSession(sessionId, title));

  ipcMain.handle('chat:delete-session', (_event, sessionId) => deleteChatSession(sessionId));

  ipcMain.handle('chat:clear-history', () => clearChatHistory());
  return chatSendHandler;
}

module.exports = { registerChatIpc };
