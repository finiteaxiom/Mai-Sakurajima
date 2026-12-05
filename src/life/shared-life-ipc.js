const { rebuildLifeHubFromHistory } = require('./life-hub-rebuild');

function registerSharedLifeIpc({
  ipcMain, publicSharedLifeState, rebuildSharedLifeFromHistory, broadcastSharedLifeState,
  updateEpisodeEntry, data, saveMemory, setTopicStatus, publicLifeHubState,
  broadcastLifeHubState, addOrUpdatePerson
}) {
  ipcMain.handle('chat:get-shared-life', () => publicSharedLifeState());

  ipcMain.handle('chat:rebuild-shared-life', () => {
    const stats = rebuildSharedLifeFromHistory();
    return { state: broadcastSharedLifeState(), stats };
  });

  ipcMain.handle('chat:update-episode', (_event, id, input) => updateEpisodeEntry(id, input));

  ipcMain.handle('chat:delete-episode', (_event, id) => {
    data.memory.episodes = data.memory.episodes.filter((episode) => episode.id !== String(id || ''));
    saveMemory();
    return broadcastSharedLifeState();
  });

  ipcMain.handle('chat:set-topic-status', (_event, id, status) => setTopicStatus(id, status));

  ipcMain.handle('chat:delete-topic', (_event, id) => {
    data.memory.topicThreads = data.memory.topicThreads.filter((topic) => topic.id !== String(id || ''));
    saveMemory();
    return broadcastSharedLifeState();
  });

  ipcMain.handle('chat:get-life-hub', () => publicLifeHubState());

  ipcMain.handle('chat:rebuild-life-hub', () => {
    const stats = rebuildLifeHubFromHistory(data.memory);
    saveMemory();
    return { state: broadcastLifeHubState(), stats };
  });

  ipcMain.handle('chat:add-person', (_event, input) => addOrUpdatePerson(input));

  ipcMain.handle('chat:update-person', (_event, id, input) => addOrUpdatePerson(input, id));

  ipcMain.handle('chat:delete-person', (_event, id) => {
    data.memory.people = data.memory.people.filter((person) => person.id !== String(id || ''));
    saveMemory();
    return broadcastLifeHubState();
  });
}

module.exports = { registerSharedLifeIpc };
