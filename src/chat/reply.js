'use strict';

const structuredReply = require('./structured-reply');

const PET_ACTIONS = new Set([
  'idle',
  'wave',
  'jump',
  'love',
  'angry',
  'sleep',
  'lazy',
  'study',
  'work',
  'snack'
]);
const PET_EMOTIONS = new Set([
  'neutral',
  'happy',
  'curious',
  'shy',
  'concerned',
  'angry',
  'sleepy',
  'focused'
]);
const MAX_MEMORY_CANDIDATES_PER_REPLY = 32;
const MAX_EPISODE_CANDIDATES_PER_REPLY = 4;

function inferActionFromText(content) {
  if (/晚安|睡觉|困了|休息吧/.test(content)) {
    return { action: 'sleep', emotion: 'sleepy' };
  }
  if (/生气|不高兴|哼[！!。]?/.test(content)) {
    return { action: 'angry', emotion: 'angry' };
  }
  if (/喜欢|爱你|抱抱|害羞/.test(content)) {
    return { action: 'love', emotion: 'shy' };
  }
  if (/学习|复习|读书/.test(content)) {
    return { action: 'study', emotion: 'focused' };
  }
  if (/工作|任务|完成|计划/.test(content)) {
    return { action: 'work', emotion: 'focused' };
  }
  if (/吃|零食|午饭|晚饭|早餐/.test(content)) {
    return { action: 'snack', emotion: 'happy' };
  }
  if (/担心|难过|别怕|没关系/.test(content)) {
    return { action: 'wave', emotion: 'concerned' };
  }
  return { action: 'wave', emotion: 'happy' };
}

function inspectStructuredReply(rawContent) {
  const result = structuredReply.read(rawContent);
  return {
    parseSuccess: result.parseSuccess,
    visibleReplyPresent: Boolean(result.content),
    parserErrorCode: result.parseSuccess ? null : result.recovered
      ? 'RECOVERED_VISIBLE_REPLY' : 'JSON_PARSE_ERROR'
  };
}

function parseStructuredReply(rawContent) {
  const result = structuredReply.read(rawContent);
  const content = result.content;
  if (!content) {
    throw Object.assign(new Error('回复格式不完整或没有可显示的正文，请重试。'), {
      code: 'INVALID_STRUCTURED_REPLY'
    });
  }
  // Recovered/plain text has no trusted structured state candidates.
  const payload = result.parseSuccess ? result.payload : {};
  const fallback = inferActionFromText(content);
  return {
    content,
    action: PET_ACTIONS.has(payload.action) ? payload.action : fallback.action,
    emotion: PET_EMOTIONS.has(payload.emotion) ? payload.emotion : fallback.emotion,
    memories: Array.isArray(payload.memories)
      ? payload.memories.slice(0, MAX_MEMORY_CANDIDATES_PER_REPLY)
      : Array.isArray(payload.memory)
        ? payload.memory.slice(0, MAX_MEMORY_CANDIDATES_PER_REPLY)
        : [],
    episodes: Array.isArray(payload.episodes)
      ? payload.episodes.slice(0, MAX_EPISODE_CANDIDATES_PER_REPLY)
      : [],
    topics: Array.isArray(payload.topics) ? payload.topics.slice(0, 3) : [],
    people: Array.isArray(payload.people) ? payload.people.slice(0, 6) : [],
    projects: Array.isArray(payload.projects) ? payload.projects.slice(0, 3) : [],
    habits: Array.isArray(payload.habits) ? payload.habits.slice(0, 3) : [],
    commitments: Array.isArray(payload.commitments) ? payload.commitments.slice(0, 4) : [],
    mind: payload?.mind && typeof payload.mind === 'object' ? payload.mind : {}
  };
}

module.exports = { PET_ACTIONS, PET_EMOTIONS, MAX_MEMORY_CANDIDATES_PER_REPLY, MAX_EPISODE_CANDIDATES_PER_REPLY, inferActionFromText, inspectStructuredReply, parseStructuredReply };
