const { screen } = require('electron');
const { currentScheduleEntry } = require('../life/world-engine');

function registerPetIpc({
  ipcMain, publicLifeState, publicPetSettings, residence,data, saveSettings, getMainWindow, WINDOW_WIDTH, WINDOW_HEIGHT,
  clampToDisplays, persistPosition, buildMenu, openChat, handlePetHover, setInvisibleMode,
  openTimerWindow, openAssistantWindow
}) {
  ipcMain.handle('pet:get-settings', () => {
    const result = publicPetSettings();
    if (data.settings.firstLaunch) {
      data.settings.firstLaunch = false;
      saveSettings();
    }
    return result;
  });
  ipcMain.handle('pet:activity', () => {
    const { key, endsAt } = currentScheduleEntry();
    const { weatherEnabled, weather } = publicLifeState();
    const sky = weatherEnabled && !weather?.stale ? weather?.description : '';
    const day=require('../life/living-space').dateKey(Date.now());
    const mail=data.memory?.livingSpace?.letters?.some(l=>!l.opened&&l.day<=day)||false;
    return { key, endsAt, mail, home:residence?.read(),sky: /雨|雷/.test(sky) ? 'rain' : /雪/.test(sky) ? 'snow' : '' };
  });

  ipcMain.handle('pet:get-context', () => ({
    cursor: screen.getCursorScreenPoint(),
    bounds: (!getMainWindow()?.isDestroyed?.() && getMainWindow()?.getBounds()) || { x: 0, y: 0, width: WINDOW_WIDTH, height: WINDOW_HEIGHT }
  }));

  ipcMain.on('pet:move-window', (_event, x, y) => {
    if (!getMainWindow() || !Number.isFinite(x) || !Number.isFinite(y)) {
      return;
    }
    const position = clampToDisplays(x, y);
    getMainWindow().setPosition(position.x, position.y);
  });

  ipcMain.on('pet:drag-end', persistPosition);

  ipcMain.on('pet:context-menu', () => {
    if (!getMainWindow()) {
      return;
    }
    buildMenu().popup({ window: getMainWindow() });
  });

  ipcMain.on('pet:hide', () => getMainWindow()?.hide());

  ipcMain.on('pet:open-chat', () => openChat(false));

  ipcMain.on('pet:hover-changed', (_event, hovered) => handlePetHover(hovered));

  ipcMain.handle('pet:set-invisible-mode', (_event, enabled) => setInvisibleMode(enabled));

  ipcMain.on('pet:open-timer', openTimerWindow);

  ipcMain.on('pet:open-assistant', (_event, tab) => openAssistantWindow(String(tab || 'today')));
}

module.exports = { registerPetIpc };
