async function refreshDatabaseHealth() {
  checkDatabaseButton.disabled = true;
  try {
    const health = await api.checkDatabase();
    lifeHubState = { ...lifeHubState, health };
    renderDatabaseHealth(health);
    window.maiPages.notify(health.status === 'healthy' ? '数据库检查完成，没有发现结构错误。' : '数据库检查完成，请查看体检详情。');
  } catch (error) {
    window.maiPages.notify(errorText(error), true);
  } finally {
    checkDatabaseButton.disabled = false;
  }
}

async function createFullBackup() {
  createBackupButton.disabled = true;
  try {
    const result = await api.createBackup();
    if (!result?.canceled) window.maiPages.notify(`完整备份已保存：${result.name}`);
  } catch (error) {
    window.maiPages.notify(errorText(error), true);
  } finally {
    createBackupButton.disabled = false;
  }
}

async function exportPortableData() {
  exportDataButton.disabled = true;
  try {
    const result = await api.exportData();
    if (!result?.canceled) window.maiPages.notify(`个人数据已导出：${result.name}（不含 API Key）`);
  } catch (error) {
    window.maiPages.notify(errorText(error), true);
  } finally {
    exportDataButton.disabled = false;
  }
}

async function restoreFullBackup() {
  if (!window.confirm('恢复会替换备份覆盖的聊天、记忆、设置、知识索引、Work 记录和自定义图片。知识资料的原始文件仅保留路径引用。Mai 会先创建包含当前数据的恢复前备份。继续吗？')) return;
  restoreBackupButton.disabled = true;
  try {
    const result = await api.restoreBackup();
    if (result?.canceled) return;
    if (result?.writeProtectionActive) {
      window.maiPages.notify(result.message || '备份恢复失败，Mai 已暂停本地数据写入。请重新启动以重试事务恢复。', true);
      return;
    }
    setConnection(result.config);
    memories = result.memories || [];
    memoryDiagnostics = result.diagnostics || memoryDiagnostics;
    lifeHubState = result.hub || lifeHubState;
    continuityState = result.continuity || continuityState;
    window.maiLetters.clearQuote();
    applyChatState(await readChatState());
    [sharedLifeState, lifeState, momentsState] = await Promise.all([
      api.getSharedLife(), api.getLifeState(), api.getMomentsState()
    ]);
    await refreshWorkArchive();
    renderMemories();
    renderSharedLife();
    renderLifeState();
    renderMoments();
    const notes = [];
    if (result.missingResources?.length) notes.push(`备份缺少：${result.missingResources.join('、')}`);
    if (result.unavailableKnowledgeSources?.length) notes.push(`${result.unavailableKnowledgeSources.length} 个知识资料源路径当前不可访问，已保留备份中的索引内容`);
    if (result.cleanupWarnings?.length) notes.push('恢复事务清理将在下次启动时继续');
    window.maiPages.notify(`完整备份已恢复。恢复前的数据也已自动备份。${notes.length ? ` ${notes.join('。')}。` : ''}`, notes.length > 0);
  } catch (error) {
    window.maiPages.notify(errorText(error), true);
  } finally {
    restoreBackupButton.disabled = false;
  }
}

async function repairLocalDatabase() {
  if (!window.confirm('修复会重新规范化本地数据并重建人物、时间线和摘要；开始前会自动备份。继续吗？')) return;
  repairDatabaseButton.disabled = true;
  try {
    const result = await api.repairDatabase();
    lifeHubState = result.hub || { ...lifeHubState, health: result.after };
    renderSharedLife();
    window.maiPages.notify(result.after?.status === 'healthy' ? '数据库修复完成，现在状态良好。' : '数据库已完成整理，请查看剩余提醒。');
  } catch (error) {
    window.maiPages.notify(errorText(error), true);
  } finally {
    repairDatabaseButton.disabled = false;
  }
}
