const {
  publicMoments,
  fallbackMomentText,
  normalizeMomentText,
  makeMomentId,
  MAX_MOMENTS,
  nextMomentAt,
  MAX_MOMENT_COMMENTS,
  normalizeMomentReplyText,
  fallbackMomentReply
} = require('./moments');
const {
  inferActionFromText
} = require('../chat/reply');
const {
  extractExplicitMemoryCandidates
} = require('../memory/memory-extractor');
const {
  applyMindTurn
} = require('./companion-state');

function createMomentsService({
  getMemoryState,
  getSettings,
  getChatWindow,
  publicAssistantState,
  modelGateway,
  requestChatReply,
  createLlmDiagnostic,
  saveMemory,
  getMainWindow,
  mergeCandidateMemories,
  mergeCommitments,
  applySharedLifeTurn,
  broadcastSharedLifeState,
  broadcastLifeHubState,
  isQuitting,
  productDataWritesAllowed
}) {
  let momentPostTimer = null;
  let momentPostSending = false;
  const momentReplyingIds = new Set();

  function publicMomentsState() {
    return {
      ...publicMoments(getMemoryState()),
      automaticEnabled: getSettings().deepseek.momentsEnabled !== false
    };
  }

  function broadcastMomentsState() {
    const state = publicMomentsState();
    if (getChatWindow() && !getChatWindow().isDestroyed()) {
      getChatWindow().webContents.send('chat:moments-updated', state);
    }
    return state;
  }

  async function generateMomentContent() {
    const now = new Date();
    const assistant = publicAssistantState();
    const thread = require('./season-calendar').dailyThread(now, assistant.maiPlans);
    const recent = (Array.isArray(getMemoryState().moments) ? getMemoryState().moments : [])
      .slice(0, 5)
      .map((moment, index) => `${index + 1}. ${moment.content}`)
      .join('\n');
    const fallback = fallbackMomentText(now, getMemoryState().moments?.length || 0);
    if (!modelGateway.configured()) {
      return { content: fallback, mood: '', source: 'fallback' };
    }
    const instruction = [
      '以樱岛麻衣的第一人称写一条学弟能看到的私人朋友圈动态。',
      `现在是 ${now.toLocaleString('zh-CN', { hour12: false })}。`,
      thread.cue,
      '写 25—120 个汉字、1—3 句话，像真实的人随手分享生活：可以写眼前的小事、工作后的心情、天气、想念、最近共同话题或一个具体问题。',
      '语气自然、有自己的生活和主见，不要每次都围绕睡觉、休息、工作或学习，不要像客服，不要提及桌宠、AI、系统、自动生成、提示词或朋友圈机制。',
      '挑眼下的一件小事写。延续当天发过的细节，不编造已经完成或发生的事件。不要加标题、引号、话题标签或“动态：”前缀；直接输出正文。',
      recent ? `最近已经发过这些内容，请避免意思和句式重复：\n${recent}` : ''
    ].filter(Boolean).join('\n');
    try {
      const generated = await requestChatReply([
        { role: 'user', content: instruction }
      ], {
        maxTokens: 180,
        structured: false,
        background: true,
        diagnostic: createLlmDiagnostic('moment_generation', 'generateMomentContent')
      });
      const content = normalizeMomentText(generated.content, 1200);
      return {
        content: content || fallback,
        mood: '',
        source: content ? 'ai' : 'fallback'
      };
    } catch (error) {
      console.error('Could not generate a private moment:', error);
      return { content: fallback, mood: '', source: 'fallback' };
    }
  }

  async function createMomentPost({ automatic = false } = {}) {
    if (momentPostSending) {
      throw new Error('麻衣正在整理这条动态，请稍等一下。');
    }
    momentPostSending = true;
    try {
      const generated = await generateMomentContent();
      const now = Date.now();
      const moment = {
        id: makeMomentId('moment', now),
        content: normalizeMomentText(generated.content, 1200),
        mood: normalizeMomentText(generated.mood, 24),
        source: generated.source,
        createdAt: new Date(now).toISOString(),
        comments: []
      };
      getMemoryState().moments = [moment, ...(getMemoryState().moments || [])].slice(0, MAX_MOMENTS);
      getMemoryState().momentsMeta = {
        lastPostAt: now,
        nextPostAt: nextMomentAt(now)
      };
      saveMemory();
      const state = broadcastMomentsState();
      if (automatic && getSettings().deepseek.momentsEnabled !== false &&
          !(getSettings().deepseek.quietUntil > now || getSettings().reminder?.endAt > now) &&
          getMainWindow() && !getMainWindow().isDestroyed()) {
        getMainWindow().showInactive();
        getMainWindow().webContents.send('pet:proactive-greeting', {
          content: '我刚发了一条只给你看的动态。记得来看看。',
          action: 'wave',
          emotion: 'happy',
          source: 'moment'
        });
      }
      return state;
    } finally {
      momentPostSending = false;
    }
  }

  function momentReplyPrompt(moment, comment) {
    const recentComments = moment.comments
      .slice(-10)
      .map((item) => `${item.role === 'user' ? '学弟' : '麻衣'}：${item.content}`)
      .join('\n');
    return [
      '这是你发在私人朋友圈里的动态。',
      `你发的动态是：“${moment.content}”`,
      recentComments ? `这条动态下面最近的互动：\n${recentComments}` : '',
      `学弟刚回复：“${comment}”`,
      '以樱岛麻衣的口吻在评论区直接回复。用一两句话回应对方提到的具体内容，按两人一贯的相处方式表达关心或轻轻调侃。',
      '不要泛泛道谢，不要重复整条动态，不要解释技术机制，不要提及桌宠、AI、系统、提示词或生成回复。'
    ].filter(Boolean).join('\n');
  }

  async function commentOnMoment(postId, rawContent) {
    const normalizedPostId = String(postId || '');
    const content = normalizeMomentText(rawContent, 600);
    if (!content) {
      throw new Error('先写一点想对麻衣说的话吧。');
    }
    const moment = (getMemoryState().moments || []).find((item) => item.id === normalizedPostId);
    if (!moment) {
      throw new Error('这条动态已经找不到了。');
    }
    if (momentReplyingIds.has(normalizedPostId)) {
      throw new Error('麻衣正在回复这条动态，请稍等一下。');
    }

    momentReplyingIds.add(normalizedPostId);
    try {
      const userComment = {
        id: makeMomentId('moment-comment'),
        role: 'user',
        content,
        createdAt: new Date().toISOString()
      };
      moment.comments = [...(moment.comments || []), userComment].slice(-MAX_MOMENT_COMMENTS);
      saveMemory();
      broadcastMomentsState();

      let reply = null;
      if (modelGateway.configured()) {
        try {
          reply = await requestChatReply([
            { role: 'user', content: momentReplyPrompt(moment, content) }
          ], {
            maxTokens: 240,
            structured: false,
            sessionId: `moment:${normalizedPostId}`,
            diagnostic: createLlmDiagnostic('moment_comment_reply', 'replyToMomentComment')
          });
        } catch (error) {
          console.error('Could not reply to a private moment comment:', error);
        }
      }
      if (reply?.content) {
        reply = {
          ...reply,
          content: normalizeMomentReplyText(reply.content, 600)
        };
      }
      if (!reply?.content) {
        const fallback = fallbackMomentReply(content);
        reply = {
          content: fallback,
          ...inferActionFromText(fallback),
          memories: [],
          episodes: [],
          topics: [],
          people: [],
          projects: [],
          habits: [],
          commitments: [],
          mind: { topic: '私人朋友圈' }
        };
      }

      mergeCandidateMemories([
        ...extractExplicitMemoryCandidates(content),
        ...(Array.isArray(reply.memories) ? reply.memories : [])
      ], {
        sourceText: content,
        sourceSessionId: `moment:${normalizedPostId}`,
        sourceMessageId: userComment.id,
        sourceCreatedAt: userComment.createdAt
      });
      mergeCommitments(reply.commitments, {
        sourceText: content,
        sourceSessionId: `moment:${normalizedPostId}`,
        sourceMessageId: userComment.id
      });
      applyMindTurn(getMemoryState(), {
        userMessage: content,
        reply,
        topic: reply?.mind?.topic || '私人朋友圈',
        now: Date.now()
      });
      applySharedLifeTurn(content, reply, `moment:${normalizedPostId}`, userComment.createdAt, userComment.id);
      moment.comments = [
        ...(moment.comments || []),
        {
          id: makeMomentId('moment-comment'),
          role: 'assistant',
          content: normalizeMomentReplyText(reply.content, 600),
          createdAt: new Date().toISOString()
        }
      ].slice(-MAX_MOMENT_COMMENTS);
      saveMemory();
      broadcastSharedLifeState();
      broadcastLifeHubState();
      return broadcastMomentsState();
    } finally {
      momentReplyingIds.delete(normalizedPostId);
    }
  }

  function scheduleMomentPosting(initial = false) {
    clearTimeout(momentPostTimer);
    if (getSettings().deepseek.momentsEnabled === false || isQuitting() || !productDataWritesAllowed()) {
      return;
    }
    if (!getMemoryState().momentsMeta || !Number(getMemoryState().momentsMeta.nextPostAt)) {
      getMemoryState().momentsMeta = {
        lastPostAt: Number(getMemoryState().momentsMeta?.lastPostAt) || 0,
        nextPostAt: nextMomentAt(Date.now())
      };
      saveMemory();
    }
    const dueAt = Number(getMemoryState().momentsMeta.nextPostAt);
    const baseDelay = dueAt <= Date.now() && initial
      ? 2 * 60 * 1000
      : Math.max(1000, dueAt - Date.now());
    const delay = Math.max(baseDelay, momentQuietHoursDelay());
    momentPostTimer = setTimeout(async () => {
      try {
        if (getSettings().deepseek.momentsEnabled !== false) {
          await createMomentPost({ automatic: true });
        }
      } catch (error) {
        console.error('Could not publish an automatic private moment:', error);
        getMemoryState().momentsMeta.nextPostAt = nextMomentAt(Date.now());
        saveMemory();
      } finally {
        scheduleMomentPosting(false);
      }
    }, Math.min(delay, 2147483000));
  }

  function momentQuietHoursDelay(now = new Date()) {
    const hour = now.getHours();
    if (hour < 1 || hour >= 8) {
      return 0;
    }
    const nextAllowed = new Date(now);
    nextAllowed.setHours(8, 15, 0, 0);
    return Math.max(0, nextAllowed.getTime() - now.getTime());
  }

  function stopMomentTimer() {
    clearTimeout(momentPostTimer);
    momentPostTimer = null;
  }

  function hasScheduledMoment() {
    return momentPostTimer !== null;
  }

  return {
    publicMomentsState,
    createMomentPost,
    commentOnMoment,
    scheduleMomentPosting,
    stopMomentTimer,
    hasScheduledMoment
  };
}

module.exports = { createMomentsService };
