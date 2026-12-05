'use strict';

const { ChatAttachmentGateway, AttachmentError } = require('./workspace-capability-gateway');

function createAttachmentSession({ dialog, getChatWindow, getActiveSessionId }) {
  const gateway = new ChatAttachmentGateway({
    assertActiveSession(sessionId) {
      if (!sessionId || sessionId !== getActiveSessionId()) throw new AttachmentError('当前聊天已切换，请重新选择附件。');
    },
    async selectFile() {
      const selected = await dialog.showOpenDialog(getChatWindow(), {
        properties: ['openFile', 'dontAddToRecent'],
        title: '添加文本附件',
        filters: [{ name: '文本文件', extensions: ['txt', 'md'] }]
      });
      return selected.canceled ? '' : selected.filePaths[0];
    }
  });
  function isChatAttachmentSender(event) {
    const chatWindow = getChatWindow();
    return Boolean(chatWindow && !chatWindow.isDestroyed() && event?.sender === chatWindow.webContents
      && event.senderFrame === event.sender.mainFrame);
  }
  return { gateway, isChatAttachmentSender };
}

module.exports = { createAttachmentSession };
