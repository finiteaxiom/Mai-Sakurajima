'use strict';

const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { dialog } = require('electron');

async function verifyVision(contents, directory) {
  let networkAttempts = 0;
  globalThis.fetch = async () => { networkAttempts++; throw new Error('Offline test blocked fetch'); };
  // The label occurs only in the pixels, never in the question or the file name.
  const data = await contents.executeJavaScript(`(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 640; canvas.height = 240;
    const ctx = canvas.getContext('2d'); ctx.fillStyle = 'white'; ctx.fillRect(0,0,640,240);
    ctx.fillStyle = 'black'; ctx.font = 'bold 110px Arial'; ctx.fillText('6385',145,150);
    return canvas.toDataURL('image/png').split(',')[1];
  })()`);
  const file = path.join(directory, 'card.png');
  fs.writeFileSync(file, Buffer.from(data, 'base64'));
  const jpeg = path.join(directory, 'preview.jpg');
  fs.writeFileSync(jpeg, require('electron').nativeImage.createFromPath(file).toJPEG(90));
  const exported = path.join(directory, 'saved-region.png');
  dialog.showSaveDialog = async () => ({ canceled: false, filePath: exported });
  let selections = 0;
  dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [++selections === 1 ? jpeg : file] });
  // Wait for the real inference process to receive a normalized snapshot before cancelling.
  const cancelStartedInference = async () => {
    const until = Date.now() + 90000;
    while (!fs.readdirSync(directory).some(name => name.startsWith('mai-visual-turn-'))) {
      if (Date.now() > until) throw new Error('Vision inference never started');
      await new Promise(resolve => setTimeout(resolve, 50));
    }
    await contents.executeJavaScript('cancelChatUiTurn()');
  };
  const verify = contents.executeJavaScript(`(async () => {
    const wait = async condition => {
      const until = Date.now()+180000;
      while (!condition()) { if (Date.now()>until) throw new Error('Vision UI timed out: '+notice.textContent); await new Promise(r=>setTimeout(r,80)); }
    };
    maiPages.open('focus');
    const frame = () => document.querySelector('#companion-page iframe')?.contentDocument;
    await wait(()=>frame()?.querySelector('#focus-panel:not(.is-hidden) #study-desk'));
    const desk = frame().getElementById('study-desk');
    await api.startTimer({minutes:1, label:'专注测试', mode:'study'});
    await wait(()=>desk.classList.contains('focus-running'));
    const clock = desk.querySelector('.desk-clock');
    const animationName = () => frame().defaultView.getComputedStyle(clock, '::after').animationName;
    const motion = frame().body.dataset.maiMotion;
    if (motion === 'full' && !frame().defaultView.matchMedia('(prefers-reduced-motion: reduce)').matches && animationName() !== 'desk-clock-tick') throw new Error('Clock did not start');
    frame().body.dataset.maiMotion = 'reduced';
    if (animationName() !== 'none') throw new Error('Clock ignored reduced motion');
    frame().body.dataset.maiMotion = motion;
    await api.cancelTimer();
    await wait(()=>!desk.classList.contains('focus-running'));
    if (animationName() !== 'none') throw new Error('Clock did not stop');
    maiPages.close();
    await beginNewChat();
    for (const kind of ['paste','drop']) {
      const transfer = new DataTransfer();
      transfer.items.add(new File([Uint8Array.from(atob('${data}'), c => c.charCodeAt(0))], 'card.png', {type:'image/png'}));
      if (kind === 'paste') messageInput.dispatchEvent(new ClipboardEvent('paste', { clipboardData: transfer }));
      else document.getElementById('composer').dispatchEvent(new DragEvent('drop', { dataTransfer: transfer }));
      await wait(()=>pendingAttachment?.kind === 'image');
      await removeChatAttachment();
    }
    const pick = async () => { attachFileButton.click(); await wait(()=>!!pendingAttachment); };
    await pick();
    if (!attachmentChip.querySelector('img')) throw new Error('Missing image preview');
    await removeChatAttachment();
    await pick();
    const expired = pendingAttachment.id;
    const oldSession = activeChatSessionId();
    const other = (await api.getChatState()).sessions.find(item => item.id !== oldSession);
    applyChatState(await api.selectChatSession(other.id));
    if (pendingAttachment) throw new Error('Attachment followed a session switch');
    await api.selectChatSession(oldSession);
    applyChatState(await api.getChatState());
    try {
      await api.sendChat({sessionId:oldSession,attachmentId:expired,messages:[{role:'user',content:'test'}]});
      throw new Error('Expired token accepted');
    } catch (error) { if (!String(error.message).includes('失效')) throw error; }
    await pick();
    messageInput.value='只回答图片中的四位数字。';
    sendButton.click();
    await wait(()=>chatTurnCoordinator.getState().busy);
    if (!document.querySelector('.message--pending .bubble')?.textContent.includes('麻衣正在看图')) throw new Error('Missing image-specific waiting state');
    await wait(()=>!chatTurnCoordinator.getState().busy);
    await pick();
    const regionDialog = document.getElementById('image-region');
    const editRegion = async () => {
      attachmentChip.querySelector('button').click();
      await wait(()=>regionDialog.open && !regionDialog.querySelector('[data-apply]').disabled);
    };
    await editRegion();
    regionDialog.querySelector('canvas').dispatchEvent(new PointerEvent('pointermove',{clientX:100,clientY:100}));
    if (regionDialog.querySelector('.region-lens').hidden) throw new Error('No magnifier');
    for (const [i, value] of [128, 40, 300, 135].entries()) {
      const input = regionDialog.querySelectorAll('input')[i];
      input.value = value;
      input.dispatchEvent(new Event('input'));
    }
    regionDialog.querySelector('[data-save-region]').click();
    await wait(()=>regionDialog.querySelector('[data-save-status]').textContent.includes('已保存'));
    regionDialog.querySelector('[data-apply]').click();
    await wait(()=>pendingAttachment.region?.width === 300);
    await editRegion();
    regionDialog.querySelector('[data-cancel]').click();
    await wait(()=>!regionDialog.open);
    const originalId = pendingAttachment.id;
    attachmentChip.querySelector('[aria-pressed]').click();
    if (pendingAttachment.region.x !== 128) throw new Error('Cancel lost image selection');
    messageInput.value='只回答图片中的四位数字。';
    sendButton.click();
    await wait(()=>!chatTurnCoordinator.getState().busy);
    if (!pendingAttachment || pendingAttachment.id === originalId || pendingAttachment.reuse) throw new Error('Image not renewed once');
    await removeChatAttachment();
    const state=await api.getChatState();
    return {reply:state.messages.at(-1)?.content, count:state.messages.length, role:state.messages.at(-1)?.role, notice:notice.textContent};
  })()`);
  const [result] = await Promise.all([verify, cancelStartedInference()]);
  assert.ok(!fs.readdirSync(directory).some(name => name.startsWith('mai-visual-turn-')));
  assert.equal(result.role, 'assistant', result.notice);
  assert.deepEqual(require('electron').nativeImage.createFromPath(exported).getSize(), {width:900,height:405});
  assert.equal(result.count, 2);
  assert.equal(result.reply.trim(), '6385');
  assert.doesNotMatch(result.reply, /<think>|<\|im_/);
  assert.equal(networkAttempts, 0);
  return { ok: true, networkAttempts, visualAnswer: result.reply, cancelledTurnExcluded: true };
}

module.exports = { verifyVision };
