'use strict';

// Run with node test/scene-soak.js [--day]. Never open the regular desktop profile.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const day = process.argv.includes('--day');
const duration = day ? 86400000 : 15000;
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));

if (!process.versions.electron) {
  const dir = fs.mkdtempSync(path.resolve(os.tmpdir(), 'mai-soak-'));
  console.log(dir);
  const env = { ...process.env, MAI_SOAK_DIR: dir };
  delete env.ELECTRON_RUN_AS_NODE;
  const child = spawnSync(require('electron'), [
    __filename, '--user-data-dir=' + dir, '--mute-audio', ...(day ? ['--day'] : [])
  ], { env, windowsHide: true, stdio: 'inherit', timeout: duration + 120000 });
  process.exitCode = child.status ?? 1;
} else {
  const { app } = require('electron');
  const dir = process.env.MAI_SOAK_DIR;
  assert.ok(dir && path.dirname(dir) === path.resolve(os.tmpdir()) && path.basename(dir).startsWith('mai-soak-'));
  assert.equal(app.getPath('userData'), dir);
  app.setAppPath(path.resolve(__dirname, '..'));
  process.env.MAI_EXPECTED_USER_DATA_DIR = dir;
  process.env.MAI_UI_SMOKE = '1';
  process.env.MAI_UI_SMOKE_OUTPUT = path.join(dir, 'result.json');
  process.env.MAI_CLOSE_CHAT_SMOKE = '1'; // Keep the window hidden even on ready-to-show.
  const report = record => fs.appendFileSync(path.join(dir, 'samples.jsonl'),
    JSON.stringify({ at: new Date().toISOString(), ...record }) + '\n');
  require('../src/diagnostics/window-smoke').runUiSmoke = async (_, {openChat, getChatWindow}) => {
    try {
      openChat();
      const win = getChatWindow();
      const web = win.webContents;
      if (web.isLoadingMainFrame()) await new Promise(resolve => web.once('did-finish-load', resolve));
      const run = code => web.executeJavaScript(code);
      const keys = await run("Array.from(document.querySelectorAll('#room-choices [data-key]'), b => b.dataset.key)");
      assert.equal(keys.length, 19);
      const start = Date.now();
      let count = 0;
      do {
        assert.ok(!win.isVisible());
        web.setBackgroundThrottling(false);
        const key = keys[count++ % keys.length];
        await run('maiLiving.open("station");Array.from(document.querySelectorAll("#room-choices [data-key]"))' +
          '.find(button => button.dataset.key === ' + JSON.stringify(key) + ').click()');
        await pause(day ? 9000 : 1000);
        const scene = await run(`({
          open: document.getElementById('quiet-room').open,
          selected: document.querySelector('#room-choices [aria-pressed="true"]')?.dataset.key,
          hidden: document.hidden,
          clips: document.querySelectorAll('#quiet-room .living-clip').length
        })`);
        assert.ok(scene.open);
        assert.equal(scene.selected, key);
        assert.ok(scene.clips <= 1);
        if (scene.hidden) assert.equal(scene.clips, 0);
        await run("document.getElementById('quiet-room').close()");
        await pause(250);
        assert.equal(await run("document.querySelectorAll('#quiet-room .living-clip').length"), 0);
        web.setBackgroundThrottling(true);
        const metrics = app.getAppMetrics().find(m => m.pid === web.getOSProcessId());
        report({ count, key, ...scene, rendererKiB: metrics.memory.workingSetSize });
        await pause(Math.min(day ? 290000 : 250, Math.max(0, duration - (Date.now() - start))));
      } while (Date.now() - start < duration);
      report({ complete: true, count, elapsedMs: Date.now() - start });
      app.quit();
    } catch (error) {
      report({ complete: false, error: error.message });
      console.error(error);
      app.exit(1);
    }
  };
  require('../src/app/main');
}
