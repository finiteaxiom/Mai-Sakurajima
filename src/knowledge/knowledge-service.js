'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { createDocument, defaultKnowledgeState, normalizeLibrary, normalizeKnowledgeState,
  needsRefresh: knowledgeDocumentNeedsRefresh, upsertDocument } = require('./knowledge-engine');
const { readKnowledgeDocument } = require('./knowledge-importer');

function createKnowledgeService({ dialog, getDialogWindow, makeLocalId, assertProductDataWritable,
  saveKnowledge, publicKnowledgeState, broadcastKnowledgeState }) {
  let knowledgeState = defaultKnowledgeState();
  let knowledgeRefreshPromise = null;

  // 资料导入入口：用户选定文件后才读取正文、建立索引并保存。
  async function importKnowledgeFiles(input = {}) {
    const requestedLibrary = knowledgeState.libraries.find((item) => item.id === String(input.libraryId || ''))
      || knowledgeState.libraries.find((item) => item.privacy === 'local')
      || knowledgeState.libraries[0];
    let filePaths = Array.isArray(input.paths) ? input.paths.map(String) : [];
    if (!filePaths.length) {
      const result = await dialog.showOpenDialog(getDialogWindow(), {
        title: '导入资料到麻衣的知识库',
        properties: ['openFile', 'multiSelections'],
        filters: [
          { name: '支持的资料', extensions: ['pdf', 'txt', 'md', 'markdown', 'json', 'csv', 'tsv', 'log', 'html', 'htm'] },
          { name: '所有文件', extensions: ['*'] }
        ]
      });
      if (result.canceled) return { ...publicKnowledgeState(), imported: 0, errors: [] };
      filePaths = result.filePaths;
    }
    const errors = [];
    let imported = 0;
    for (const filePath of filePaths.slice(0, 100)) {
      try {
        const extracted = await readKnowledgeDocument(filePath);
        const existing = knowledgeState.documents.find((item) => item.sourcePath.toLocaleLowerCase('zh-CN') === extracted.sourcePath.toLocaleLowerCase('zh-CN'));
        const document = createDocument({
          ...extracted,
          id: existing?.id,
          libraryId: requestedLibrary.id,
          createdAt: existing?.createdAt,
          tags: existing?.tags
        });
        knowledgeState = upsertDocument(knowledgeState, document);
        imported += 1;
      } catch (error) {
        errors.push({ file: path.basename(String(filePath || '')), error: error.message || String(error) });
      }
    }
    saveKnowledge();
    broadcastKnowledgeState();
    return { ...publicKnowledgeState(), imported, errors };
  }

  function addKnowledgeNote(input = {}) {
    const title = String(input.title || '').trim().slice(0, 180);
    const text = String(input.text || '').trim().slice(0, 2_000_000);
    const library = knowledgeState.libraries.find((item) => item.id === String(input.libraryId || '')) || knowledgeState.libraries[0];
    if (title.length < 2 || text.length < 2) throw new Error('笔记标题和内容至少需要 2 个字。');
    knowledgeState = upsertDocument(knowledgeState, createDocument({
      id: makeLocalId('knowledge-note'), libraryId: library.id, title, text, fileType: 'note', sourcePath: ''
    }));
    saveKnowledge();
    return broadcastKnowledgeState();
  }

  function addKnowledgeLibrary(input = {}) {
    const library = normalizeLibrary({ ...input, id: makeLocalId('library') });
    if (library.name.length < 2) throw new Error('知识库名称至少需要 2 个字。');
    knowledgeState.libraries.push(library);
    knowledgeState = normalizeKnowledgeState(knowledgeState);
    saveKnowledge();
    return broadcastKnowledgeState();
  }

  function updateKnowledgeLibrary(libraryId, input = {}) {
    const index = knowledgeState.libraries.findIndex((item) => item.id === String(libraryId || ''));
    if (index < 0) throw new Error('找不到这个知识库。');
    knowledgeState.libraries[index] = normalizeLibrary({
      ...knowledgeState.libraries[index], ...input, id: knowledgeState.libraries[index].id,
      createdAt: knowledgeState.libraries[index].createdAt, updatedAt: new Date().toISOString()
    });
    saveKnowledge();
    return broadcastKnowledgeState();
  }

  function deleteKnowledgeDocument(documentId) {
    knowledgeState.documents = knowledgeState.documents.filter((item) => item.id !== String(documentId || ''));
    saveKnowledge();
    return broadcastKnowledgeState();
  }

  function deleteKnowledgeLibrary(libraryId) {
    const id = String(libraryId || '');
    if (['library-chat', 'library-local', 'library-locked'].includes(id)) throw new Error('内置知识库不能删除，可以修改其隐私模式。');
    const fallback = knowledgeState.libraries.find((item) => item.id === 'library-local') || knowledgeState.libraries[0];
    knowledgeState.documents.forEach((item) => { if (item.libraryId === id) item.libraryId = fallback.id; });
    knowledgeState.libraries = knowledgeState.libraries.filter((item) => item.id !== id);
    saveKnowledge();
    return broadcastKnowledgeState();
  }

  async function refreshKnowledgeIndex() {
    assertProductDataWritable();
    if (knowledgeRefreshPromise) return knowledgeRefreshPromise;
    knowledgeRefreshPromise = (async () => {
      let updated = 0;
      for (const document of [...knowledgeState.documents]) {
        if (!document.sourcePath) continue;
        try {
          const stat = fs.statSync(document.sourcePath);
          if (!knowledgeDocumentNeedsRefresh(document, stat)) continue;
          const extracted = await readKnowledgeDocument(document.sourcePath);
          knowledgeState = upsertDocument(knowledgeState, createDocument({
            ...extracted, id: document.id, libraryId: document.libraryId, createdAt: document.createdAt, tags: document.tags
          }));
          updated += 1;
        } catch (error) {
          const target = knowledgeState.documents.find((item) => item.id === document.id);
          if (target) {
            target.status = fs.existsSync(document.sourcePath) ? 'error' : 'missing';
            target.error = String(error.message || error).slice(0, 500);
          }
        }
      }
      knowledgeState.lastRefreshAt = new Date().toISOString();
      saveKnowledge();
      broadcastKnowledgeState();
      return { state: publicKnowledgeState(), updated };
    })().finally(() => { knowledgeRefreshPromise = null; });
    return knowledgeRefreshPromise;
  }

  return {
    get state() { return knowledgeState; },
    set state(value) { knowledgeState = value; },
    importKnowledgeFiles, addKnowledgeNote, addKnowledgeLibrary, updateKnowledgeLibrary,
    deleteKnowledgeDocument, deleteKnowledgeLibrary, refreshKnowledgeIndex
  };
}

module.exports = { createKnowledgeService };
