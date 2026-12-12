'use strict';
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const assert = require('node:assert/strict');
if (!process.versions.electron) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'mai-space-'));
  const env = { ...process.env, MAI_SPACE_ROOT: root };
  delete env.ELECTRON_RUN_AS_NODE;
  const child = require('node:child_process').spawnSync(
    require('electron'),
    [__filename, '--mute-audio', '--user-data-dir=' + root],
    { env, stdio: 'inherit', timeout: 95000 }
  );
  process.exitCode = child.status ?? 1;
} else {
  const { app, BrowserWindow, ipcMain } = require('electron');
  const root = process.env.MAI_SPACE_ROOT;
  assert.equal(app.getPath('userData'), root);
  app.disableHardwareAcceleration();
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  app
    .whenReady()
    .then(async () => {
      const preload = path.join(root, 'mock.js');
      const bridge = fs.readFileSync(path.join(__dirname, '../src/app/preload.js'), 'utf8');
      const mock = fs.readFileSync(path.join(__dirname, 'mock-preload.js'), 'utf8');
      fs.writeFileSync(
        preload,
        mock
          .replace('const { contextBridge }', 'const { contextBridge, ipcRenderer }')
          .replace(
            "exposeInMainWorld('maiPet', {",
            "exposeInMainWorld('maiPet', {\n" +
              bridge.slice(bridge.indexOf('  getScene:'), bridge.indexOf('  onScenePolicy:')) +
              bridge.match(/  onScenePolicy: .+/)[0] +
              '\n  startTimer: async () => ({active:true,endAt:Date.now()+1500000}),\n'
          )
      );
      const window = new BrowserWindow({
        width: 1180,
        height: 820,
        useContentSize: true,
        show: false,
        webPreferences: { preload, sandbox: true, contextIsolation: true, backgroundThrottling: false }
      });
      const memory = {
        sessions: [{ messages: [{ role: 'user', createdAt: new Date().toISOString() }] }],
        moments: [{ id: 'preview-moment' }]
      };
      const photo = path.resolve(__dirname, '../src/renderer/media/living/desk.jpg');
      const target = path.join(root, 'sample.webm');
      const getChatWindow = () => window;
      const { isChatAttachmentSender } =
        require('../src/chat/attachments/attachment-session').createAttachmentSession({ getChatWindow });
      require('../src/life/living-ipc').registerLivingIpc({
        ipcMain,
        isChatSender: isChatAttachmentSender,
        data: { memory },
        saveMemory() {},
        assertProductDataWritable() {},
        getChatWindow,
        dialog: {
          showOpenDialog: async () => ({ filePaths: [photo] }),
          showSaveDialog: async () => ({ filePath: target })
        },
        publicLifeState: () => ({ weatherEnabled: true, weather: { description: '小雨' } }),
        getPolicy: () => ({})
      });
      const errors = [];
      window.webContents.on('console-message', (_e, level, message) => {
        if (level >= 3) {
          errors.push(message);
          console.error(message);
        }
      });
      const run = (code) => window.webContents.executeJavaScript(code, true);
      async function click(selector) {
        await run('document.querySelector(' + JSON.stringify(selector) + ').click()');
        await wait(210);
      }
      async function shot(name) {
        fs.writeFileSync(path.join(root, name + '.png'), (await window.webContents.capturePage()).toPNG());
      }
      console.log(root);
      window.showInactive();
      await window.loadFile(path.join(__dirname, '../src/renderer/chat.html'));
      await wait(650);
      await run("document.body.dataset.maiMotion='full';showWelcomeMessage()");
      await wait(500);
      await shot('welcome');
      await click('#moments-button');
      await click('.moment-heart');
      assert.deepEqual(memory.livingSpace.hearts, ['preview-moment']);
      await click('#room-open');
      await click('[data-leave]');
      assert.equal(await run("momentsOverlay.classList.contains('overlay--hidden')"), false);
      await click('#close-moments');
      await run("window.maiPages.open('today')");
      await wait(1000);
      assert.equal(
        await run(
          "!!document.querySelector('#companion-page iframe').contentDocument.querySelector('#study-desk video')"
        ),
        true
      );
      await click('#room-open');
      await click('[data-leave]');
      assert.equal(await run("document.querySelector('#companion-page').open"), true);
      await run('window.maiPages.close()');
      await click('#room-open');
      await wait(550);
      await shot('room');
      assert.equal(await run("document.querySelector('#quiet-room h2').textContent"), '窗外的雨');
      for (const key of ['desk', 'night', 'festival', 'tea', 'coast', 'rain']) {
        await click('[data-switch]');
        await click('[data-key="' + key + '"]');
        await wait(450);
        const state = await run(
          "Array.from(document.querySelectorAll('video.living-clip'),v=>[v.currentTime,v.error?.code,v.currentSrc])"
        );
        assert.ok(
          state.length === 1 && state[0][0] > 0 && state[0][2].endsWith(key + '.mp4'),
          JSON.stringify(state)
        );
        await shot(key);
      }
      window.webContents.send('living:policy', { limited: true });
      await wait(120);
      assert.equal(await run("document.querySelectorAll('video.living-clip').length"), 0);
      window.webContents.send('living:policy', { limited: false });
      window.webContents.send('living:policy', { generating: true });
      await wait(200);
      assert.equal(await run("document.querySelectorAll('video.living-clip').length"), 0);
      window.webContents.send('living:policy', { generating: false });
      await click('[data-sound]');
      assert.equal(await run("document.querySelector('[data-sound]').getAttribute('aria-pressed')"), 'true');
      await click('[data-sound]');
      await click('[data-focus]');
      assert.match(await run("document.querySelector('#quiet-room time').textContent"), /^(24|25):/);
      window.setContentSize(900, 640);
      await click('[data-switch]');
      await shot('compact');
      await click('#quiet-room [data-mail-open]');
      await run("document.querySelector('#mail-form textarea').value='隔离测试'");
      await click('#mail-form button');
      assert.equal(memory.livingSpace.letters[0].body, '隔离测试');
      assert.ok(!(await run("document.querySelector('#mail-list').textContent.includes('隔离测试')")));
      await shot('mail');
      await click('#mai-mail form[method] button');
      await click('#quiet-room [data-reel-open]');
      await click('[data-picture]');
      await wait(500);
      await shot('reel');
      assert.equal(await run("document.querySelector('[data-forget]').hidden"), false);
      await click('[data-export]');
      for (let i = 0; i < 80 && !fs.existsSync(target); i++) await wait(500);
      await wait(300);
      assert.ok(
        fs.existsSync(target) && fs.statSync(target).size > 10000,
        await run("document.querySelector('#mai-reel [role=status]').textContent")
      );
      await click('#mai-reel form[method] button');
      await click('[data-talk]');
      assert.equal(await run('document.activeElement.id'), 'message-input');
      assert.deepEqual(errors, []);
      console.log('PASS', target);
      app.exit(0);
    })
    .catch((error) => {
      console.error(error);
      app.exit(1);
    });
}
