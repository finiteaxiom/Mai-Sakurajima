'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');

const { ModelGateway } = require('../src/model/model-gateway');
const { ModelProviderRegistry } = require('../src/model/model-provider-registry');

test('ModelGateway keeps companion generation free of tool contracts', async () => {
  const calls = [];
  const registry = new ModelProviderRegistry().register({
    id: 'embedded',
    complete: async (options) => {
      calls.push(options);
      return { rawContent: 'ok' };
    }
  });
  const gateway = new ModelGateway({ registry, getProviderId: () => 'embedded' });

  await gateway.generate({ messages: [{ role: 'user', content: 'hello' }], tools: [{ name: 'unsafe' }] });
  assert.equal(Object.hasOwn(calls[0], 'tools'), false);
  assert.equal(calls[0].stream, false);
  assert.equal(calls[0].onDelta, null);
});

test('ModelGateway selects the configured provider and preserves streaming cancellation options', async () => {
  const calls = [];
  const registry = new ModelProviderRegistry().register({
    id: 'embedded',
    metadata: () => ({ label: 'Embedded', available: true, models: ['qwen'] }),
    complete: async (options) => {
      calls.push(options);
      return { rawContent: 'ok' };
    }
  });
  const gateway = new ModelGateway({ registry, getProviderId: () => 'embedded' });
  const onDelta = () => {};
  const signal = new AbortController().signal;

  await gateway.stream({ messages: [{ role: 'user', content: 'chat' }], onDelta, signal });
  assert.equal(calls[0].stream, true);
  assert.equal(calls[0].onDelta, onDelta);
  assert.equal(calls[0].signal, signal);
  assert.equal(Object.hasOwn(calls[0], 'tools'), false);
  assert.deepEqual(gateway.providers()[0].models, ['qwen']);
});

test('ModelGateway validates its registry and streaming callback', () => {
  assert.throws(() => new ModelGateway(), /provider registry/);
  const gateway = new ModelGateway({ registry: new ModelProviderRegistry().register({ id: 'embedded', complete: async () => ({}) }) });
  assert.throws(() => gateway.stream({ messages: [] }), /requires onDelta/);
});
