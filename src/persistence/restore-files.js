'use strict';

const { AVATAR_TARGETS } = require('../pet/avatar-catalog');

function restoreFileEntries(paths, restoredMemory, restoredSettings, restoredKnowledge, restoredWork, resources) {
  const jsonBytes = (value) => Buffer.from(JSON.stringify(value, null, 2), 'utf8');

  const resourceBytes = (value) => value ? Buffer.from(value.dataBase64, 'base64') : null;
  return [
    { path: paths.memory, data: jsonBytes(restoredMemory) },
    { path: paths.settings, data: jsonBytes(restoredSettings) },
    { path: paths.knowledge, data: jsonBytes(restoredKnowledge) },
    { path: paths.work, data: jsonBytes(restoredWork) },
    { path: paths.wallpaper, data: resourceBytes(resources.customWallpaper) },
    ...AVATAR_TARGETS.map((target) => ({
      path: paths.avatars[target],
      data: resourceBytes(resources.customAvatars?.[target])
    }))
  ];
}

module.exports = { restoreFileEntries };
