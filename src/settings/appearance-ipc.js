const { normalizeWallpaperId, CUSTOM_WALLPAPER_ID, DEFAULT_WALLPAPER_ID } = require('../pet/wallpaper-catalog');
const { normalizeAvatarSelections, CUSTOM_AVATAR_ID } = require('../pet/avatar-catalog');

function registerAppearanceIpc({
  ipcMain, data, customWallpaperPath, saveSettings, publicChatSettings, importCustomWallpaper,
  getChatWindow, getMainWindow, assertProductDataWritable, deleteCustomResource,
  normalizeAppearanceSettings, requireAvatarTarget, importCustomAvatar, customAvatarPaths
}) {
  ipcMain.handle('chat:set-wallpaper', (_event, wallpaperId) => {
    data.settings.appearance.wallpaper = normalizeWallpaperId(wallpaperId, customWallpaperPath());
    saveSettings();
    return publicChatSettings();
  });

  ipcMain.handle('chat:choose-custom-wallpaper', async () => {
    const imported = await importCustomWallpaper(getChatWindow() || getMainWindow());
    if (imported) {
      assertProductDataWritable();
      data.settings.appearance.wallpaper = CUSTOM_WALLPAPER_ID;
      saveSettings();
    }
    return { ...publicChatSettings(), wallpaperSelectionChanged: imported };
  });

  ipcMain.handle('chat:clear-custom-wallpaper', async () => {
    deleteCustomResource(customWallpaperPath());
    data.settings.appearance.wallpaper = DEFAULT_WALLPAPER_ID;
    saveSettings();
    return publicChatSettings();
  });

  ipcMain.handle('chat:set-appearance', (_event, input) => {
    data.settings.appearance = normalizeAppearanceSettings({
      ...data.settings.appearance,
      ...(input && typeof input === 'object' ? input : {})
    });
    saveSettings();
    return publicChatSettings();
  });

  ipcMain.handle('chat:choose-custom-avatar', async (_event, target) => {
    const normalizedTarget = requireAvatarTarget(target);
    const imported = await importCustomAvatar(getChatWindow() || getMainWindow(), normalizedTarget);
    if (imported) {
      assertProductDataWritable();
      data.settings.appearance.avatars = {
        ...normalizeAvatarSelections(data.settings.appearance.avatars, customAvatarPaths()),
        [normalizedTarget]: CUSTOM_AVATAR_ID
      };
      saveSettings();
    }
    return { ...publicChatSettings(), avatarSelectionChanged: imported };
  });

  ipcMain.handle('chat:clear-custom-avatar', async (_event, target) => {
    const normalizedTarget = requireAvatarTarget(target);
    deleteCustomResource(customAvatarPaths()[normalizedTarget]);
    data.settings.appearance.avatars = {
      ...normalizeAvatarSelections(data.settings.appearance.avatars, customAvatarPaths()),
      [normalizedTarget]: ''
    };
    saveSettings();
    return publicChatSettings();
  });
}

module.exports = { registerAppearanceIpc };
