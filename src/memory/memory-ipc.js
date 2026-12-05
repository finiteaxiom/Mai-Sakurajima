

function registerMemoryIpc({
  ipcMain, publicMemories, publicMemoryDiagnostics, rebuildMemoriesFromHistory,
  addOrUpdateMemory, correctMemory, data, saveMemory
}) {
  ipcMain.handle('chat:get-memories', () => publicMemories());

  ipcMain.handle('chat:get-memory-diagnostics', () => publicMemoryDiagnostics());

  ipcMain.handle('chat:rebuild-memories', () => {
    const stats = rebuildMemoriesFromHistory();
    return {
      memories: publicMemories(),
      diagnostics: publicMemoryDiagnostics(),
      stats
    };
  });

  ipcMain.handle('chat:add-memory', (_event, input) => addOrUpdateMemory(input));

  ipcMain.handle('chat:update-memory', (_event, id, input) => addOrUpdateMemory(input, id));

  ipcMain.handle('chat:correct-memory', (_event, id, action, input) => (
    correctMemory(id, action, input)
  ));

  ipcMain.handle('chat:delete-memory', (_event, id) => {
    const normalizedId = String(id || '');
    data.memory.facts = data.memory.facts.filter((fact) => fact.id !== normalizedId);
    saveMemory();
    return publicMemories();
  });

  ipcMain.handle('chat:clear-memory', () => {
    data.memory.facts = [];
    saveMemory();
    return [];
  });
}

module.exports = { registerMemoryIpc };
