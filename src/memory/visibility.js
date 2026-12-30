'use strict';

// 只按可追溯的原消息和原文关联，不猜测不同记录是否表达同一含义。
function exclusion(facts, predicate) {
  const ids = new Set(), phrases = new Set();
  for (const fact of facts || []) {
    if (!predicate(fact)) continue;
    for (const source of [fact, ...(fact.evidenceTrail || []), ...(fact.history || [])]) {
      if (source.sourceMessageId) ids.add(source.sourceMessageId);
      for (const value of [source.text, source.evidence]) if (value?.length >= 2) phrases.add(value);
    }
  }
  return row => {
    if (!ids.size && !phrases.size) return false;
    if (ids.has(row.sourceMessageId) || ids.has(row.id)) return true;
    const content = [row.title, row.summary, row.text, row.content, row.evidence, row.outcome, row.pendingQuestion, row.topic, row.activeTopic, row.notes].filter(Boolean).join('\n');
    for (const phrase of phrases) if (content.includes(phrase)) return true;
    return false;
  };
}
function forPrompt(state, background, now = Date.now()) {
  const denied = f => f.excludeReply || (background && f.quietUntil > now);
  if (!state.facts?.some(denied)) return state;
  const skip = exclusion(state.facts, denied);
  const visible = { ...state, facts: state.facts.filter(f => !denied(f)) };
  if (state.mind && skip(state.mind)) visible.mind = { ...state.mind, topic: '', pendingQuestion: '', activeTopic: '' };
  for (const key of ['episodes','projects','topicThreads','people','habits','lifeItems']) {
    if (state[key]) visible[key] = state[key].filter(x => !skip(x));
  }
  if (state.sessions) visible.sessions = state.sessions.map(s => ({ ...s, messages: (s.messages || []).filter((m,i,list) => !skip(m) && !(m.role === 'assistant' && i && skip(list[i-1]))) }));
  return visible;
}
function forReel(memory) {
  const skip = exclusion(memory.facts, f => f.excludeReel);
  return { ...memory, episodes: (memory.episodes || []).filter(x => !skip(x)), projects: (memory.projects || []).filter(x => !skip(x)) };
}
function contactExclusion(state, now = Date.now()) {
  return exclusion(state.facts, f => f.excludeReply || f.quietUntil > now);
}
module.exports = { exclusion, forPrompt, forReel, contactExclusion };
