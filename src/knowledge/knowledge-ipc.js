const { searchKnowledge } = require('./knowledge-engine');

function registerKnowledgeIpc({
  ipcMain, publicKnowledgeState, knowledgeService, importKnowledgeFiles, addKnowledgeNote,
  addKnowledgeLibrary, updateKnowledgeLibrary, deleteKnowledgeLibrary, saveKnowledge,
  broadcastKnowledgeState, deleteKnowledgeDocument, refreshKnowledgeIndex
}) {
  ipcMain.handle('knowledge:get-state', () => publicKnowledgeState());

  ipcMain.handle('knowledge:search', (_event, input) => (
    searchKnowledge(knowledgeService.state, input?.query, { mode: 'local', limit: input?.limit })
      .map((item) => ({ ...item, text: undefined }))
  ));

  ipcMain.handle('knowledge:import-files', (_event, input) => importKnowledgeFiles(input));

  ipcMain.handle('knowledge:add-note', (_event, input) => addKnowledgeNote(input));

  ipcMain.handle('knowledge:add-library', (_event, input) => addKnowledgeLibrary(input));

  ipcMain.handle('knowledge:update-library', (_event, id, input) => updateKnowledgeLibrary(id, input));

  ipcMain.handle('knowledge:delete-library', (_event, id) => deleteKnowledgeLibrary(id));

  ipcMain.handle('knowledge:update-document', (_event, id, input) => {
    const document = knowledgeService.state.documents.find((item) => item.id === String(id || ''));
    if (!document) throw new Error('找不到这份资料。');
    if (input?.libraryId && knowledgeService.state.libraries.some((item) => item.id === input.libraryId)) document.libraryId = input.libraryId;
    if (typeof input?.title === 'string' && input.title.trim().length >= 2) document.title = input.title.trim().slice(0, 180);
    document.updatedAt = new Date().toISOString();
    saveKnowledge();
    return broadcastKnowledgeState();
  });

  ipcMain.handle('knowledge:delete-document', (_event, id) => deleteKnowledgeDocument(id));

  ipcMain.handle('knowledge:refresh', () => refreshKnowledgeIndex());
}

module.exports = { registerKnowledgeIpc };
