// 暴露计时器的状态、开始和取消通道；计时与提醒逻辑由 Main 提供。
function registerTimerIpc({ ipcMain, publicReminderState, startReminder, cancelReminder }) {
  ipcMain.handle('timer:get-state', () => publicReminderState());
  ipcMain.handle('timer:start', (_event, input) => (
    startReminder(input?.minutes, input?.label, input?.mode)
  ));
  ipcMain.handle('timer:cancel', cancelReminder);
}

module.exports = { registerTimerIpc };
