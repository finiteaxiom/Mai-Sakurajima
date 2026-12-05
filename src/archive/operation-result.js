'use strict';

const OPERATION_TITLES = Object.freeze({ create: '已创建', create_directory: '已创建文件夹', write: '已修改', rename: '已重命名', move: '已移动', copy: '已复制', delete: '已删除' });
function safePath(value) { return typeof value === 'string' ? value.slice(0, 600) : ''; }

function normalizeOperationResults(value) {
  if (!Array.isArray(value)) return [];
  return value.map((item) => {
    if (!item || typeof item !== 'object' || !OPERATION_TITLES[item.operation]) return null;
    return { operation: item.operation, title: String(item.title || OPERATION_TITLES[item.operation]).slice(0, 120), ok: item.ok === true, path: safePath(item.path), sourcePath: safePath(item.sourcePath), destinationPath: safePath(item.destinationPath), kind: item.kind === 'directory' ? 'directory' : item.kind === 'file' ? 'file' : '', error: item.error && typeof item.error === 'object' ? { code: String(item.error.code || 'WORKSPACE_OPERATION_FAILED').slice(0, 120), userMessage: String(item.error.userMessage || '无法完成这项 Workspace 操作。').slice(0, 500), retryable: item.error.retryable === true } : null };
  }).filter(Boolean).slice(-50);
}

module.exports = { OPERATION_TITLES, normalizeOperationResults };
