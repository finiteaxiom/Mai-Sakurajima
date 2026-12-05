// 普通 Chat 的统一模型入口：从注册表选择 Provider，并用同一 complete 契约发送普通或流式请求。
'use strict';

const { runtimeDiagnostics } = require('../diagnostics/runtime-diagnostics');

class ModelGateway {
  constructor(options = {}) {
    if (!options.registry || typeof options.registry.require !== 'function') {
      throw new TypeError('ModelGateway requires a provider registry.');
    }
    this.registry = options.registry;
    this.getProviderId = typeof options.getProviderId === 'function'
      ? options.getProviderId
      : () => 'embedded';
  }

  provider(options = {}) {
    return this.registry.require(options.provider || this.getProviderId());
  }

  requestConfiguration() {
    const provider = this.provider();
    return Object.freeze({ ...provider.requestConfiguration?.(), provider: provider.id });
  }

  configured() {
    return this.provider().isConfigured?.() === true;
  }

  // allowEmpty 将空回复交回请求层判断是否回退；Provider 只负责协议和网络错误。
  generate(options = {}) {
    const { tools: _tools, tool_choice: _toolChoice, toolChoice: _toolChoiceAlias, ...request } = options;
    return runtimeDiagnostics.span('model', 'generate', () => this.provider(options).complete({
      ...request,
      stream: false,
      onDelta: null,
      allowEmpty: true
    }));
  }

  stream(options = {}) {
    if (typeof options.onDelta !== 'function') {
      throw new TypeError('ModelGateway.stream requires onDelta().');
    }
    const { tools: _tools, tool_choice: _toolChoice, toolChoice: _toolChoiceAlias, ...request } = options;
    return runtimeDiagnostics.span('model', 'stream', () => this.provider(options).complete({
      ...request,
      stream: true,
      allowEmpty: true
    }));
  }

  providers() {
    return this.registry.list();
  }
}

module.exports = { ModelGateway };
