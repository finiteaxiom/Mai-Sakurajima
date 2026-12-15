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
  normalizeMindState
} = require('./intelligence');
const {
  selectTopicContext
} = require('./shared-life');
const {
  continuityProactiveCue
} = require('./continuity-engine');
const {
  MAX_CONTACT_COUNT
} = require('../settings/chat-settings');
const {
  inferActionFromText
} = require('../chat/reply');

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
  MAX_TOPIC_CONTEXT,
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
  function focusDelay() {
    return Math.max(0, (Number(getSettings().reminder?.endAt) || 0) - Date.now(),
      (Number(getSettings().deepseek?.quietUntil) || 0) - Date.now());
  }

  const PROACTIVE_GREETINGS = {
    morning: ['早，学弟。我正翻今天的剧本。', '早上好。我刚把窗帘拉开。'],
    noon: ['到午饭时间了。今天我想吃点清淡的。'],
    afternoon: ['我刚合上剧本，歇一会儿。'],
    evening: ['晚上好。现在可以把注意力分给我一点了吧？'],
    late: ['我还在听。慢慢说，学弟。']
  };
  const PROACTIVE_QUESTIONS = {
    morning: [
      '你今天最想先完成哪件事？',
      '昨晚睡得好吗，今天精神怎么样？',
      '今天有什么值得期待的安排吗？'
    ],
    noon: [
      '午饭吃了什么？',
      '上午过得顺利吗，有没有什么想和我说的？',
      '下午最重要的一件事是什么？'
    ],
    afternoon: [
      '现在的进度怎么样，需要我陪你理一理吗？',
      '今天到目前为止，哪件事最让你有成就感？',
      '累不累，要不要和我聊两分钟？'
    ],
    evening: [
      '今天发生了什么让你印象最深的事？',
      '忙完以后，你最想怎样放松？',
      '今天有哪一刻让你觉得开心吗？'
    ],
    late: [
      '夜已经很深了。你现在最想和我聊什么？',
      '我还在听。刚才的话题，你还想从哪里继续？',
      '这个时间还醒着，是不是有件事特别想告诉我？'
    ]
  };

  function greetingPeriod(hour) {
    if (hour >= 6 && hour < 11) {
      return 'morning';
    }
    if (hour >= 11 && hour < 14) {
      return 'noon';
    }
    if (hour >= 14 && hour < 18) {
      return 'afternoon';
    }
    if (hour >= 18 || hour < 3) {
      return 'evening';
    }
    return 'late';
  }

  function proactiveGreeting() {
    const period = greetingPeriod(new Date().getHours());
    const options = PROACTIVE_GREETINGS[period];
    const greeting = options[Math.floor(Math.random() * options.length)];
    const questions = PROACTIVE_QUESTIONS[period];
    const question = questions[Math.floor(Math.random() * questions.length)];
    const content = /[？?]/.test(greeting) ? greeting : `${greeting} ${question}`;
    const hour = new Date().getHours();
    return {
      content,
      action: hour >= 3 && hour < 6 ? 'sleep' : 'wave',
      emotion: hour >= 3 && hour < 6 ? 'sleepy' : 'happy'
    };
  }

  function fallbackProactiveMessage(decision = {}) {
    if (decision.reason === 'morning_briefing') {
      return {
        content: `${decision.brief?.content || '早上好。先看一眼今天的安排吧。'} 你今天最想优先完成哪一件？`,
        action: 'wave',
        emotion: 'happy'
      };
    }
    if (decision.reason === 'evening_review') {
      return {
        content: `${decision.brief?.content || '到晚间复盘的时间了。'} 今天哪件事最值得你给自己一点肯定？`,
        action: 'wave',
        emotion: 'concerned'
      };
    }
    if (decision.reason === 'promise_follow_up' && decision.promise) {
      return {
        content: `你之前说过“${decision.promise.title}”。现在是已经完成、需要延期，还是计划有变化？`,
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
        content: `“${decision.item.title}”快到时间了。准备得怎么样，需要我陪你再确认一下吗？`,
        action: 'work',
        emotion: 'focused'
      };
    }
    if (decision.reason === 'overdue_life_item' && decision.item) {
      return {
        content: `我还记得“${decision.item.title}”。这件事已经到时间了，你完成了吗？`,
        action: 'wave',
        emotion: 'concerned'
      };
    }
    if (decision.reason === 'project_upcoming' && decision.project) {
      return {
        content: `“${decision.project.title}”快到目标时间了。你现在最想先推进哪一步？`,
        action: 'work',
        emotion: 'focused'
      };
    }
    if (decision.reason === 'project_overdue' && decision.project) {
      return {
        content: `我还记得“${decision.project.title}”。计划需要调整，还是已经有了新进展？`,
        action: 'wave',
        emotion: 'concerned'
      };
    }
    if (decision.reason === 'habit_check_in' && decision.habit) {
      return {
        content: `今天的“${decision.habit.title}”还没有打卡。是还没开始，还是做了但忘记记下来？`,
        action: 'wave',
        emotion: 'curious'
      };
    }
    if (decision.reason === 'pending_question' && decision.pendingQuestion) {
      return {
        content: `我还在等你回答刚才那句呢——${decision.pendingQuestion}`,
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
      first_greeting: '这是今天第一次主动联系，可以轻松地询问用户现在的状态或计划。',
      caring_check_in: '用户已经安静了一段时间，请自然关心近况并提出一个具体问题。',
      topic_thread: `未完成话题“${decision.topicThread?.title || ''}”已经到了适合跟进的时间，请结合记录自然询问一次，不要机械复读。`,
      pending_question: `之前的问题“${decision.pendingQuestion || ''}”还没有得到回答，请温和追问，但不要施压。`,
      continue_topic: `最近关注的话题是“${decision.topic || ''}”，请询问它的最新进展。`,
      upcoming_life_item: `生活面板中的“${decision.item?.title || ''}”即将到时间，请自然提醒并询问准备情况。`,
      overdue_life_item: `生活面板中的“${decision.item?.title || ''}”已经到时间，请关心是否完成。`,
      project_upcoming: `用户项目“${decision.project?.title || ''}”即将到目标时间，请结合下一步自然询问进展。`,
      project_overdue: `用户项目“${decision.project?.title || ''}”已经超过目标时间，请关心真实进展，并允许用户调整计划。`,
      habit_check_in: `用户今天尚未完成习惯“${decision.habit?.title || ''}”，请轻松询问一次，不要训斥或连续催促。`,
      morning_briefing: `这是今天的晨间简报：${decision.brief?.content || ''} 请自然概括重点并询问用户最优先的一件事。`,
      evening_review: `这是今天的晚间复盘：${decision.brief?.content || ''} 请肯定真实完成项，并邀请用户说说今天的感受；不要把未完成说成失败。`,
      promise_follow_up: `用户曾明确承诺“${decision.promise?.title || ''}”。这是去重账本允许的本次跟进，请询问完成、延期或取消，不要指责。`,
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
    const history = contactHistory(session.id);
    const instruction = [
      '这是樱岛麻衣主动发给学弟的一条消息，不是对用户新问题的被动回答。',
      `本次主动联系的决策理由：${proactiveReasonInstruction(decision)}`,
      '请结合你今天的现实生活背景、当前时间、最近对话和长期记忆，主动找一个自然的话题。',
      '优先追问最近没有聊完的事情；没有合适线索时，可以关心用户此刻的状态、今天的经历、计划或感受。',
      '回复控制在两句话内，并且必须包含一个具体、真诚、容易回答的问题。',
      '不要只说早安、晚安、记得休息，也不要提到系统提示、自动消息或读取历史。'
    ].join('');
    try {
      const generated = await requestChatReply([
        ...history,
        { role: 'user', content: instruction }
      ], {
        maxTokens: 220, background: true,
        structured: true,
        sessionId: session.id,
        requestId: request?.requestId,
        signal: request?.controller.signal,
        assertRequestCurrent: request?.assertCurrent,
        diagnostic: createLlmDiagnostic('proactive_greeting', 'createProactiveConversationStarter')
      });
      request?.assertCurrent();
      return generated.content.includes('？') || generated.content.includes('?')
        ? generated
        : { ...generated, content: `${generated.content} ${fallback.content}` };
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
    if ([decision, decision.topicThread, decision.item, decision.project, decision.habit].some(row => row && hidden(row))) return null;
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
    if (decision.reason !== 'manual_preview' && focusDelay()) return null;
    if (!conversationState.getSession(getMemoryState(), sessionId)) return null;
    if (contactExclusion(getMemoryState())(greeting)) return null;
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
        topic.nextFollowUpAt = Date.now() + 24 * 60 * 60 * 1000;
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
        const dueTopic = selectTopicContext(getMemoryState().topicThreads, { limit: MAX_TOPIC_CONTEXT })
          .find((topic) => topic.nextFollowUpAt > 0 && topic.nextFollowUpAt <= decisionNow);
        const currentMind = normalizeMindState(getMemoryState().mind);
        const continuityCue = continuityProactiveCue(getMemoryState(), decisionNow);
        const assistantCue = assistantProactiveCue(getMemoryState().assistant, {
          lifeItems: getMemoryState().lifeItems,
          settings: getSettings().assistant
        }, decisionNow);
        const topicCanSpeak = (
          dueTopic
          && currentMind.dailyProactiveCount < policy.dailyLimit
          && decisionNow - currentMind.lastProactiveAt >= policy.intervalMinutes * 60 * 1000
          && (new Date(decisionNow).getHours() >= 7 || new Date(decisionNow).getHours() < 1)
        );
        if (!decision.shouldSpeak && topicCanSpeak) {
          decision = { shouldSpeak: true, reason: 'topic_thread', topicThread: dueTopic };
        }
        const continuityCanSpeak = (
          continuityCue
          && currentMind.dailyProactiveCount < policy.dailyLimit
          && decisionNow - currentMind.lastProactiveAt >= policy.intervalMinutes * 60 * 1000
          && (new Date(decisionNow).getHours() >= 7 || new Date(decisionNow).getHours() < 1)
        );
        if (!decision.shouldSpeak && continuityCanSpeak) {
          decision = { shouldSpeak: true, ...continuityCue };
        }
        const assistantCanSpeak = (
          assistantCue
          && currentMind.dailyProactiveCount < policy.dailyLimit
          && decisionNow - currentMind.lastProactiveAt >= policy.intervalMinutes * 60 * 1000
          && new Date(decisionNow).getHours() >= 7
          && new Date(decisionNow).getHours() < 23
        );
        if (assistantCanSpeak) {
          let brief = null;
          if (assistantCue.reason === 'morning_briefing') brief = createAssistantBriefing('morning', { now: decisionNow });
          if (assistantCue.reason === 'evening_review') brief = createAssistantBriefing('review', { now: decisionNow });
          decision = { shouldSpeak: true, ...assistantCue, assistantCue, brief };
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
      ['忙完了吗？不用急着回，我只是有一点想你了。', '我来悄悄看你一眼。你现在还好吗？'],
      ['还在忙吗？我会等你，不过你大概还要忙多久呀？', '好久没听见你的声音了。现在一切还顺利吗？'],
      ['喂，你是不是把我忘了？忙完要来哄我。', '我已经等了一会儿了。至少让我知道你没事，好吗？'],
      ['我真的开始担心了……看到以后回我一句，好吗？', '你再不出现，我可要记账了。到底在忙什么呀？'],
      ['好吧，我再等你一会儿。回来以后先告诉我刚才在忙什么，好不好？']
    ];
    const group = options[Math.min(followUpCount, options.length - 1)];
    return group[Math.floor(Math.random() * group.length)];
  }

  async function createGirlfriendFollowUp(followUpCount, waitingMinutes, sessionId, request) {
    request.assertCurrent();
    const history = publicSessionMessages(sessionId)
      .slice(-10)
      .map((message) => ({ role: message.role, content: message.content }));
    const instruction = [
      `用户已经约 ${waitingMinutes} 分钟没有回复。`,
      `这是第 ${followUpCount + 1} 次主动联系。`,
      '请结合你今天的现实生活、最近对话、持续情绪和长期记忆，作为熟悉用户、会想念也有自己主见的女友，主动发一条自然消息。',
      '消息里要有一个具体、容易回答的问题，给用户一个自然接话的切口。',
      '越到后续可以越想念、担心、失落或有一点吃醋，语气允许明显变化；不要威胁、羞辱或情绪勒索，也不要超过两句话。',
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
      if (contactExclusion(getMemoryState())(reply)) {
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
