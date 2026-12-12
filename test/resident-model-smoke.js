'use strict';

const assert = require('node:assert/strict');
const path = require('node:path');
const { EmbeddedModelProvider } = require('../src/model/embedded-model-provider');

async function measure() {
  const provider = new EmbeddedModelProvider(path.resolve(__dirname, '../.mai-embedded'), s => s.length);
  const run = async value => {
    const start = performance.now();
    let first, text;
    const result = await provider.complete({
      messages: [
        { role: 'system', content: '你是麻衣。' + '今天是一次离线测试。'.repeat(100) + '仅输出 JSON 对象，reply 字段是用户指定的字符串，不添加任何说明。' },
        { role: 'user', content: 'reply 只填写字符串「' + value + '」' }
      ],
      stream: true, maxTokens: 120,
      onDelta: (_, full) => { first ??= performance.now(); text = full; }
    });
    assert.equal(JSON.parse(result.rawContent).reply, value);
    assert.equal(text, value);
    console.log(JSON.stringify({ pid: provider.worker.child?.pid, firstTextMs: Math.round(first - start), totalMs: Math.round(performance.now() - start) }));
  };
  try {
    await run('秋天');
    const child = provider.worker.child;
    assert.ok(child);
    await run('大海');
    assert.equal(provider.worker.child, child);
    await run('笔记');
    const controller = new AbortController();
    const pending = provider.complete({ messages: [{ role: 'user', content: '写一首诗' }], signal: controller.signal });
    controller.abort();
    await assert.rejects(pending, { name: 'AbortError' });
    assert.equal(provider.worker.child, null);
    await run('清晨');
    assert.notEqual(provider.worker.child, child);
    provider.worker.scheduleRelease(Date.now());
    assert.equal(provider.worker.child, null);
  } finally { provider.stop(); }
}
measure().catch(error => { console.error(error); process.exitCode = 1; });
