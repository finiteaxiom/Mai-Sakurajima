'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { localDateKey } = require('../life/intelligence');
const { createBackupBundle, createPortableExport } = require('./backup-engine');

function createBackupExport({ app, dialog, getWindow, assertProductDataWritable, snapshotUserDataForBackup, writeJsonAtomic }) {
  async function createUserBackup() {
    assertProductDataWritable();
    const result = await dialog.showSaveDialog(getWindow(), {
      title: '备份 Mai Sakurajima 的全部本地数据',
      defaultPath: path.join(app.getPath('documents'), `Mai-Sakurajima-完整备份-${localDateKey(new Date())}.json`),
      filters: [{ name: 'Mai Sakurajima 备份', extensions: ['json'] }]
    });
    if (result.canceled || !result.filePath) return { canceled: true };
    assertProductDataWritable();
    const bundle = createBackupBundle(snapshotUserDataForBackup());
    writeJsonAtomic(result.filePath, bundle);
    return { canceled: false, name: path.basename(result.filePath), path: result.filePath, size: fs.statSync(result.filePath).size };
  }

  async function exportUserData() {
    assertProductDataWritable();
    const result = await dialog.showSaveDialog(getWindow(), {
      title: '导出不含 API Key 的个人数据',
      defaultPath: path.join(app.getPath('documents'), `Mai-Sakurajima-数据导出-${localDateKey(new Date())}.json`),
      filters: [{ name: 'JSON 数据', extensions: ['json'] }]
    });
    if (result.canceled || !result.filePath) return { canceled: true };
    assertProductDataWritable();
    writeJsonAtomic(result.filePath, createPortableExport(snapshotUserDataForBackup()));
    return { canceled: false, name: path.basename(result.filePath), path: result.filePath, size: fs.statSync(result.filePath).size };
  }
  return { createUserBackup, exportUserData };
}

module.exports = { createBackupExport };
