// 注册生活助手的 IPC 通道；领域状态及保存由 Main 注入的回调处理。
function registerAssistantIpc({
  ipcMain,
  publicAssistantState,
  updateAssistantSettings,
  createAssistantBriefing,
  answerPromise,
  startFocus, saveFocusReflection
}) {
  ipcMain.handle('assistant:get-state', () => publicAssistantState());
  ipcMain.handle('assistant:save-settings', (_event, input) => updateAssistantSettings(input));
  ipcMain.handle('assistant:create-briefing', (_event, type) => createAssistantBriefing(type));
  ipcMain.handle('assistant:answer-promise', (_event, id, response) => answerPromise(id, response));
  ipcMain.handle('assistant:reflect-focus', (_event, id, text) => saveFocusReflection(id, text));
  ipcMain.handle('assistant:start-focus', (_event, input) => startFocus(input));
}

module.exports = { registerAssistantIpc };
