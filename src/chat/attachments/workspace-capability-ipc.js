'use strict';

const { AttachmentError } = require('./workspace-capability-gateway');

function registerChatAttachmentIpc({ ipcMain, gateway, isChatSender }) {
  const handle = (channel, action) => ipcMain.handle(channel, async (event, input) => {
    try {
      if (!isChatSender(event)) throw new AttachmentError('请在当前聊天中选择附件。');
      return { ok: true, ...await action(input || {}) };
    } catch (error) {
      return { ok: false, error: { userMessage: error instanceof AttachmentError ? error.message : '无法读取这个文件，请重新选择。' } };
    }
  });
  handle('chat-attachment:select', async ({ sessionId }) => ({ attachment: await gateway.select(sessionId) }));
  handle('chat-attachment:image', ({ sessionId, name, bytes }) => ({ attachment: gateway.importImage(sessionId, name, bytes) }));
  handle('chat-attachment:save-region', async ({ sessionId, id, region }) => ({ saved: await gateway.saveRegion(sessionId, id, region) }));
  handle('chat-attachment:remove', ({ sessionId, id }) => { gateway.remove(sessionId, id); });
}

module.exports = { registerChatAttachmentIpc };
