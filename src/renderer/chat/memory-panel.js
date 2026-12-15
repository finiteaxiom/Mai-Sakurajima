function memoryDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleDateString('zh-CN');
}

const MEMORY_CATEGORY_LABELS = {
  identity: '身份资料',
  preference: '喜好',
  relationship: '关系与称呼',
  goal: '长期目标',
  routine: '习惯',
  experience: '重要经历',
  boundary: '边界',
  other: '其他'
};

const MEMORY_TEMPORAL_LABELS = {
  historical: '过去',
  current: '当前',
  future: '未来',
  uncertain: '时间待确认'
};

let undoMemoryTimer;
function hideMemoryUndo() {
  clearTimeout(undoMemoryTimer);
  const bar = document.getElementById('memory-undo');
  bar.hidden = true;
  bar.replaceChildren();
}
async function changeMemory(id, action, input) {
  memories = await api.correctMemory(id, action, input);
  const bar = document.getElementById('memory-undo');
  clearTimeout(undoMemoryTimer);
  bar.hidden = false;
  const undo = miniAction('撤销', '撤销上一次记忆操作', async () => {
    memories = await api.correctMemory(id, 'undo', {});
    hideMemoryUndo();
    renderMemories();
  });
  bar.replaceChildren('已更新记忆，可在 30 秒内撤销。', undo);
  undoMemoryTimer = setTimeout(hideMemoryUndo, 30000);
}

