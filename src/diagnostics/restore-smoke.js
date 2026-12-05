const path = require('path');
const fs = require('fs');
const { dialog, app } = require('electron');
const { createBackupBundle } = require('../persistence/backup-engine');
const { writeSmokeReport } = require('./smoke-report');

function createRestoreSmoke({
  memoryPath, settingsPath, knowledgePath, workStore, customWallpaperPath, customAvatarPaths,
  productDataWriteProtection, saveMemory, saveSettings, saveKnowledge,
  snapshotUserDataForBackup, openChat, getChatWindow, importCustomAvatar, writeCustomResource,
  deleteCustomResource, createAutomaticBackup, refreshKnowledgeIndex, scheduleActivityTracking,
  scheduleKnowledgeRefresh, scheduleProactiveGreeting, scheduleGirlfriendFollowUp,
  scheduleMomentPosting, hasActivityTimer, hasKnowledgeRefreshTimer, hasScheduledContact,
  hasScheduledMoment, saveProductDataOnShutdown, releaseChatWindow, getStartupRecovery
}) {
  function captureRestoreTargetBytes(filePaths) {
    return filePaths.map((filePath) => {
      try {
        return { name: path.basename(filePath), base64: fs.readFileSync(filePath).toString('base64') };
      } catch (error) {
        if (error?.code === 'ENOENT') return { name: path.basename(filePath), base64: null };
        throw error;
      }
    });
  }

  async function runRestoreProtectionSmoke(outputPath) {
    const assert = require('node:assert/strict');
    let report = { ok: false };
    const originalRenameSync = fs.renameSync;
    const originalUnlinkSync = fs.unlinkSync;
    const originalShowOpenDialog = dialog.showOpenDialog;
    const targetPaths = [
      memoryPath(), settingsPath(), knowledgePath(), workStore.filePath,
      customWallpaperPath(), ...Object.values(customAvatarPaths())
    ];
    const testBackupPath = String(process.env.MAI_RESTORE_PROTECTION_BACKUP || '');
    let smokeStage = 'seed-user-data';
    let commitFailures = 0;
    let rollbackFailureEnabled = false;
    let rollbackFailureInjected = false;
    let pendingAssetDialogResolve = null;

    try {
      assert.equal(productDataWriteProtection.state, 'ready');
      saveMemory();
      saveSettings();
      saveKnowledge();
      workStore.save();
      assert.equal(fs.existsSync(customWallpaperPath()), false, 'smoke expects an isolated userData directory');
      assert.equal(fs.existsSync(customAvatarPaths().mai), false, 'smoke expects an isolated userData directory');
      assert.equal(fs.existsSync(customAvatarPaths().user), false, 'smoke expects an isolated userData directory');

      const imageFixturePath = path.join(app.getPath('userData'), 'restore-protection-smoke-input.png');
      fs.copyFileSync(path.join(app.getAppPath(), 'assets', 'mai-icon.png'), imageFixturePath);
      const fixtureImageBytes = Buffer.from([0xff, 0xd8, 0xff, 0xd9]);
      const fixtureResource = { mimeType: 'image/jpeg', dataBase64: fixtureImageBytes.toString('base64') };
      const backupSnapshot = snapshotUserDataForBackup();
      backupSnapshot.resources = {
        customWallpaper: fixtureResource,
        customAvatars: { mai: fixtureResource, user: fixtureResource }
      };
      fs.mkdirSync(path.dirname(testBackupPath), { recursive: true });
      fs.writeFileSync(testBackupPath, JSON.stringify(createBackupBundle(backupSnapshot), null, 2), 'utf8');

      smokeStage = 'install-fault-injection-and-open-chat';
      const targetWallpaper = path.resolve(customWallpaperPath());
      const targetAvatarUser = path.resolve(customAvatarPaths().user);
      fs.renameSync = (source, target, ...args) => {
        if (path.resolve(target) === targetAvatarUser && String(source).includes('restore-new-') && commitFailures < 2) {
          commitFailures += 1;
          throw Object.assign(new Error('Smoke-injected mid-commit replacement failure.'), { code: 'EPERM' });
        }
        return originalRenameSync.call(fs, source, target, ...args);
      };
      fs.unlinkSync = (target, ...args) => {
        if (rollbackFailureEnabled && path.resolve(target) === targetWallpaper) {
          rollbackFailureInjected = true;
          throw Object.assign(new Error('Smoke-injected rollback deletion failure.'), { code: 'EACCES' });
        }
        return originalUnlinkSync.call(fs, target, ...args);
      };

      openChat();
      const contents = getChatWindow()?.webContents;
      assert.ok(contents, 'Chat window should be created for the restore UI smoke.');
      if (contents.isLoadingMainFrame()) {
        await Promise.race([
          new Promise((resolve, reject) => {
            const onFinish = () => { contents.removeListener('did-fail-load', onFail); resolve(); };
            const onFail = (_event, code, description) => {
              contents.removeListener('did-finish-load', onFinish);
              reject(new Error(`Chat load failed (${code}): ${description}`));
            };
            contents.once('did-finish-load', onFinish);
            contents.once('did-fail-load', onFail);
          }),
          new Promise((_, reject) => setTimeout(() => reject(new Error('Restore protection UI smoke timed out while loading Chat.')), 15000))
        ]);
      }
      await contents.executeJavaScript(`void (window.confirm = () => true);`);
      const clickRestoreAndWaitFor = async (needle) => {
        await contents.executeJavaScript(`document.getElementById('restore-backup').click()`);
        const encodedNeedle = JSON.stringify(needle);
        return contents.executeJavaScript(`new Promise((resolve, reject) => {
        const needle = ${encodedNeedle};
        const startedAt = Date.now();
        const check = () => {
          const text = document.getElementById('notice')?.textContent || '';
          if (text.includes(needle)) resolve(text);
          else if (Date.now() - startedAt > 10000) reject(new Error('Restore UI did not show the expected notice.'));
          else setTimeout(check, 40);
        };
        check();
      })`);
      };

      smokeStage = 'ordinary-rollback-through-chat-ui';
      const ordinaryFailureNotice = await clickRestoreAndWaitFor('Smoke-injected mid-commit replacement failure.');
      assert.equal(commitFailures, 1);
      assert.equal(productDataWriteProtection.state, 'ready', 'a successful rollback must not freeze Main writes');
      assert.ok(ordinaryFailureNotice.includes('Smoke-injected mid-commit replacement failure.'));
      const ordinaryRollbackStayedWritable = true;
      saveMemory();
      saveSettings();
      saveKnowledge();
      const ordinaryRollbackWorkProject = workStore.createProject({ name: '普通回滚后仍可写入' });
      assert.ok(ordinaryRollbackWorkProject.id);

      const baselineBeforeProtectedFailure = captureRestoreTargetBytes(targetPaths);
      smokeStage = 'start-pending-resource-import';
      dialog.showOpenDialog = () => new Promise((resolve) => { pendingAssetDialogResolve = resolve; });
      const pendingAssetWrite = importCustomAvatar(getChatWindow(), 'mai');
      assert.equal(typeof pendingAssetDialogResolve, 'function');
      rollbackFailureEnabled = true;
      smokeStage = 'rollback-failure-through-chat-ui';
      const protectionNotice = await clickRestoreAndWaitFor('已暂停所有本地数据写入');
      assert.ok(protectionNotice.includes('请关闭并重新启动 Mai'));
      assert.ok(!protectionNotice.includes('完整备份已恢复'));
      assert.equal(commitFailures, 2);
      assert.equal(rollbackFailureInjected, true);
      assert.equal(productDataWriteProtection.state, 'restore-rollback-failed');
      const bytesAtFreeze = captureRestoreTargetBytes(targetPaths);

      pendingAssetDialogResolve({ canceled: false, filePaths: [imageFixturePath] });
      smokeStage = 'verify-frozen-main-writers';
      await assert.rejects(pendingAssetWrite, { code: 'PRODUCT_DATA_WRITE_PROTECTED' });

      const blockedErrors = {};
      for (const [name, action] of Object.entries({
        memory: () => saveMemory(),
        settings: () => saveSettings(),
        knowledge: () => saveKnowledge(),
        work: () => workStore.createProject({ name: '冻结后不得写入' }),
        resourceWrite: () => writeCustomResource(customWallpaperPath(), fixtureImageBytes),
        resourceDelete: () => deleteCustomResource(customWallpaperPath()),
        automaticBackup: () => createAutomaticBackup('restore-protection-smoke')
      })) {
        try { action(); } catch (error) { blockedErrors[name] = String(error?.code || ''); }
      }
      await assert.rejects(refreshKnowledgeIndex(), { code: 'PRODUCT_DATA_WRITE_PROTECTED' });
      scheduleActivityTracking();
      scheduleKnowledgeRefresh();
      scheduleProactiveGreeting();
      scheduleGirlfriendFollowUp();
      scheduleMomentPosting();
      const backgroundSchedulersStopped = !hasActivityTimer() && !hasKnowledgeRefreshTimer() && !hasScheduledContact() && !hasScheduledMoment();
      assert.equal(backgroundSchedulersStopped, true);
      const exitSave = saveProductDataOnShutdown();
      assert.equal(exitSave.memorySaved, false);
      assert.equal(exitSave.knowledgeSaved, false);
      assert.equal(exitSave.memoryError, 'PRODUCT_DATA_WRITE_PROTECTED');
      assert.equal(exitSave.knowledgeError, 'PRODUCT_DATA_WRITE_PROTECTED');
      assert.deepEqual(blockedErrors, {
        memory: 'PRODUCT_DATA_WRITE_PROTECTED',
        settings: 'PRODUCT_DATA_WRITE_PROTECTED',
        knowledge: 'PRODUCT_DATA_WRITE_PROTECTED',
        work: 'PRODUCT_DATA_WRITE_PROTECTED',
        resourceWrite: 'PRODUCT_DATA_WRITE_PROTECTED',
        resourceDelete: 'PRODUCT_DATA_WRITE_PROTECTED',
        automaticBackup: 'PRODUCT_DATA_WRITE_PROTECTED'
      });

      const bytesBeforeQuitEvent = captureRestoreTargetBytes(targetPaths);
      app.emit('before-quit', { preventDefault() {} });
      const bytesAfterQuitEvent = captureRestoreTargetBytes(targetPaths);
      assert.deepEqual(bytesAfterQuitEvent, bytesBeforeQuitEvent);
      const afterBlockedWrites = captureRestoreTargetBytes(targetPaths);
      const journalPath = path.join(app.getPath('userData'), 'mai-restore-transaction.json');
      const journal = JSON.parse(fs.readFileSync(journalPath, 'utf8'));
      const originalsRetained = journal.entries
        .filter((entry) => entry.existed)
        .every((entry) => fs.existsSync(path.join(app.getPath('userData'), entry.backup)));
      assert.deepEqual(afterBlockedWrites, bytesAtFreeze);
      assert.equal(originalsRetained, true);
      report = {
        ok: true,
        gateState: productDataWriteProtection.state,
        ordinaryRollbackStayedWritable,
        blockedErrors,
        pendingAssetWriteBlocked: true,
        backgroundRefreshBlocked: true,
        backgroundSchedulersStopped,
        shutdownSaveBlocked: true,
        actualBeforeQuitBlocked: true,
        targetBytesStableAfterBlockedWrites: true,
        journalAndOriginalsRetained: originalsRetained && journal.phase === 'committing',
        userNotice: protectionNotice,
        baselineBeforeProtectedFailure,
        bytesAtFreeze,
        afterBlockedWrites
      };
    } catch (error) {
      report = { ok: false, stage: smokeStage, error: error?.stack || error?.message || String(error) };
    } finally {
      fs.renameSync = originalRenameSync;
      fs.unlinkSync = originalUnlinkSync;
      dialog.showOpenDialog = originalShowOpenDialog;
      try { writeSmokeReport(outputPath, report); } catch (error) {
        report = { ok: false, error: `Could not write protection smoke report: ${error?.message || error}` };
      }
      if (getChatWindow() && !getChatWindow().isDestroyed()) getChatWindow().destroy();
      releaseChatWindow();
      app.exit(report.ok ? 0 : 1);
    }
  }

  function runRestoreRecoveryStartupSmoke(outputPath) {
    const report = {
      ok: productDataWriteProtection.state === 'ready'
        && getStartupRecovery()?.recovered === true
        && !fs.existsSync(path.join(app.getPath('userData'), 'mai-restore-transaction.json')),
      gateState: productDataWriteProtection.state,
      recovery: getStartupRecovery(),
      journalRemaining: fs.existsSync(path.join(app.getPath('userData'), 'mai-restore-transaction.json'))
    };
    try { writeSmokeReport(outputPath, report); } catch (error) {
      console.error('Could not write restore recovery smoke report:', error);
      app.exit(1);
      return;
    }
    app.exit(report.ok ? 0 : 1);
  }

  return {
    runRestoreProtectionSmoke, runRestoreRecoveryStartupSmoke
  };
}

module.exports = { createRestoreSmoke };
