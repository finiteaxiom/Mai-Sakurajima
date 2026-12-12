'use strict';

const { ChatAttachmentGateway, AttachmentError } = require('./workspace-capability-gateway');

function createAttachmentSession({ dialog, getChatWindow, getActiveSessionId }) {
  const gateway = new ChatAttachmentGateway({
    prepareImage: require('./image-snapshot').prepareImage,
    assertActiveSession(sessionId) {
      if (!sessionId || sessionId !== getActiveSessionId()) throw new AttachmentError('当前聊天已切换，请重新选择附件。');
    },
    async pickDestination() {
      const result = await dialog.showSaveDialog(getChatWindow(), {
        title: '收藏选区到本机文件夹', defaultPath: 'Mai-' + Date.now() + '.png',
        filters: [{ name: 'PNG 图片', extensions: ['png'] }], properties: ['dontAddToRecent']
      });
      return result.canceled ? '' : result.filePath;
    },
    async selectFile() {
      const selected = await dialog.showOpenDialog(getChatWindow(), {
        properties: ['openFile', 'dontAddToRecent'],
        title: '添加图片或文本附件',
        filters: [{ name: '图片与文本', extensions: ['png', 'jpg', 'jpeg', 'txt', 'md'] }]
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
