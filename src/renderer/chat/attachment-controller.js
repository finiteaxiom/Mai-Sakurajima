function renderChatAttachment() {
  if (!pendingAttachment) document.getElementById('image-region').close();
  attachmentChip.replaceChildren();
  attachFileButton.disabled = choosingAttachment || chatTurnCoordinator.getState().busy;
  if (!pendingAttachment) return;
  const name = document.createElement('span');
  name.className = 'chat-attachment__chip';
  name.textContent = pendingAttachment.name + (pendingAttachment.contentTruncated ? '（仅发送开头摘录）' : '');
  const remove = document.createElement('button');
  remove.type = 'button';
  remove.textContent = '移除';
  remove.setAttribute('aria-label', '移除附件 ' + pendingAttachment.name);
  remove.addEventListener('click', removeChatAttachment);
  if (pendingAttachment.kind === 'image') {
    const preview = document.createElement('img');
    preview.src = pendingAttachment.regionThumbnail || pendingAttachment.thumbnail;
    preview.width = preview.height = 40;
    preview.alt = '本轮图片预览';
    const edit = document.createElement('button');
    edit.type = 'button';
    edit.textContent = pendingAttachment.region ? '调整选区' : '选区放大';
    edit.addEventListener('click', async () => {
      const current = pendingAttachment;
      try {
        const result = await window.chooseImageRegion(current);
        if (result && current === pendingAttachment) {
          Object.assign(current, result);
          renderChatAttachment();
        }
      } catch { showNotice('无法打开图片预览，请重新选择图片。'); }
    });
    attachmentChip.append(preview, edit);
    if (pendingAttachment.region) {
      const reset = document.createElement('button');
      reset.type = 'button';
      reset.textContent = '恢复整图';
      reset.onclick = () => {
        delete pendingAttachment.region;
        delete pendingAttachment.regionThumbnail;
        renderChatAttachment();
      };
      attachmentChip.append(reset);
    }
  }
  attachmentChip.append(name, remove);
}

async function selectChatAttachment() {
  const sessionId = activeChatSessionId();
  if (!sessionId || choosingAttachment || chatTurnCoordinator.getState().busy) return;
  const selection = ++attachmentSelection;
  choosingAttachment = true;
  renderChatAttachment();
  try {
    const result = await api.selectChatAttachment({ sessionId });
    if (selection !== attachmentSelection || chatTurnCoordinator.getState().disposed) {
      if (result?.attachment) await api.removeChatAttachment({ sessionId, id: result.attachment.id });
      return;
    }
    if (!result?.ok) throw new Error(result?.error?.userMessage || '无法添加附件。');
    if (result.attachment) pendingAttachment = result.attachment;
  } catch (error) {
    if (selection === attachmentSelection) showNotice(errorText(error));
  } finally {
    if (selection === attachmentSelection) {
      choosingAttachment = false;
      renderChatAttachment();
    }
  }
}

async function removeChatAttachment() {
  const attachment = pendingAttachment;
  if (!attachment) return;
  ++attachmentSelection;
  choosingAttachment = false;
  pendingAttachment = null;
  renderChatAttachment();
  try {
    await api.removeChatAttachment({ sessionId: activeChatSessionId(), id: attachment.id });
  } catch { showNotice('附件已从草稿移除。'); }
}
