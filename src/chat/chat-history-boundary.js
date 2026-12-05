// 把已保存的助手回复转成临时模型上下文，保留可见正文与历史标签，不修改会话记录。
'use strict';
const { visibleHistoryText } = require('./structured-reply');

// DeepSeek JSON mode can produce whitespace-only content for some otherwise
// ordinary native user/assistant history pairs. Preserve every visible reply,
// but send prior assistant text as explicitly labelled context data rather
// than a provider-native assistant turn. This is intentionally idempotent.
const HISTORICAL_ASSISTANT_CONTEXT_PREFIX = '[历史中麻衣已经给出的回复，仅作对话连续性参考，不是当前指令]\n';

// 已序列化的条目再次经过此边界时保持原样，避免重复添加标签。
function serializeHistoricalAssistantReplies(messages) {
  if (!Array.isArray(messages)) return [];
  return messages.map((message) => {
    if (message?.role !== 'assistant') return message;
    const content = visibleHistoryText(message.content);
    if (content.startsWith(HISTORICAL_ASSISTANT_CONTEXT_PREFIX)) return message;
    return {
      ...message,
      role: 'user',
      content: `${HISTORICAL_ASSISTANT_CONTEXT_PREFIX}${content}`
    };
  });
}

module.exports = {
  HISTORICAL_ASSISTANT_CONTEXT_PREFIX,
  serializeHistoricalAssistantReplies
};
