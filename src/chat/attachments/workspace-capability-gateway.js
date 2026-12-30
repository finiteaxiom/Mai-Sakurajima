'use strict';

const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const { attachmentExcerpt } = require('../../memory/context-engine');

function isNetworkOrDevicePath(target) {
  const raw = String(target || '').trim().replace(/\//g, '\\');
  return /^\\\\/.test(raw) || /^\\[?.]\\/.test(raw);
}

const MAX_BYTES = 128 * 1024;
const MAX_CHARS = 12 * 1024;
const EXPIRED = '附件已失效，请重新选择文件。';

class AttachmentError extends Error {}

function requireSafePath(selected) {
  if (!path.isAbsolute(selected) || isNetworkOrDevicePath(selected)) throw new AttachmentError('请选择本地文件。');
  const parts = selected.slice(path.parse(selected).root.length).split(/[\\/]/);
  if (parts.some(part => /[:\x00-\x1f]|[. ]$/.test(part) || /^(?:con|prn|aux|nul|com\d|lpt\d)(?:\.|$)/i.test(part))) {
    throw new AttachmentError('请选择普通本地文件。');
  }
  const name = path.basename(selected);
  if (!/\.(txt|md|png|jpe?g)$/i.test(name)) throw new AttachmentError('请选择 TXT、Markdown、PNG 或 JPEG 文件。');
  if (parts.some(part => /^\.env(?:[._-]|$)|^\.(?:ssh|aws|gnupg)$|(?:^|[._ -])(?:secrets?|credentials?|tokens?|passwords?|passwd|api[._ -]?key|private[._ -]?key|keys?|id_rsa|id_ed25519)(?:[._ -]|$)|(?:密钥|密码|凭据|令牌)/i.test(part))) {
    throw new AttachmentError('为保护隐私，无法添加密钥、凭据或令牌文件。');
  }
  return name;
}

function sameFile(a, b) {
  return a.dev === b.dev && a.ino === b.ino && a.size === b.size && a.mtimeNs === b.mtimeNs && a.ctimeNs === b.ctimeNs;
}

async function readAttachment(selected, prepareImage) {
  const name = requireSafePath(selected);
  const canonical = await fs.promises.realpath(selected);
  const before = await fs.promises.lstat(selected, { bigint: true });
  if (path.relative(canonical, selected) || !before.isFile() || before.nlink !== 1n) throw new AttachmentError('附件必须是普通本地文件，不能使用链接。');
  const image = /\.(png|jpe?g)$/i.test(name);
  if (image && before.size > 8 * 1024 * 1024) throw new AttachmentError('请选择不超过 8 MiB 的图片。');
  if (!image && before.size > MAX_BYTES) throw new AttachmentError('请选择不超过 128 KiB 的文本文件。');
  const handle = await fs.promises.open(selected, fs.constants.O_RDONLY | (fs.constants.O_NOFOLLOW || 0) | (fs.constants.O_NONBLOCK || 0));
  try {
    if (!sameFile(before, await handle.stat({ bigint: true }))) throw new AttachmentError(EXPIRED);
    const buffer = Buffer.alloc(Number(before.size) + 1);
    let length = 0;
    while (length < buffer.length) {
      const { bytesRead } = await handle.read(buffer, length, buffer.length - length, length);
      if (!bytesRead) break;
      length += bytesRead;
    }
    if (length !== Number(before.size) || !sameFile(before, await handle.stat({ bigint: true }))
      || !sameFile(before, await fs.promises.lstat(selected, { bigint: true })) || path.relative(canonical, await fs.promises.realpath(selected))) {
      throw new AttachmentError(EXPIRED);
    }
    if (image) {
      try { return { kind: 'image', relativePath: name, ...prepareImage(buffer.subarray(0, length), name) }; }
      catch (error) { throw new AttachmentError(error.message); }
    }
    let text;
    try { text = new TextDecoder('utf-8', { fatal: true }).decode(buffer.subarray(0, length)); }
    catch { throw new AttachmentError('请选择 UTF-8 编码的纯文本文件。'); }
    if (/[\x00-\x08\x0b\x0e-\x1f\x7f]/.test(text)) throw new AttachmentError('附件包含非文本内容。');
    if (/-----BEGIN (?:[A-Z0-9 ]+ )?PRIVATE KEY-----/.test(text)) {
      throw new AttachmentError('附件中含有私钥，无法添加。');
    }
    const content = attachmentExcerpt(text.slice(0, MAX_CHARS));
    return { kind: 'workspace_file', relativePath: name, content, contentTruncated: content !== text, contentChars: text.length };
  } finally {
    await handle.close();
  }
}

class ChatAttachmentGateway {
  constructor({ selectFile, assertActiveSession, prepareImage, pickDestination }) {
    this.pickDestination = pickDestination;
    this.prepareImage = prepareImage;
    this.selectFile = selectFile;
    this.assertActiveSession = assertActiveSession;
    this.generation = 0;
    this.pending = null;
  }

  clear() {
    this.generation += 1;
    this.pending = null;
    clearTimeout(this.expiryTimer);
  }

  async select(sessionId) {
    this.assertActiveSession(sessionId);
    const generation = ++this.generation;
    this.selecting = generation;
    try {
      const selected = await this.selectFile();
      this.assertActiveSession(sessionId);
      if (generation !== this.generation) throw new AttachmentError(EXPIRED);
      if (!selected) return null;
      const payload = await readAttachment(selected, this.prepareImage);
      this.assertActiveSession(sessionId);
      if (generation !== this.generation) throw new AttachmentError(EXPIRED);
      return this.issue(sessionId, payload);
    } finally {
      if (this.selecting === generation) this.selecting = null;
    }
  }

  // 主动消息可以稍后再续段，不在选择文件或待发送期间改变附件所绑定的 ID。
  hasSelection() {
    return Boolean(this.pending || this.selecting === this.generation);
  }

  importImage(sessionId, name, bytes) {
    this.assertActiveSession(sessionId);
    if (typeof name !== 'string' || !/^[^\\/:]{1,200}\.(png|jpe?g)$/i.test(name)) throw new AttachmentError('请选择 PNG 或 JPEG 图片。');
    requireSafePath(path.join(process.cwd(), name));
    if (!(bytes instanceof Uint8Array) || !bytes.length || bytes.length > 8 * 1024 * 1024) throw new AttachmentError('请选择不超过 8 MiB 的图片。');
    let image;
    try { image = this.prepareImage(Buffer.from(bytes), name); }
    catch (error) { throw new AttachmentError(error.message); }
    return this.issue(sessionId, { kind: 'image', relativePath: name, ...image });
  }

  issue(sessionId, payload) {
    this.clear();
    const id = crypto.randomUUID();
    this.pending = { sessionId, id, payload };
    this.expiryTimer = setTimeout(() => this.clear(), 30 * 60 * 1000);
    this.expiryTimer.unref();
    if (payload.kind === 'image') {
      const { width, height, preview, thumbnail } = payload;
      return { id, name: payload.relativePath, kind: 'image', width, height, preview, thumbnail };
    }
    return { id, name: payload.relativePath, contentTruncated: payload.contentTruncated };
  }

  async saveRegion(sessionId, id, region) {
    this.assertActiveSession(sessionId);
    const item = this.pending;
    if (!item || item.sessionId !== sessionId || item.id !== id || item.payload.kind !== 'image') throw new AttachmentError(EXPIRED);
    const bytes = item.payload.pixels(region);
    const target = await this.pickDestination();
    if (!target) return false;
    this.assertActiveSession(sessionId);
    if (this.pending !== item) throw new AttachmentError(EXPIRED);
    if (!/\.png$/i.test(target)) throw new AttachmentError('请保存为 PNG 图片。');
    requireSafePath(target);
    try { await fs.promises.writeFile(target, bytes, { flag: 'wx' }); }
    catch (error) {
      throw new AttachmentError(error.code === 'EEXIST' ? '文件已存在，请另选新文件名。' : '无法保存图片，请重试。');
    }
    return true;
  }

  remove(sessionId, id) {
    this.assertActiveSession(sessionId);
    if (this.pending?.sessionId === sessionId && this.pending.id === id) this.clear();
  }

  consume(sessionId, id, region, retain) {
    this.assertActiveSession(sessionId);
    const attachment = this.pending;
    if (!attachment || attachment.sessionId !== sessionId || attachment.id !== id) throw new AttachmentError(EXPIRED);
    this.clear();
    if (attachment.payload.kind === 'image') {
      const { relativePath, kind, pixels } = attachment.payload;
      const bytes = pixels(region);
      const generation = this.generation;
      retain?.((committedSessionId = sessionId) => {
        if (this.generation !== generation) return null;
        this.assertActiveSession(committedSessionId);
        return this.issue(committedSessionId, attachment.payload).id;
      });
      return { operation: 'read', payload: { relativePath, kind, bytes } };
    }
    return { operation: 'read', payload: attachment.payload };
  }
}

module.exports = { readAttachment, ChatAttachmentGateway, AttachmentError, MAX_CHARS, MAX_BYTES };
