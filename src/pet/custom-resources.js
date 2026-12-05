const { boundedInteger } = require('../settings/bounded-integer');
const path = require('path');
const { app, dialog, nativeImage } = require('electron');
const { publicWallpaperState, normalizeWallpaperId } = require('./wallpaper-catalog');
const { writeFileAtomic: persistFileAtomic } = require('../persistence/json-persistence');
const fs = require('fs');
const { publicAvatarState, AVATAR_TARGETS, normalizeAvatarSelections } = require('./avatar-catalog');

function createCustomResources({
  data, assertProductDataWritable
}) {
  function customWallpaperPath() {
    return path.join(app.getPath('userData'), 'custom-wallpaper.jpg');
  }

  function currentWallpaperState() {
    return publicWallpaperState(data.settings.appearance?.wallpaper, customWallpaperPath());
  }

  function customAvatarPaths() {
    const userData = app.getPath('userData');
    return {
      mai: path.join(userData, 'custom-avatar-mai.jpg'),
      user: path.join(userData, 'custom-avatar-user.jpg')
    };
  }

  function requireCustomResourceTarget(filePath) {
    const allowed = [customWallpaperPath(), ...Object.values(customAvatarPaths())].map((item) => path.resolve(item));
    const target = path.resolve(filePath);
    if (!allowed.includes(target)) throw new Error('不支持写入这个自定义资源路径。');
    return target;
  }

  function writeCustomResource(filePath, bytes) {
    assertProductDataWritable();
    return persistFileAtomic(requireCustomResourceTarget(filePath), bytes);
  }

  function deleteCustomResource(filePath) {
    assertProductDataWritable();
    const target = requireCustomResourceTarget(filePath);
    try { fs.unlinkSync(target); } catch (error) {
      if (error?.code !== 'ENOENT') throw error;
    }
  }

  function backupResource(filePath, maxBytes, label) {
    let bytes;
    try { bytes = fs.readFileSync(filePath); } catch (error) {
      if (error?.code === 'ENOENT') return null;
      throw error;
    }
    if (!bytes.length || bytes.length > maxBytes || bytes[0] !== 0xff || bytes[1] !== 0xd8) {
      throw new Error(`${label}文件无效或超出备份上限，完整备份已取消。`);
    }
    return { mimeType: 'image/jpeg', dataBase64: bytes.toString('base64') };
  }

  function snapshotCustomResources() {
    const avatars = customAvatarPaths();
    return {
      customWallpaper: backupResource(customWallpaperPath(), 20 * 1024 * 1024, '自定义壁纸'),
      customAvatars: {
        mai: backupResource(avatars.mai, 10 * 1024 * 1024, '麻衣头像'),
        user: backupResource(avatars.user, 10 * 1024 * 1024, '用户头像')
      }
    };
  }

  function currentAvatarState() {
    return publicAvatarState(data.settings.appearance?.avatars, customAvatarPaths());
  }

  function requireAvatarTarget(target) {
    if (!AVATAR_TARGETS.includes(target)) throw new Error('不支持的头像位置。');
    return target;
  }

  async function importCustomAvatar(ownerWindow, target) {
    const normalizedTarget = requireAvatarTarget(target);
    const selected = await dialog.showOpenDialog(ownerWindow, {
      title: normalizedTarget === 'mai' ? '选择麻衣头像' : '选择用户头像',
      properties: ['openFile'],
      filters: [{ name: '图片', extensions: ['jpg', 'jpeg', 'png'] }]
    });
    const sourcePath = selected.canceled ? '' : selected.filePaths?.[0];
    if (!sourcePath) return false;
    const stat = await fs.promises.stat(sourcePath);
    if (!stat.isFile() || stat.size > 10 * 1024 * 1024) throw new Error('头像必须是不超过 10 MB 的 JPG 或 PNG 图片。');
    let image = nativeImage.createFromPath(sourcePath);
    if (image.isEmpty()) throw new Error('无法读取这张图片，请选择有效的 JPG 或 PNG 文件。');
    const size = image.getSize();
    if (!size.width || !size.height || size.width * size.height > 20_000_000) throw new Error('头像像素尺寸过大，请选择不超过 2000 万像素的图片。');
    const scale = Math.min(1, 1024 / size.width, 1024 / size.height);
    if (scale < 1) image = image.resize({ width: Math.max(1, Math.round(size.width * scale)), height: Math.max(1, Math.round(size.height * scale)), quality: 'best' });
    const encoded = image.toJPEG(90);
    if (!encoded.length || encoded.length > 10 * 1024 * 1024) throw new Error('无法在安全大小内保存这张头像。');
    const targetPath = customAvatarPaths()[normalizedTarget];
    writeCustomResource(targetPath, encoded);
    return true;
  }

  async function importCustomWallpaper(ownerWindow) {
    const selected = await dialog.showOpenDialog(ownerWindow, {
      title: '选择本地壁纸',
      properties: ['openFile'],
      filters: [{ name: '图片', extensions: ['jpg', 'jpeg', 'png'] }]
    });
    const sourcePath = selected.canceled ? '' : selected.filePaths?.[0];
    if (!sourcePath) return false;
    const stat = await fs.promises.stat(sourcePath);
    if (!stat.isFile() || stat.size > 20 * 1024 * 1024) throw new Error('壁纸必须是不超过 20 MB 的 JPG 或 PNG 图片。');
    let image = nativeImage.createFromPath(sourcePath);
    if (image.isEmpty()) throw new Error('无法读取这张图片，请选择有效的 JPG 或 PNG 文件。');
    const size = image.getSize();
    if (!size.width || !size.height || size.width * size.height > 40_000_000) throw new Error('壁纸像素尺寸过大，请选择不超过 4000 万像素的图片。');
    const scale = Math.min(1, 3840 / size.width, 2160 / size.height);
    if (scale < 1) image = image.resize({ width: Math.max(1, Math.round(size.width * scale)), height: Math.max(1, Math.round(size.height * scale)), quality: 'best' });
    const encoded = image.toJPEG(90);
    if (!encoded.length || encoded.length > 20 * 1024 * 1024) throw new Error('无法在安全大小内保存这张壁纸。');
    const targetPath = customWallpaperPath();
    writeCustomResource(targetPath, encoded);
    return true;
  }

  function normalizeAppearanceSettings(value = {}) {
    const appearance = value && typeof value === 'object' ? value : {};
    return {
      wallpaper: normalizeWallpaperId(appearance.wallpaper, customWallpaperPath()),
      theme: ['auto', 'light', 'dark'].includes(appearance.theme) ? appearance.theme : 'auto',
      glassIntensity: ['soft', 'balanced', 'clear'].includes(appearance.glassIntensity)
        ? appearance.glassIntensity : 'balanced',
      transparency: boundedInteger(appearance.transparency, 58, 90, 72),
      uiScale: boundedInteger(appearance.uiScale, 90, 110, 100),
      chatDensity: ['comfortable', 'compact', 'relaxed'].includes(appearance.chatDensity)
        ? appearance.chatDensity : 'comfortable',
      motion: ['off', 'full', 'reduced'].includes(appearance.motion) ? appearance.motion : 'full',
      avatars: normalizeAvatarSelections(appearance.avatars, customAvatarPaths())
    };
  }

  return {
    customWallpaperPath, currentWallpaperState, customAvatarPaths, writeCustomResource,
    deleteCustomResource, snapshotCustomResources, currentAvatarState, requireAvatarTarget,
    importCustomAvatar, importCustomWallpaper, normalizeAppearanceSettings
  };
}

module.exports = { createCustomResources };
