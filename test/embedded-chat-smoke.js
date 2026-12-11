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
    env: { ...env, TMP: root, TEMP: root, MAI_VISION_SMOKE: index === 3 ? '1' : '', MAI_EXPECTED_USER_DATA_DIR: root, MAI_UI_SMOKE_OUTPUT: report }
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
  const settingsFile = path.join(root, 'mai-pet-deepseek-settings.json');
  const legacy = JSON.parse(fs.readFileSync(settingsFile, 'utf8'));
  legacy.model = { provider: 'local', localModel: 'legacy-model' };
  legacy.deepseek.customPrompt = '旧设置中的人格';
  legacy.deepseek.apiKeyEncrypted = 'opaque-test-cipher';
  fs.writeFileSync(settingsFile, JSON.stringify(legacy));
  const next = launch(2);
  const saved = JSON.parse(fs.readFileSync(settingsFile, 'utf8'));
  assert.equal(saved.model.provider, 'embedded');
  assert.equal(saved.deepseek.customPrompt, legacy.deepseek.customPrompt);
  assert.equal(saved.deepseek.apiKeyEncrypted, legacy.deepseek.apiKeyEncrypted);
  for (const { question, reply, captures } of [first, next]) console.log(JSON.stringify({ question, reply, captures }));
  assert.ok(next.previous.includes(first.reply), 'First reply should still be readable after restart');
  console.log(JSON.stringify(launch(3)));
} finally { fs.rmSync(root, { recursive: true, force: true, maxRetries: 3 }); }
console.log('Passed first-run offline Chat, model settings, local generation and restart persistence.');
