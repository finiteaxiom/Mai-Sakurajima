'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'mai-embedded-chat-'));
const executable = process.argv[2] || require('electron');
const args = path.basename(executable).toLowerCase() === 'electron.exe' ? [path.resolve(__dirname, '..')] : [];
const env = { ...process.env, DEEPSEEK_API_KEY: '', MAI_UI_SMOKE: '1', MAI_EMBEDDED_SMOKE: '1' };
function launch(index) {
  const report = path.join(root, 'report-' + index + '.json');
  const result = spawnSync(executable, [...args, '--user-data-dir=' + root, '--disable-gpu'], {
    cwd: root, windowsHide: true, timeout: 360000, encoding: 'utf8',
    env: { ...env, MAI_EXPECTED_USER_DATA_DIR: root, MAI_UI_SMOKE_OUTPUT: report }
  });
  if (result.error) throw result.error;
  const raw = fs.existsSync(report) ? fs.readFileSync(report, 'utf8') : '';
  assert.equal(result.status, 0, raw || result.stderr);
  const parsed = JSON.parse(raw);
  assert.equal(parsed.ok, true);
  assert.equal(parsed.networkAttempts, 0);
  return parsed;
}
try {
  const first = launch(1);
  const next = launch(2);
  assert.ok(next.previous.includes(first.reply), 'First reply should still be readable after restart');
} finally { fs.rmSync(root, { recursive: true, force: true, maxRetries: 3 }); }
console.log('Passed first-run offline Chat, model settings, local generation and restart persistence.');
