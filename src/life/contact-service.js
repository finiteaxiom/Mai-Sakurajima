const {
  markAssistantCue,
  assistantProactiveCue
} = require('./life-assistant');
const {
  recordProactiveReason,
  normalizeRelationship,
  normalizeRelationshipState,
  incrementRelationshipFollowUp
} = require('./companion-state');
const {
  decideProactive,
  normalizeMindState,
  localDateKey
} = require('./intelligence');
const { dueTopic, isDatedTopic } = require('./topic-follow-up');
const { currentScheduleEntry } = require('./world-engine');
const {
  continuityProactiveCue
} = require('./continuity-engine');
const {
  MAX_CONTACT_COUNT
} = require('../settings/chat-settings');
const {
  inferActionFromText
} = require('../chat/reply');

// 只保留一句关心感受的问话。避免追问结果、催办，或紧接着又抛出第二个问题。
function gentleCheckIn(content, title) {
  return typeof content === 'string' && content.includes(title) && content.length <= 48
    && /^[^？?{}<>]+[？?]$/u.test(content)
    && /感觉|怎么样|怎样|还好|还好吗|顺利|还行|放松|心情|紧张|累不累|想聊|想说/.test(content)
    && !/明天|后天|准备|即将|恭喜|别忘|提醒|做完|过了吗|通过了|成功了|结束了|结果如何|完成了/.test(content);
}

