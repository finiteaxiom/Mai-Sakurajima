const { startFocusSession, finishFocusSession } = require('./life-assistant');

function createReminderService({
  data, getTimerWindow, refreshTrayMenu, saveMemory, saveSettings, broadcastAssistantState,
  showPet, temporarilyRevealPet, getMainWindow, getChatWindow
}) {
  let reminderTimer = null;

  function publicReminderState() {
    const endAt = Number(data.settings.reminder?.endAt) || 0;
    const remainingMs = Math.max(0, endAt - Date.now());
    return {
      active: remainingMs > 0,
      endAt: remainingMs > 0 ? endAt : 0,
      remainingMs,
      label: String(data.settings.reminder?.label || '番茄钟').slice(0, 40),
      mode: ['study', 'work', 'reading', 'creative', 'rest', 'custom'].includes(data.settings.reminder?.mode)
        ? data.settings.reminder.mode
        : 'study',
      startedAt: Math.max(0, Number(data.settings.reminder?.startedAt) || 0),
      minutes: Math.max(1, Math.min(180, Number(data.settings.reminder?.minutes) || 25))
    };
  }

  function broadcastTimerState() {
    const state = publicReminderState();
    const chat = getChatWindow();
    if (chat && !chat.isDestroyed()) chat.webContents.send('timer:state', state);
    const pet = getMainWindow();
    if (pet && !pet.isDestroyed()) pet.webContents.send('timer:state', state);
    if (getTimerWindow() && !getTimerWindow().isDestroyed()) {
      getTimerWindow().webContents.send('timer:state', state);
    }
    refreshTrayMenu();
    return state;
  }

  function reminderMenuLabel() {
    const state = publicReminderState();
    if (!state.active) {
      return '';
    }
    const totalSeconds = Math.ceil(state.remainingMs / 1000);
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = String(totalSeconds % 60).padStart(2, '0');
    return `${state.label} · ${minutes}:${seconds}`;
  }

  function scheduleReminder() {
    clearTimeout(reminderTimer);
    const state = publicReminderState();
    if (!state.active) {
      if (Number(data.settings.reminder?.endAt) > 0) {
        reminderTimer = setTimeout(finishReminder, 900);
      }
      return;
    }
    reminderTimer = setTimeout(finishReminder, Math.min(state.remainingMs, 2147483000));
  }

  function startReminder(minutes, label, mode = 'study') {
    if (publicReminderState().active) throw new Error('已有计时正在进行，请先结束当前计时。');
    const normalizedMinutes = Number(minutes);
    if (!Number.isFinite(normalizedMinutes) || normalizedMinutes < 1 || normalizedMinutes > 180) {
      throw new Error('倒计时必须在 1 到 180 分钟之间。');
    }
    const now = Date.now();
    const normalizedMode = ['study', 'work', 'reading', 'creative', 'rest', 'custom'].includes(mode) ? mode : 'study';
    data.settings.reminder = {
      endAt: now + Math.round(normalizedMinutes * 60 * 1000),
      label: String(label || '番茄钟').trim().slice(0, 40) || '番茄钟',
      mode: normalizedMode,
      startedAt: now,
      minutes: normalizedMinutes
    };
    data.memory.assistant = startFocusSession(data.memory.assistant, {
      minutes: normalizedMinutes,
      label: data.settings.reminder.label,
      mode: normalizedMode
    }, now);
    saveMemory();
    saveSettings();
    scheduleReminder();
    broadcastAssistantState();
    return broadcastTimerState();
  }

  function cancelReminder() {
    clearTimeout(reminderTimer);
    data.memory.assistant = finishFocusSession(data.memory.assistant, { cancelled: true }, Date.now());
    data.settings.reminder = { endAt: 0, label: '番茄钟', mode: 'study', startedAt: 0, minutes: 25 };
    saveMemory();
    saveSettings();
    broadcastAssistantState();
    return broadcastTimerState();
  }

  function finishReminder() {
    clearTimeout(reminderTimer);
    const label = String(data.settings.reminder?.label || '番茄钟').slice(0, 40);
    const mode = data.settings.reminder?.mode || 'study';
    data.memory.assistant = finishFocusSession(data.memory.assistant, {}, Date.now());
    data.settings.reminder = { endAt: 0, label: '番茄钟', mode: 'study', startedAt: 0, minutes: 25 };
    saveMemory();
    saveSettings();
    broadcastTimerState();
    broadcastAssistantState();
    showPet('jump');
    temporarilyRevealPet(10000);
    const payload = {
      content: `${label}时间到了。${mode === 'study' || mode === 'reading' ? '这一段学习已经记下来了，要不要顺手总结一下刚才最重要的内容？' : '辛苦了，休息一下再继续吧。'}`,
      action: 'jump',
      emotion: 'happy',
      createdAt: new Date().toISOString()
    };
    if (getMainWindow() && !getMainWindow().isDestroyed()) {
      getMainWindow().webContents.send('pet:reminder', payload);
    }
    if (getChatWindow() && !getChatWindow().isDestroyed()) {
      getChatWindow().webContents.send('chat:proactive-greeting', payload);
    }
  }

  function stopReminderTimer() {
    clearTimeout(reminderTimer);
    reminderTimer = null;
  }

  return {
    publicReminderState, reminderMenuLabel, scheduleReminder, startReminder, cancelReminder,
    stopReminderTimer
  };
}

module.exports = { createReminderService };
