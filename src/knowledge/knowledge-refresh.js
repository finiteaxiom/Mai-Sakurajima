const { publicKnowledgeState: buildPublicKnowledgeState } = require('./knowledge-engine');

function createKnowledgeRefresh({
  knowledgeService, getAssistantWindow, data, isQuitting, productDataWritesAllowed,
  refreshKnowledgeIndex
}) {
  const KNOWLEDGE_REFRESH_INTERVAL_MS = 5 * 60 * 1000;

  let knowledgeRefreshTimer = null;

  function publicKnowledgeState() {
    return buildPublicKnowledgeState(knowledgeService.state);
  }

  function broadcastKnowledgeState() {
    const state = publicKnowledgeState();
    if (getAssistantWindow() && !getAssistantWindow().isDestroyed()) {
      getAssistantWindow().webContents.send('knowledge:state-updated', state);
    }
    return state;
  }

  function scheduleKnowledgeRefresh() {
    clearInterval(knowledgeRefreshTimer);
    knowledgeRefreshTimer = null;
    if (data.settings.assistant.knowledgeAutoRefresh === false || isQuitting() || !productDataWritesAllowed()) return;
    knowledgeRefreshTimer = setInterval(() => {
      refreshKnowledgeIndex().catch((error) => console.error('Could not refresh knowledge index:', error));
    }, KNOWLEDGE_REFRESH_INTERVAL_MS);
  }

  function stopKnowledgeRefresh() {
    clearInterval(knowledgeRefreshTimer);
    knowledgeRefreshTimer = null;
  }

  function hasKnowledgeRefreshTimer() {
    return knowledgeRefreshTimer !== null;
  }

  return {
    publicKnowledgeState, broadcastKnowledgeState, scheduleKnowledgeRefresh,
    stopKnowledgeRefresh, hasKnowledgeRefreshTimer
  };
}

module.exports = { createKnowledgeRefresh };