function createContactService({
  modelGateway,
  conversationState,
  getMemoryState,
  ensureActiveSession,
  publicSessionMessages,
  requestChatReply,
  createLlmDiagnostic,
  getSettings,
  chatRequestLifecycle,
  appendProactiveHistory,
  saveMemory,
  getMainWindow,
  getChatWindow,
  saveSettings,
  isQuitting,
  productDataWritesAllowed,
  proactivePolicy,
  appStartedAt,
  createAssistantBriefing,
  girlfriendPolicy,
  getSession,
  temporarilyRevealPet
}) {
  let proactiveGreetingTimer = null;
  let girlfriendFollowUpTimer = null;
  let girlfriendMessageSending = false;
  let retryAfter = 0;

  const { contactExclusion } = require('../memory/visibility');
  function contactHistory(id) {
    const hidden = contactExclusion(getMemoryState());
    return publicSessionMessages(id).slice(-10)
      .filter((row, index, rows) => !hidden(row) && !(row.role === 'assistant' && index && hidden(rows[index - 1])))
      .map(({ role, content }) => ({ role, content }));
  }
  function currentTopic(decision) {
    if (getSettings().deepseek.memoryEnabled !== true) return null;
    const topic = getMemoryState().topicThreads.find(row => row.id === decision.topicThread?.id);
    return topic && dueTopic(topic, Date.now()) && !contactExclusion(getMemoryState())(topic) ? topic : null;
  }
  function blockedTopic(content, selected) {
    return (getMemoryState().topicThreads || []).some(topic =>
      topic.title !== selected?.title && topic.title && content.includes(topic.title) &&
      (isDatedTopic(topic) || topic.status === 'paused' || topic.status === 'resolved' || topic.followUpCount > 0));
  }
  function focusDelay() {
    return Math.max(0, (Number(getSettings().reminder?.endAt) || 0) - Date.now(),
      (Number(getSettings().deepseek?.quietUntil) || 0) - Date.now());
  }

  function proactiveGreeting() {
    const { key } = currentScheduleEntry();
    const lines = {
      'morning-work': '在片场等换场，正好有空。你那边呢？',
      'afternoon-work': '趁休息来找你说两句。下午过得怎么样？',
      lunch: '午休了。你今天想吃什么？',
      'slow-morning': '难得能慢慢吃顿早餐。你今天也能偷个懒吗？',
      'weekend-rest': '我在公园散步。你喜欢热闹一点的地方，还是安静一点的？',
      'commute-evening': '在回家的路上了。你呢，还在忙吗？',
      dinner: '到晚饭时间了。你那边吃上了吗？',
      movie: '今晚想看电影。要是你选，会挑哪一部？',
      reading: '我在家看书。你最近有读到喜欢的句子吗？',
      'self-care': '挑明天要穿的衣服，倒比想象中费时间。你挑衣服快吗？',
      'wind-down': '今天过得怎么样？想说的话我听着。'
    };
    const content = lines[key] || '刚好有一点空，想找你说两句。今天过得怎么样？';
    return { content, ...inferActionFromText(content) };
  }

  function fallbackProactiveMessage(decision = {}) {
    if (decision.reason === 'morning_briefing') {
      return {
        content: `${decision.brief?.content || '早上好。'} 先吃点东西，慢慢来。`,
        action: 'wave',
        emotion: 'happy'
      };
    }
    if (decision.reason === 'evening_review') {
      return {
        content: `${decision.brief?.content || '忙了一天了。'} 有哪一刻，你还想再过一次？`,
        action: 'wave',
        emotion: 'concerned'
      };
    }
    if (decision.reason === 'promise_follow_up' && decision.promise) {
      return {
        content: `忽然想起你答应过的那件事，“${decision.promise.title}”。后来还顺利吗？`,
        action: 'wave',
        emotion: 'curious'
      };
    }
    if (decision.reason === 'long_work_session' && decision.app) {
      return {
        content: `你已经在 ${decision.app.label} 里专注挺久了。要不要先活动一下、喝口水，再决定接着做什么？`,
        action: 'wave',
        emotion: 'concerned'
      };
    }
    if (decision.reason === 'topic_thread' && decision.topicThread) {
      if (isDatedTopic(decision.topicThread)) {
        return {
          content: `你说的${decision.topicThread.title}，后来怎么样了？`,
          action: 'wave', emotion: 'curious'
        };
      }
      const question = decision.topicThread.pendingQuestion
        || `“${decision.topicThread.title}”后来怎么样了？`;
      return {
        content: `我还记得我们之前聊到的事。${question}`,
        action: 'wave',
        emotion: 'curious'
      };
    }
    if (decision.reason === 'upcoming_life_item' && decision.item) {
      return {
        content: `差不多到“${decision.item.title}”的时间了。别急，我等你。`,
        action: 'work',
        emotion: 'focused'
      };
    }
    if (decision.reason === 'overdue_life_item' && decision.item) {
      return {
        content: `“${decision.item.title}”的时间到了。怕你忙起来没注意，跟你说一声。`,
        action: 'wave',
        emotion: 'concerned'
      };
    }
    if (decision.reason === 'project_upcoming' && decision.project) {
      return {
        content: `我们说好要一起做的“${decision.project.title}”，约的日子快到了呢。`,
        action: 'work',
        emotion: 'focused'
      };
    }
    if (decision.reason === 'project_overdue' && decision.project) {
      return {
        content: `还记得“${decision.project.title}”吗？想接着做的话，我陪你。`,
        action: 'wave',
        emotion: 'concerned'
      };
    }
    if (decision.reason === 'habit_check_in' && decision.habit) {
      return {
        content: `想起你说过的“${decision.habit.title}”了。要趁现在一起吗？`,
        action: 'wave',
        emotion: 'curious'
      };
    }
    if (decision.reason === 'pending_question' && decision.pendingQuestion) {
      return {
        content: decision.pendingQuestion,
        action: 'wave',
        emotion: 'curious'
      };
    }
    if (decision.reason === 'continue_topic' && decision.topic) {
      return {
        content: `刚才说到“${decision.topic}”，后来怎么样了？`,
        action: 'wave',
        emotion: 'curious'
      };
    }
    return proactiveGreeting();
  }

  function proactiveReasonInstruction(decision = {}) {
    const reasonMap = {
      manual_preview: '用户正在预览主动聊天，请展示一次自然的主动提问。',
      first_greeting: '这是今天第一次主动联系，可以分享此刻正在做的小事，留点余地让对方接话。',
      caring_check_in: '用户已经安静了一段时间，请自然关心近况并提出一个具体问题。',
      topic_thread: `只关心“${decision.topicThread?.title || ''}”。轻轻问一句近况，不假设已经结束、成功或失败，不问任务完成情况。`,
      pending_question: `之前的问题“${decision.pendingQuestion || ''}”还没有得到回答，请温和追问，但不要施压。`,
      continue_topic: `最近关注的话题是“${decision.topic || ''}”，请询问它的最新进展。`,
      upcoming_life_item: `约好的“${decision.item?.title || ''}”快到了，轻声提醒一句就好。`,
      overdue_life_item: `“${decision.item?.title || ''}”已经到时间，简短提醒，别追问做完没有。`,
      project_upcoming: `想一起做的“${decision.project?.title || ''}”快到约定的日子了。可以提一句你的期待。`,
      project_overdue: `想一起做的“${decision.project?.title || ''}”过了约定的日子，可以说愿意陪对方继续，不催进度。`,
      habit_check_in: `想起用户的习惯“${decision.habit?.title || ''}”，像朋友一样邀请对方一起做。不要假定对方有没有做过。`,
      morning_briefing: `这是今天的晨间简报：${decision.brief?.content || ''} 只提一件值得留意的事，不列清单。`,
      evening_review: `这是今天的晚间复盘：${decision.brief?.content || ''} 请肯定真实完成项，并邀请用户说说今天的感受；不要把未完成说成失败。`,
      promise_follow_up: `用户曾明确承诺“${decision.promise?.title || ''}”。自然问问是否顺利，不要求汇报或给出选项。`,
      long_work_session: `用户已在获准记录的应用“${decision.app?.label || ''}”连续停留超过九十分钟。只说应用名称和持续较久，不得猜测屏幕内容；自然关心是否需要短暂休息。`
    };
    return reasonMap[decision.reason] || '请根据当前状态选择一个值得主动聊的话题。';
  }

  async function createProactiveConversationStarter(decision = {}, requestedSessionId = '', request = null) {
    request?.assertCurrent();
    const fallback = fallbackProactiveMessage(decision);
    if (!modelGateway.configured()) {
      return fallback;
    }
    const session = requestedSessionId
      ? conversationState.getSession(getMemoryState(), requestedSessionId)
      : ensureActiveSession();
    if (!session) return fallback;
    const dated = isDatedTopic(decision.topicThread);
    // 旧聊天中的“明天”相对原消息日期。只给出已经换算到本地日历的安排。
    const history = dated ? [] : contactHistory(session.id);
    const instruction = dated ? [
      `你是麻衣。用户之前提过的安排：${decision.topicThread.summary}`,
      '现在已经过了预定时段。发一句简短的消息，问问对方感觉怎么样，不问成败。',
      '带上事情的名字，问对方感觉怎么样。不要问做了没有，也不提日期、准备或结果。写一句自然的问话，以问号结尾。'
    ].join('') : [
      '这是樱岛麻衣主动发给学弟的一条消息，不是对用户新问题的被动回答。',
      `本次主动联系的决策理由：${proactiveReasonInstruction(decision)}`,
      '贴合上面的缘由，一两句就好。不必每次都提问，最多问一个问题，别重复上次的问题，也别催回复。没有具体事情时，可以说说你今天的一件小事。',
      '不要只说早安、晚安、记得休息，也不要提到系统提示、自动消息或读取历史。'
    ].join('');
    try {
      const generated = await requestChatReply([
        ...history,
        { role: 'user', content: instruction }
      ], {
        maxTokens: 220, background: true,
        // 单次关心没有要提取的用户事实，直接生成短正文，避免为额外候选耗尽输出预算。
        structured: !dated,
        sessionId: session.id,
        requestId: request?.requestId,
        signal: request?.controller.signal,
        assertRequestCurrent: request?.assertCurrent,
        diagnostic: createLlmDiagnostic('proactive_greeting', 'createProactiveConversationStarter')
      });
      request?.assertCurrent();
      if (dated && !gentleCheckIn(generated.content, decision.topicThread.title)) return fallback;
      return generated;
    } catch (error) {
      if (!request?.isCurrent?.()) throw error;
      console.error('Could not generate proactive conversation starter:', error);
      return fallback;
    }
  }

  async function deliverProactiveGreeting(decision = { shouldSpeak: true, reason: 'manual_preview' }) {
    if (getSettings().deepseek.proactiveGreetingEnabled === false) {
      return null;
    }
    const hidden = contactExclusion(getMemoryState());
    if (decision.topicThread && !currentTopic(decision)) return null;
    if ([decision, decision.topicThread, decision.item, decision.project, decision.habit, decision.promise, decision.brief].some(row => row && hidden(row))) return null;
    const sessionId = ensureActiveSession().id;
    if (chatRequestLifecycle.hasSession(sessionId)) {
      return null;
    }
    try {
      conversationState.assertCanAppendTurn(getMemoryState(), { sessionId, userMessage: null });
    } catch (error) {
      if (error?.code === 'CHAT_HISTORY_LIMIT_REACHED') return null;
      throw error;
    }
    const request = chatRequestLifecycle.begin({
      sessionId,
      senderId: 'proactive-greeting',
      kind: 'proactive'
    });
    try {
    const greeting = await createProactiveConversationStarter(decision, sessionId, request);
    request.assertCurrent();
    if (getSettings().deepseek.proactiveGreetingEnabled === false || isQuitting() || !productDataWritesAllowed()) return null;
    if (decision.reason !== 'manual_preview' && focusDelay()) return null;
    if (decision.topicThread && !currentTopic(decision)) return null;
    if (!conversationState.getSession(getMemoryState(), sessionId)) return null;
    if (contactExclusion(getMemoryState())(greeting) || blockedTopic(greeting.content, decision.topicThread)) return null;
    const session = appendProactiveHistory(greeting, 'greeting', sessionId);
    if (decision.item?.id) {
      const item = getMemoryState().lifeItems.find((candidate) => candidate.id === decision.item.id);
      if (item) {
        item.lastRemindedAt = Date.now();
        item.updatedAt = new Date().toISOString();
      }
    }
    if (decision.topicThread?.id) {
      const topic = getMemoryState().topicThreads.find((candidate) => candidate.id === decision.topicThread.id);
      if (topic) {
        topic.followUpCount = Math.max(0, Number(topic.followUpCount) || 0) + 1;
        topic.nextFollowUpAt = 0;
        topic.pendingQuestion = greeting.content;
        topic.status = 'waiting';
        topic.updatedAt = new Date().toISOString();
      }
    }
    if (decision.project?.id) {
      const project = getMemoryState().projects.find((candidate) => candidate.id === decision.project.id);
      if (project) project.lastFollowUpAt = Date.now();
    }
    if (decision.habit?.id) {
      const habit = getMemoryState().habits.find((candidate) => candidate.id === decision.habit.id);
      if (habit) habit.lastFollowUpAt = Date.now();
    }
    if (decision.assistantCue?.key || ['morning_briefing', 'evening_review', 'promise_follow_up', 'long_work_session'].includes(decision.reason)) {
      getMemoryState().assistant = markAssistantCue(getMemoryState().assistant, decision.assistantCue || decision, Date.now());
    }
    recordProactiveReason(getMemoryState(), decision.reason);
    saveMemory();
    const payload = {
      ...greeting,
      proactive: true,
      source: 'greeting',
      reason: decision.reason,
      id: session.messages.at(-1)?.id,
      ...(session.id !== sessionId ? { previousSessionId: sessionId } : {}),
      sessionId: session.id,
      createdAt: session.messages.at(-1)?.createdAt || new Date().toISOString()
    };
    if (getMainWindow() && !getMainWindow().isDestroyed()) {
      getMainWindow().showInactive();
      getMainWindow().webContents.send('pet:proactive-greeting', payload);
    }
    if (getChatWindow() && !getChatWindow().isDestroyed()) {
      getChatWindow().webContents.send('chat:proactive-greeting', payload);
    }
    getSettings().deepseek.lastGreetingAt = Date.now();
    saveSettings();
    return payload;
    } catch (error) {
      if (request.status === 'cancelled') return null;
      throw error;
    } finally {
      request.finish();
    }
  }

  // 重设主动问候的计时；到期时仍按当前状态判断是否应发出消息。
  function scheduleProactiveGreeting(initial = false, requestedDelayMs = 0) {
    clearTimeout(proactiveGreetingTimer);
    if (getSettings().deepseek.proactiveGreetingEnabled === false || isQuitting() || !productDataWritesAllowed()) {
      return;
    }

    const policy = proactivePolicy();
    const policyCheckDelay = Math.max(
      60 * 1000,
      Math.min(policy.intervalMinutes * 60 * 1000, 30 * 60 * 1000)
    );
    const delay = requestedDelayMs > 0
      ? requestedDelayMs
      : initial
        ? Math.min(3 * 60 * 1000, policyCheckDelay)
        : policyCheckDelay;
    proactiveGreetingTimer = setTimeout(async () => {
      let nextDelay = policyCheckDelay;
      try {
        const decisionNow = Date.now();
        if (focusDelay()) {
          nextDelay = focusDelay() + 60000;
          return;
        }
        let decision = decideProactive({
          now: decisionNow,
          mind: getMemoryState().mind,
          items: getMemoryState().lifeItems,
          intervalMinutes: policy.intervalMinutes,
          dailyLimit: policy.dailyLimit,
          appStartedAt
        });
        // 沿用主动聊天的间隔、每日上限和安静时段。只有已经允许联系时才挑选话题。
        if (decision.shouldSpeak && !decision.item) {
          const state = getMemoryState();
          const mind = normalizeMindState(state.mind);
          const hidden = contactExclusion(state);
          const date = new Date(decisionNow);
          const memoryEnabled = getSettings().deepseek.memoryEnabled === true;
          const topic = memoryEnabled && date.getHours() < 23
            ? (state.topicThreads || []).filter(row => dueTopic(row, decisionNow) && !hidden(row))
              .sort((a, b) => Number(isDatedTopic(b)) - Number(isDatedTopic(a)) || a.nextFollowUpAt - b.nextFollowUpAt)[0]
            : null;
          const assistantCue = date.getHours() < 23 && assistantProactiveCue(state.assistant, {
            lifeItems: state.lifeItems, settings: getSettings().assistant
          }, decisionNow);
          const continuity = continuityProactiveCue(state, decisionNow);
          if (topic && isDatedTopic(topic)) {
            decision = { shouldSpeak: true, reason: 'topic_thread', topicThread: topic };
          } else if (assistantCue) {
            let brief = null;
            if (assistantCue.reason === 'morning_briefing') brief = createAssistantBriefing('morning', { now: decisionNow });
            if (assistantCue.reason === 'evening_review') brief = createAssistantBriefing('review', { now: decisionNow });
            decision = { shouldSpeak: true, ...assistantCue, assistantCue, brief };
          } else if (mind.lastProactiveAt > mind.lastUserMessageAt && mind.dailyProactiveDate === localDateKey(date)) {
            // 留一条没收到回复的普通问候就够了。
            return;
          } else if (topic) {
            decision = { shouldSpeak: true, reason: 'topic_thread', topicThread: topic };
          } else if (continuity) {
            decision = { shouldSpeak: true, ...continuity };
          } else if (decision.pendingQuestion || decision.topic) {
            decision = { shouldSpeak: true, reason: 'caring_check_in' };
          }
        }
        if (decision.shouldSpeak) {
          await deliverProactiveGreeting(decision);
        } else if (Number.isFinite(decision.nextCheckMs)) {
          nextDelay = Math.max(60 * 1000, Math.min(decision.nextCheckMs, 30 * 60 * 1000));
        }
      } catch (error) {
        console.error('Could not run proactive decision:', error);
      } finally {
        scheduleProactiveGreeting(false, nextDelay);
      }
    }, Math.min(delay, 2147483000));
  }

  function quietHoursDelay(now = new Date()) {
    const minutesOfDay = now.getHours() * 60 + now.getMinutes();
    if (minutesOfDay >= 7 * 60 + 30) {
      return 0;
    }
    const nextAllowed = new Date(now);
    nextAllowed.setHours(7, 30, 0, 0);
    return Math.max(0, nextAllowed.getTime() - now.getTime());
  }

  function scheduleGirlfriendFollowUp() {
    clearTimeout(girlfriendFollowUpTimer);
    if (getSettings().deepseek.girlfriendModeEnabled !== true || isQuitting() || !productDataWritesAllowed()) {
      return;
    }
    normalizeRelationship(getMemoryState(), MAX_CONTACT_COUNT);
    const relationship = getMemoryState().relationship;
    const policy = girlfriendPolicy();
    if (
      !relationship.waitingSince
      || !getSession(relationship.waitingSessionId)
      || relationship.followUpCount >= policy.maxFollowUps
    ) {
      return;
    }

    const delayMinutes = policy.intervalMinutes;
    const baseTime = relationship.lastCompanionMessageAt || relationship.waitingSince;
    const dueAt = require('./quiet-hours').followUpDue(baseTime, delayMinutes, getSettings().deepseek.quietUntil);
    const activeSession = String(relationship.waitingSessionId || '');
    const busyDelay = chatRequestLifecycle.hasSession(activeSession) ? 60 * 1000 : 0;
    const delay = Math.max(1000, retryAfter - Date.now(), dueAt - Date.now(), quietHoursDelay(), busyDelay, focusDelay());
    girlfriendFollowUpTimer = setTimeout(deliverGirlfriendFollowUp, Math.min(delay, 2147483000));
  }

  function fallbackGirlfriendMessage(followUpCount) {
    const options = [
      '有点想你了。忙完再回我就好。',
      '你那边还顺利吗？',
      '等你有空了，跟我说说今天的事吧。'
    ];
    return options[followUpCount % options.length];
  }

  async function createGirlfriendFollowUp(followUpCount, waitingMinutes, sessionId, request) {
    request.assertCurrent();
    const history = contactHistory(sessionId);
    const instruction = [
      `用户已经约 ${waitingMinutes} 分钟没有回复。`,
      `这是第 ${followUpCount + 1} 次主动联系。`,
      '请结合你今天的现实生活、最近对话、持续情绪和长期记忆，作为熟悉用户、会想念也有自己主见的女友，主动发一条自然消息。',
      '只写一两句，说说你手边的一件小事或一句想念。不要追问对方去了哪里、为什么没回，不重复之前的问题，不催促。',
      '不要解释消息的生成机制，不要说自己在读取历史记录，也不要谈及任何幕后技术身份。'
    ].join('');

    if (!modelGateway.configured()) {
      const content = fallbackGirlfriendMessage(followUpCount);
      return { content, ...inferActionFromText(content), memories: [] };
    }

    try {
      const reply = await requestChatReply([
        ...history,
        { role: 'user', content: instruction }
      ], {
        maxTokens: 180, background: true,
        structured: true,
        sessionId,
        requestId: request.requestId,
        signal: request.controller.signal,
        assertRequestCurrent: request.assertCurrent,
        diagnostic: createLlmDiagnostic('girlfriend_follow_up', 'createGirlfriendFollowUp')
      });
      request.assertCurrent();
      return reply;
    } catch (error) {
      if (!request.isCurrent()) throw error;
      console.error('Could not generate girlfriend follow-up:', error);
      const content = fallbackGirlfriendMessage(followUpCount);
      return { content, ...inferActionFromText(content), memories: [] };
    }
  }

  async function deliverGirlfriendFollowUp(force = false) {
    clearTimeout(girlfriendFollowUpTimer);
    if (getSettings().deepseek.girlfriendModeEnabled !== true || girlfriendMessageSending) {
      return null;
    }
    const relationship = normalizeRelationshipState(getMemoryState().relationship);
    const policy = girlfriendPolicy();
    if (!relationship.waitingSince || relationship.followUpCount >= policy.maxFollowUps) {
      return null;
    }
    if (!force && (quietHoursDelay() > 0 || focusDelay())) {
      scheduleGirlfriendFollowUp();
      return null;
    }

    const waitingMarker = relationship.waitingSince;
    const waitingSessionId = relationship.waitingSessionId;
    const followUpCount = relationship.followUpCount;
    if (!waitingSessionId || chatRequestLifecycle.hasSession(waitingSessionId)) {
      scheduleGirlfriendFollowUp();
      return null;
    }
    if (!conversationState.getSession(getMemoryState(), waitingSessionId)) return null;
    try {
      conversationState.assertCanAppendTurn(getMemoryState(), {
        sessionId: waitingSessionId,
        userMessage: null
      });
    } catch (error) {
      if (error?.code === 'CHAT_HISTORY_LIMIT_REACHED') return null;
      throw error;
    }
    girlfriendMessageSending = true;
    const request = chatRequestLifecycle.begin({
      sessionId: waitingSessionId,
      senderId: 'girlfriend-follow-up',
      kind: 'proactive'
    });
    const waitingMinutes = Math.max(1, Math.round((Date.now() - waitingMarker) / 60000));
    try {
      const reply = await createGirlfriendFollowUp(
        followUpCount,
        waitingMinutes,
        waitingSessionId,
        request
      );
      request.assertCurrent();
      if (
        (!force && focusDelay() > 0)
        ||
        getSettings().deepseek.girlfriendModeEnabled !== true
        || getMemoryState().relationship.waitingSince !== waitingMarker
        || getMemoryState().relationship.waitingSessionId !== waitingSessionId
        || !conversationState.getSession(getMemoryState(), waitingSessionId)
      ) {
        return null;
      }
      if (contactExclusion(getMemoryState())(reply) || blockedTopic(reply.content)) {
        // 抑制本轮后等满下一次间隔，避免对已逾期的追问每秒重新推理。
        retryAfter = Date.now() + policy.intervalMinutes * 60000;
        return null;
      }
      const session = appendProactiveHistory(reply, 'girlfriend', waitingSessionId);
      incrementRelationshipFollowUp(getMemoryState(), MAX_CONTACT_COUNT);
      saveMemory();
      const payload = {
        ...reply,
        proactive: true,
        source: 'girlfriend',
        id: session.messages.at(-1)?.id,
        ...(session.id !== waitingSessionId ? { previousSessionId: waitingSessionId } : {}),
        sessionId: session.id,
        createdAt: session.messages.at(-1)?.createdAt || new Date().toISOString()
      };
      if (getMainWindow() && !getMainWindow().isDestroyed()) {
        getMainWindow().showInactive();
        temporarilyRevealPet(8000);
        getMainWindow().webContents.send('pet:proactive-greeting', payload);
      }
      if (getChatWindow() && !getChatWindow().isDestroyed()) {
        getChatWindow().webContents.send('chat:proactive-greeting', payload);
      }
      return payload;
    } finally {
      request.finish();
      girlfriendMessageSending = false;
      scheduleGirlfriendFollowUp();
    }
  }

  function cancelFollowUp() {
    clearTimeout(girlfriendFollowUpTimer);
    girlfriendFollowUpTimer = null;
  }

  function stopContactTimers() {
    clearTimeout(proactiveGreetingTimer);
    proactiveGreetingTimer = null;
    cancelFollowUp();
  }

  function hasScheduledContact() {
    return proactiveGreetingTimer !== null || girlfriendFollowUpTimer !== null;
  }

  return {
    deliverProactiveGreeting,
    scheduleProactiveGreeting,
    scheduleGirlfriendFollowUp,
    deliverGirlfriendFollowUp,
    stopContactTimers,
    cancelFollowUp,
    hasScheduledContact
  };
}

module.exports = { createContactService };
