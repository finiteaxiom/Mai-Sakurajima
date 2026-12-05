const { beginRelationshipWaiting } = require('./companion-state');
const { MAX_CONTACT_COUNT } = require('../settings/chat-settings');

function registerCompanionIpc({
  ipcMain, publicLifeState, publicMomentsState, createMomentPost, scheduleMomentPosting,
  commentOnMoment, addLifeItem, toggleLifeItem, deleteLifeItem, resetMindState, data,
  fetchWeather, deliverProactiveGreeting, saveMemory, deliverGirlfriendFollowUp
}) {
  ipcMain.handle('chat:get-life-state', () => publicLifeState());

  ipcMain.handle('chat:get-moments-state', () => publicMomentsState());

  ipcMain.handle('chat:generate-moment', async () => {
    const result = await createMomentPost({ automatic: false });
    scheduleMomentPosting(false);
    return result;
  });

  ipcMain.handle('chat:comment-on-moment', (_event, input) => (
    commentOnMoment(input?.postId, input?.content)
  ));

  ipcMain.handle('chat:add-life-item', (_event, input) => addLifeItem(input, 'manual'));

  ipcMain.handle('chat:toggle-life-item', (_event, id, completed) => (
    toggleLifeItem(id, completed)
  ));

  ipcMain.handle('chat:delete-life-item', (_event, id) => deleteLifeItem(id));

  ipcMain.handle('chat:reset-mind', () => resetMindState());

  ipcMain.handle('chat:refresh-weather', async () => {
    if (data.settings.deepseek.weatherEnabled !== true) {
      throw new Error('请先在设置中开启天气。');
    }
    const weather = await fetchWeather(true);
    return { ...publicLifeState(), weather };
  });

  ipcMain.handle('chat:send-proactive-greeting', () => {
    if (data.settings.deepseek.proactiveGreetingEnabled === false) {
      throw new Error('请先在设置中开启主动聊天。');
    }
    return deliverProactiveGreeting({
      shouldSpeak: true,
      reason: 'manual_preview'
    });
  });

  ipcMain.handle('chat:send-girlfriend-message', async () => {
    if (data.settings.deepseek.girlfriendModeEnabled !== true) {
      throw new Error('请先在设置中开启女友陪伴模式。');
    }
    beginRelationshipWaiting(data.memory, {
      waitingSince: Date.now(),
      waitingSessionId: data.memory.activeSessionId,
      lastCompanionMessageAt: 0,
      followUpCount: 0
    }, MAX_CONTACT_COUNT);
    saveMemory();
    return deliverGirlfriendFollowUp(true);
  });
}

module.exports = { registerCompanionIpc };
