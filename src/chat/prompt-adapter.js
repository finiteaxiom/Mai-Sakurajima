const { trimMessagesToTokenBudget } = require('../memory/context-engine');
const { serializeHistoricalAssistantReplies } = require('./chat-history-boundary');

function createPromptAdapter({
  chatPromptContext, chatRealityContext, MAX_CONTEXT_MESSAGES
}) {
  const CURRENT_CONVERSATION_TOKEN_BUDGET = 650_000;

  function currentTimeDetails(now = new Date()) {
    return chatPromptContext.currentTimeDetails(now);
  }

  async function fetchWeather(force = false) {
    return chatRealityContext.fetchWeather(force);
  }

  async function realityContext(requestOptions) {
    const prepared = await chatRealityContext.prepare(requestOptions || {});
    return requestOptions && typeof requestOptions === 'object' ? prepared : prepared.text;
  }

  function directLocalTimeReply(messages) {
    const lastUserMessage = messages.slice().reverse().find((message) => message.role === 'user');
    const content = String(lastUserMessage?.content || '').trim();
    if (!content || content.length > 56) {
      return null;
    }
    const asksCurrentTime = (
      /(?:现在|当前|今天|此刻|此时).{0,10}(?:几点|时间|日期|几月几日|几号|星期几|周几|哪一年|什么年份|几年)/.test(content)
      || /^(?:麻衣[，,\s]*)?(?:请问[，,\s]*)?(?:今天)?(?:几号|星期几|周几|现在几点)[？?。.！!\s]*$/.test(content)
      || /现在是(?:哪一年|几几年|什么年份)/.test(content)
    );
    if (!asksCurrentTime) {
      return null;
    }

    const current = currentTimeDetails();
    return {
      content: `现在是 ${current.formatted}（${current.timeZone}）。`,
      action: 'wave',
      emotion: 'happy',
      memories: [],
      commitments: [],
      mind: {
        mood: 'calm',
        energyDelta: 0,
        intimacyDelta: 0.05,
        trustDelta: 0.05,
        topic: '现实时间',
        pendingQuestion: ''
      },
      localTimeAnswer: true
    };
  }

  function renderSystemPrompt(
    structured,
    messages = [],
    externalReality = '',
    responseInstruction = '',
    sessionId = '',
    workspaceContext = '',
    promptBudget = 0, background = false
  ) {
    return chatPromptContext.renderSystemPrompt(
      structured,
      messages,
      externalReality,
      responseInstruction,
      sessionId,
      workspaceContext,
      promptBudget, background
    );
  }

  function buildSystemPrompt(
    structured,
    messages = [],
    externalReality = '',
    responseInstruction = '',
    sessionId = '',
    recordSections = null,
    workspaceContext = ''
  ) {
    const rendered = renderSystemPrompt(
      structured, messages, externalReality, responseInstruction, sessionId, workspaceContext
    );
    if (typeof recordSections === 'function') recordSections(rendered.sections);
    return rendered.text;
  }

  function sanitizeMessages(messages) {
    if (!Array.isArray(messages)) {
      throw new Error('对话格式无效。');
    }

    const trimmed = trimMessagesToTokenBudget(messages, {
      tokenBudget: CURRENT_CONVERSATION_TOKEN_BUDGET,
      messageLimit: MAX_CONTEXT_MESSAGES,
      maxMessageTokens: 16000
    });
    return serializeHistoricalAssistantReplies(trimmed);
  }

  return {
    fetchWeather, realityContext, directLocalTimeReply, renderSystemPrompt, buildSystemPrompt,
    sanitizeMessages, CURRENT_CONVERSATION_TOKEN_BUDGET
  };
}

module.exports = { createPromptAdapter };
