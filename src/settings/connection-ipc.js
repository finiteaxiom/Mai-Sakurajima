const { prepareChatSettings } = require('./chat-settings');

function registerConnectionIpc({
  ipcMain, data, normalizeAppearanceSettings, saveMemory, resetRelationshipWaiting,
  saveSettings, scheduleProactiveGreeting, scheduleGirlfriendFollowUp, scheduleMomentPosting,
  refreshTrayMenu, publicChatSettings, modelGateway, refreshMotion
}) {
  ipcMain.handle('chat:save-config', (_event, input) => {
    const { nextSettings, cityChanged } = prepareChatSettings(data.settings, input, normalizeAppearanceSettings);
    if (cityChanged) {
      data.memory.reality.weather = null;
      saveMemory();
    }
    if (nextSettings.deepseek.girlfriendModeEnabled !== true) {
      resetRelationshipWaiting();
      saveMemory();
    }
    data.settings = nextSettings;
    saveSettings();
    refreshMotion?.();
    scheduleProactiveGreeting(true);
    scheduleGirlfriendFollowUp();
    scheduleMomentPosting(true);
    refreshTrayMenu();
    return publicChatSettings();
  });

  ipcMain.handle('chat:test-connection', async () => {
    const result = await modelGateway.generate({
      ...modelGateway.requestConfiguration(),
      messages: [{ role: 'user', content: '请只回复：连接成功。' }], maxTokens: 64, structured: false
    });
    if (!String(result.rawContent || '').trim()) throw new Error('内置模型未返回正文，请重试。');
    return { ok: true };
  });
}

module.exports = { registerConnectionIpc };