function renderMemories() {
  memoryList.innerHTML = '';
  memorySummary.textContent = memories.length
    ? '本机保存了 ' + memories.length + ' 条记忆。展开一条记忆可调整使用范围或恢复旧版本。'
    : '想让麻衣记住什么？可以直接写下来，也可以从聊天里提取。';
  memoryEmpty.classList.toggle('memory-empty--hidden', memories.length > 0);
  clearMemoryButton.disabled = memories.length === 0;

  for (const memory of memories) {
    const item = document.createElement('article');
    item.className = `memory-item${memory.pinned ? ' memory-item--pinned' : ''}`;
    const content = document.createElement('div');
    content.className = 'memory-item__content';
    const text = document.createElement('p');
    text.textContent = memory.text;
    const meta = document.createElement('small');
    const confidence = Math.round(Math.max(0, Math.min(1, Number(memory.confidence) || 0)) * 100);
    const sourceLabel = memory.source === 'manual' ? '手动确认' : `聊天提取 · 可信度 ${confidence}%`;
    const temporalLabel = MEMORY_TEMPORAL_LABELS[memory.temporalStatus] || '';
    meta.textContent = `${memory.pinned ? '核心记忆 · ' : ''}${MEMORY_CATEGORY_LABELS[memory.category] || '其他'}${temporalLabel ? ` · ${temporalLabel}` : ''} · 重要度 ${memory.importance || 1}/5 · ${sourceLabel}${memory.confirmationCount > 1 ? ` · 确认 ${memory.confirmationCount} 次` : ''}${memory.updatedAt ? ` · ${memoryDate(memory.updatedAt)}` : ''}`;
    const detailText = meta.textContent;
    meta.textContent = [memory.pinned && '核心记忆', MEMORY_CATEGORY_LABELS[memory.category] || '其他',
      memory.updatedAt && memoryDate(memory.updatedAt)].filter(Boolean).join(' · ');
    if (memory.evidence) {
      item.title = `用户原话：${memory.evidence}`;
    }
    content.append(text, meta);
    if (memory.cause || memory.effect) {
      const causal = document.createElement('small');
      causal.className = 'memory-item__causal';
      causal.textContent = [memory.cause ? `原因：${memory.cause}` : '', memory.effect ? `结果：${memory.effect}` : ''].filter(Boolean).join(' · ');
      content.appendChild(causal);
    }
    const correctionActions = document.createElement('div');
    correctionActions.className = 'memory-correction-actions';
    if (memory.sourceMessageId || memory.evidence) {
      correctionActions.append(miniAction('查看原话', '回到产生这条记忆的历史消息', () => locateOriginalSource({
        sessionId: memory.sourceSessionId,
        messageId: memory.sourceMessageId,
        evidence: memory.evidence
      })));
    }
    if (memory.source !== 'manual' || confidence < 100) {
      correctionActions.append(miniAction('✓ 正确', '确认这条记忆真实有效', async () => {
        await changeMemory(memory.id, 'confirm', {});
        renderMemories();
      }));
    }
    correctionActions.append(
      miniAction('修正', '告诉麻衣这件事现在的正确说法', async () => {
        const values = await openInputDialog({
          title: '修正长期记忆',
          description: '请写下这件事现在准确的说法。',
          fields: [{ name: 'text', label: '正确内容', value: memory.text, type: 'textarea', maxLength: 360 }]
        });
        if (!values || values.text === memory.text) return;
        await changeMemory(memory.id, 'update', { text: values.text });
        renderMemories();
      }),
      miniAction('这是误会', '删除并禁止再次自动记住同一错误', async () => {
        if (!window.confirm('确定这是麻衣的误会吗？这条记忆会被删除，并阻止相同错误再次被自动写入。')) return;
        await changeMemory(memory.id, 'reject', {});
        renderMemories();
        showNotice('已经记下这是误会，以后不会再把同一内容当成事实。');
      }, true)
    );
    const details = document.createElement('details');
    const label = document.createElement('summary');
    label.textContent = ['使用范围与修订', memory.excludeReply && '回答停用', memory.excludeReel && '短片隐藏',
      memory.quietUntil > Date.now() && '暂停至 ' + new Date(memory.quietUntil).toLocaleString('zh-CN')].filter(Boolean).join(' · ');
    details.append(label);
    const explain = document.createElement('p');
    explain.textContent = '只控制这条记忆和可关联的来源。聊天原文、独立记录、备份和已导出短片不变。';
    const provenance = document.createElement('p');
    provenance.textContent = detailText;
    details.append(provenance, explain);
    for (const [field, value, on, off] of [
      ['quiet', memory.quietUntil > Date.now(), '恢复主动提起', '24 小时内不主动提起'],
      ['excludeReply', memory.excludeReply, '允许回答使用', '回答时不用'],
      ['excludeReel', memory.excludeReel, '允许加入短片', '不放进短片']
    ]) {
      details.append(miniAction(value ? on : off, on + ' / ' + off, async () => {
        await changeMemory(memory.id, 'visibility', { [field]: !value });
        renderMemories();
      }));
    }
    const deadline = document.createElement('input');
    deadline.type = 'datetime-local';
    deadline.setAttribute('aria-label', '暂不主动提起的截止时间');
    const localTime = ms => {
      const date = new Date(ms);
      return new Date(ms - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
    };
    deadline.min = localTime(Date.now() + 60000);
    deadline.value = localTime(memory.quietUntil > Date.now() ? memory.quietUntil : Date.now() + 86400000);
    const row = document.createElement('div');
    row.className = 'memory-deadline';
    row.append('暂不主动提起至', deadline, miniAction('设定时间', '使用本机时间', async () => {
      const until = new Date(deadline.value).getTime();
      if (!Number.isFinite(until) || until <= Date.now()) throw new Error('请选择将来的日期和时间。');
      await changeMemory(memory.id, 'visibility', { quietUntil: until });
      renderMemories();
    }));
    details.append(row);
    details.addEventListener('toggle', () => {
      if (details.open && details.isConnected) details.scrollIntoView({ block: 'nearest' });
    });
    for (const old of [...(memory.history || [])].reverse()) {
      if (!old.text || old.text === memory.text) continue;
      const entry = document.createElement('p');
      entry.textContent = old.text + ' ';
      entry.append(miniAction('恢复这版', '保留当前修订记录', async () => {
        await changeMemory(memory.id, 'update', { text: old.text });
        renderMemories();
      }));
      details.append(entry);
    }
    content.append(correctionActions, details);
    const actions = document.createElement('div');
    actions.className = 'memory-item__actions';
    const pinButton = document.createElement('button');
    pinButton.className = `memory-pin${memory.pinned ? ' memory-pin--active' : ''}`;
    pinButton.type = 'button';
    pinButton.textContent = memory.pinned ? '★' : '☆';
    pinButton.title = memory.pinned ? '取消核心记忆' : '设为核心记忆';
    pinButton.addEventListener('click', async () => {
      pinButton.disabled = true;
      try {
        memories = await api.updateMemory(memory.id, {
          text: memory.text,
          key: memory.key,
          category: memory.category,
          importance: memory.importance,
          pinned: !memory.pinned
        });
        hideMemoryUndo();
        renderMemories();
      } catch (error) {
        pinButton.disabled = false;
        showNotice(errorText(error));
      }
    });
    const deleteButton = document.createElement('button');
    deleteButton.className = 'memory-delete';
    deleteButton.type = 'button';
    deleteButton.textContent = '×';
    deleteButton.title = '删除这条记忆';
    deleteButton.addEventListener('click', async () => {
      if (!window.confirm('删除此记忆并阻止相同内容自动写回？原聊天和已有备份保留。')) return;
      deleteButton.disabled = true;
      try {
        await changeMemory(memory.id, 'delete', { note: '用户删除，禁止自动提取。' });
        renderMemories();
      } catch (error) {
        showNotice(errorText(error));
      }
    });
    actions.append(pinButton, deleteButton);
    item.append(content, actions);
    memoryList.appendChild(item);
  }
  renderCompanionContext();
}

async function addManualMemory() {
  const text = memoryTextInput.value.trim();
  if (!text) {
    memoryTextInput.focus();
    return;
  }
  addMemoryButton.disabled = true;
  try {
    memories = await api.addMemory({
      text,
      category: memoryCategorySelect.value,
      importance: Number(memoryImportanceSelect.value)
    });
    hideMemoryUndo();
    memoryTextInput.value = '';
    renderMemories();
  } catch (error) {
    showNotice(errorText(error));
  } finally {
    addMemoryButton.disabled = false;
  }
}

async function refreshMemories(isCurrent = () => true) {
  try {
    const [nextMemories, nextDiagnostics] = await Promise.all([
      api.getMemories(),
      api.getMemoryDiagnostics()
    ]);
    if (chatTurnCoordinator.getState().disposed || !isCurrent()) return false;
    memories = nextMemories;
    memoryDiagnostics = nextDiagnostics;
    renderMemories();
  } catch (error) {
    if (!chatTurnCoordinator.getState().disposed && isCurrent()) showNotice(errorText(error));
  }
}

async function rebuildMemoriesFromHistory() {
  if (!window.confirm('将重新扫描已保留的历史对话，只从你的原话中提取可验证事实。现有记忆不会被清空，冲突内容会保留修订记录。继续吗？')) {
    return;
  }
  rebuildMemoryButton.disabled = true;
  try {
    const result = await api.rebuildMemories();
    hideMemoryUndo();
    memories = Array.isArray(result?.memories) ? result.memories : memories;
    memoryDiagnostics = result?.diagnostics || memoryDiagnostics;
    renderMemories();
    const stats = result?.stats || {};
    showNotice(`历史记忆修复完成：扫描 ${stats.messages || 0} 条用户消息，新增 ${stats.added || 0} 条，更新 ${stats.updated || 0} 条。`);
  } catch (error) {
    showNotice(errorText(error));
  } finally {
    rebuildMemoryButton.disabled = false;
  }
}

async function clearAllMemory() {
  if (!window.confirm('确定仅清空全部长期记忆吗？历史对话会保留，此操作无法撤销。')) {
    return;
  }
  clearMemoryButton.disabled = true;
  try {
    await api.clearMemory();
    hideMemoryUndo();
    memories = [];
    renderMemories();
    showNotice('长期记忆已清空，历史对话和当前上下文仍然保留。');
  } catch (error) {
    showNotice(errorText(error));
  } finally {
    clearMemoryButton.disabled = memories.length === 0;
  }
}
