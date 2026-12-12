'use strict';

const path = require('node:path');
const os = require('node:os');
const { spawn } = require('node:child_process');
const { StringDecoder } = require('node:string_decoder');

function error(code, message) { return Object.assign(new Error(message), { code }); }

// 一次仅允许一个请求。父进程退出时子进程读到 EOF，取消则直接结束子进程。
class ResidentWorker {
  constructor(root) {
    this.root = root;
    this.executable = path.join(root, 'mai-worker.exe');
  }

  release(reason) {
    clearTimeout(this.timer);
    const child = this.child;
    this.child = null;
    child?.kill();
    this.pending?.reject(reason || error('request_cancelled', '内置模型请求已取消。'));
    this.pending = null;
  }

  scheduleRelease(deadline) {
    const left = deadline - Date.now();
    if (left <= 0 || os.freemem() < 2 * 1024 ** 3) return this.release();
    this.timer = setTimeout(() => this.scheduleRelease(deadline), Math.min(left, 10000));
    this.timer.unref();
  }

  launch(env) {
    const child = spawn(this.executable, [], { cwd: this.root, windowsHide: true, env, stdio: ['pipe', 'pipe', 'ignore'] });
    this.child = child;
    const crash = () => {
      if (this.child === child) this.release(error('embedded_worker_exit', '本机推理中断，请重试。'));
    };
    child.once('error', crash);
    child.once('close', crash);
    child.stdin.on('error', crash);
    child.stdout.on('error', crash);
    let buffer = Buffer.alloc(0);
    child.stdout.on('data', chunk => {
      if (this.child !== child) return;
      buffer = Buffer.concat([buffer, chunk]);
      while (buffer.length >= 4) {
        const length = buffer.readUInt32LE();
        const turn = this.pending;
        if (!turn) return crash();
        if (length === 0xffffffff) return this.release(error('embedded_truncated', '内置模型未生成完整回复，请缩短问题后重试。'));
        if (length === 0xfffffffe) return this.release(error('local_context_too_large', '请缩短消息后重试。'));
        if (length > 4096) return crash();
        if (buffer.length < length + 4) break;
        const piece = buffer.subarray(4, length + 4);
        buffer = buffer.subarray(length + 4);
        if (!length) {
          this.pending = null;
          turn.resolve((turn.text + turn.decoder.end()).trim());
          this.scheduleRelease(Date.now() + 120000);
          return;
        }
        turn.text += turn.decoder.write(piece);
        if (turn.text.length > 256 * 1024) return crash();
        try { turn.update(turn.text); }
        catch (cause) { return this.release(cause); }
      }
    });
  }

  run(env, prompt, limit, structured, update) {
    clearTimeout(this.timer);
    if (!this.child) this.launch(env);
    const body = Buffer.from(prompt);
    const header = Buffer.alloc(12);
    header.writeUInt32LE(body.length);
    header.writeUInt32LE(limit, 4);
    header.writeUInt32LE(Number(structured), 8);
    return new Promise((resolve, reject) => {
      this.pending = { resolve, reject, text: '', decoder: new StringDecoder(), update };
      this.child.stdin.write(Buffer.concat([header, body]));
    });
  }
}

module.exports = { ResidentWorker };
