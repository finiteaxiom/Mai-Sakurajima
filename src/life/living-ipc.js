'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { dailyThread, duePromise } = require('./season-calendar');
const { narrate } = require('./reel-narration');
const { publicSpace, mutate, monthReel } = require('./living-space');

function registerLivingIpc({
  ipcMain,
  isChatSender,
  data,
  saveMemory,
  assertProductDataWritable,
  dialog,
  getChatWindow,
  publicLifeState,
  modelGateway,
  journal,
  wallpaper,
  metrics,
  getPolicy
}) {
  const handle = (name, action) =>
    ipcMain.handle('living:' + name, (event, input) => {
      if (!isChatSender(event)) throw new Error('请在聊天窗口操作。');
      return action(input);
    });
  handle('journal', (input) => journal.run(input));
  handle('keepsake', ({ kind, day }) => {
    if (publicSpace(data.memory).keepsakes[kind] !== day) return null;
    return require('./room-journal').keepsakeDetail(data.memory, kind, day);
  });
  handle('wallpaper', (key) => wallpaper(key));
  handle('metrics', () => metrics());
  handle('scene', () => {
    const { weatherEnabled, weather } = publicLifeState();
    const { key, label, endsAt, detail, activity } = dailyThread(new Date());
    return {
      key,
      detail,
      activity,
      due: duePromise(data?.memory || {}, Date.now())?.title || '',
      label,
      endsAt,
      weather: weatherEnabled && !weather?.stale ? weather?.description || '' : '',
      ...getPolicy()
    };
  });
  handle('mail', () => publicSpace(data.memory));
  handle('change', (input) => {
    assertProductDataWritable();
    mutate(data.memory, input);
    saveMemory();
    return publicSpace(data.memory);
  });
  handle('month', (month) => monthReel(data.memory, month));
  let writing;
  handle('cancel-narration', () => writing?.abort());
  handle('narrate', async (month) => {
    const records = monthReel(data.memory, month);
    if (writing) throw new Error('正在写片尾。');
    const ticket = (writing = new AbortController());
    const sender = getChatWindow().webContents;
    const cancel = () => ticket.abort();
    sender.once('destroyed', cancel);
    try {
      return await narrate(
        modelGateway,
        records,
        AbortSignal.any([ticket.signal, AbortSignal.timeout(60000)])
      );
    } finally {
      sender.removeListener('destroyed', cancel);
      writing = null;
    }
  });
  handle('photo', async () => {
    const result = await dialog.showOpenDialog(getChatWindow(), {
      title: '选择回忆短片的照片',
      properties: ['openFile', 'dontAddToRecent'],
      filters: [{ name: '照片', extensions: ['jpg', 'jpeg', 'png'] }]
    });
    if (result.canceled || !result.filePaths[0]) return null;
    const { readAttachment } = require('../chat/attachments/workspace-capability-gateway');
    const { prepareImage } = require('../chat/attachments/image-snapshot');
    const file = result.filePaths[0];
    if (!/\.(jpe?g|png)$/i.test(file)) throw new Error('请选择 PNG 或 JPEG。');
    return (await readAttachment(file, prepareImage)).preview;
  });
  handle('export', async (bytes) => {
    if (
      !(bytes instanceof Uint8Array) ||
      bytes.length < 32 ||
      bytes.length > 64 * 1024 * 1024 ||
      Buffer.from(bytes.subarray(0, 4)).toString('hex') !== '1a45dfa3'
    )
      throw new Error('短片格式或大小异常。');
    const result = await dialog.showSaveDialog(getChatWindow(), {
      title: '保存回忆短片',
      defaultPath: 'Mai-' + Date.now() + '.webm',
      filters: [{ name: 'WebM 视频', extensions: ['webm'] }],
      properties: ['dontAddToRecent']
    });
    if (result.canceled || !result.filePath) return false;
    const target = result.filePath;
    if (
      !path.isAbsolute(target) ||
      /^[/\\]{2}/.test(target) ||
      !/\.webm$/i.test(target) ||
      target.slice(path.parse(target).root.length).includes(':')
    )
      throw new Error('请另选本地 WebM 文件。');
    const file = await fs.promises.open(target, 'wx');
    try {
      await file.writeFile(bytes);
      await file.sync();
    } finally {
      await file.close();
    }
    return true;
  });
}
module.exports = { registerLivingIpc };
