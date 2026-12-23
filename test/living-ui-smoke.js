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
    [
      __filename,
      '--mute-audio',
      '--user-data-dir=' + root,
      ...(process.env.MAI_SPACE_HD ? ['--force-device-scale-factor=1.5'] : [])
    ],
    { env, stdio: 'inherit', timeout: env.MAI_FILM_CHECK === '1' ? 420000 : 225000 }
  );
  process.exitCode = child.status ?? 1;
} else {
  const { app, BrowserWindow, ipcMain } = require('electron');
  const root = process.env.MAI_SPACE_ROOT;
  assert.equal(app.getPath('userData'), root);
  app.disableHardwareAcceleration();
  console.log('Studio', root);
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
              bridge.slice(bridge.indexOf('  draftNote:'), bridge.indexOf('  onScenePolicy:')) +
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
        assistant: {
          promises: [{ status: 'open', title: '还书', dueAt: new Date(Date.now() - 60000).toISOString() }]
        },
        moments: [{ id: 'preview-moment' }]
      };
      const photo = path.resolve(__dirname, '../src/renderer/media/living/desk.jpg');
      const target = path.join(root, 'sample.webm');
      const getChatWindow = () => window;
      const { isChatAttachmentSender } =
        require('../src/chat/attachments/attachment-session').createAttachmentSession({ getChatWindow });
      let modelGateway = {
        configured: () => true,
        generate: async () => ({ rawContent: '那本书，下次接着读吧。' })
      };
      if (process.env.MAI_REAL_REEL === '1') {
        const { EmbeddedModelProvider } = require('../src/model/embedded-model-provider');
        const provider = new EmbeddedModelProvider(
          path.resolve(__dirname, '../.mai-embedded'),
          require('../src/memory/context-engine').estimateTokenCount
        );
        modelGateway = new (require('../src/model/model-gateway').ModelGateway)({
          registry: { require: () => provider }
        });
        app.on('will-quit', () => provider.stop());
        memory.episodes = [
          {
            title: '一起读书',
            summary: '今天终于读完了夏天的第一本书。',
            pinned: true,
            createdAt: new Date().toISOString()
          }
        ];
      }
      const residence = require('../src/life/residence').createResidence(
        root,
        () => memory,
        () => {}
      );
      require('../src/life/living-ipc').registerLivingIpc({
        modelGateway,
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
        journal: residence.journal,
        wallpaper: () => 'off',
        metrics: () =>
          app.getAppMetrics().map(({ type, cpu, memory }) => ({
            type,
            cpu: cpu.percentCPUUsage,
            mb: Math.round(memory.workingSetSize / 1024)
          })),
        getPolicy: () => ({})
      });
      const errors = [];
      window.webContents.on('console-message', (_e, level, message) => {
        if (level === 2) console.log(message);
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
      async function checkFrame(key) {
        const state = await run(`(async () => {
          const view = document.querySelector('.room-view');
          const art = view.querySelector('.season-art') || view;
          const image = new Image();
          image.src = getComputedStyle(art).backgroundImage.slice(5, -2);
          await image.decode();
          const video = view.querySelector('.living-clip');
          // Playback time can advance before the playing event reveals the film over its poster.
          for (let i = 0; video && i < 60 && (!video.currentTime || video.paused ||
            !video.checkVisibility({ opacityProperty:true })); i++)
            await new Promise(resolve => setTimeout(resolve, 50));
          const frame = view.getBoundingClientRect();
          return {
            native: [image.naturalWidth, image.naturalHeight],
            url: image.src, inlinePoster: art.style.backgroundImage,
            clip: video && {
              src: video.currentSrc, playing: video.currentTime > 0 && !video.paused && !video.error,
              visible: video.checkVisibility({ opacityProperty: true }) &&
                Math.abs(video.getBoundingClientRect().width - frame.width) < 1 &&
                Math.abs(video.getBoundingClientRect().height - frame.height) < 1,
              loop: video.loop, muted: video.muted, duration: video.duration,
              count: document.querySelectorAll('video.living-clip').length
            },
            fit: getComputedStyle(art).backgroundSize,
            visible: frame.left >= -1 && frame.top >= -1 && frame.right <= innerWidth + 1 &&
              frame.bottom <= innerHeight + 1,
            width: frame.width, height: frame.height, dpi: devicePixelRatio
          };
        })()`);
        const info = key + JSON.stringify(state);
        assert.equal(state.fit, 'contain', info);
        assert.ok(state.visible, info);
        assert.ok(state.native[0] >= 1600 && state.width * state.dpi <= state.native[0] * 1.2 + 1, info);
        assert.ok(Math.abs((state.width * state.native[1]) / state.native[0] - state.height) < 1, info);
        assert.equal(await run('!!document.querySelector("#room-actor")'), false);
        assert.equal(state.inlinePoster, '', info);
        assert.ok(state.clip?.playing && state.clip.visible && state.clip.loop && state.clip.muted, info);
        assert.equal(state.clip.count, 1, info);
        assert.ok(Math.abs(state.clip.duration - 24) < 0.05, info);
        assert.ok(state.clip.src.endsWith('/media/living/motion/' + key + '.mp4'), info);
        assert.ok(state.url.endsWith('/media/living/seasons/' + key + '.png'), info);
      }
      async function inspectScene(key) {
        await checkFrame(key);
        await shot(key);
        if (!process.env.MAI_SPACE_HD) return;
        const original = window.getContentSize();
        for (const [w, h] of [
          [900, 640],
          [1280, 720],
          [1600, 650]
        ]) {
          window.setContentSize(w, h);
          await wait(180);
          await checkFrame(key);
          if (['tea', 'snow', 'night'].includes(key)) await shot(key + w);
        }
        window.setContentSize(...original);
      }
      console.log(root);
      window.showInactive();
      await window.loadFile(path.join(__dirname, '../src/renderer/chat.html'));
      await wait(650);
      await run("document.body.dataset.maiMotion='full';showWelcomeMessage()");
      await wait(500);
      await shot('welcome');
      window.webContents.send('living:policy', { limited: true, batteryOnly: true });
      await wait(150);
      assert.equal(await run("document.querySelectorAll('video.living-clip').length"), 0);
      await click('#view-picker');
      await click('#visit-mai');
      await click('#mai-places');
      await click('#mai-landscapes button[data-scene="library"]');
      await wait(650);
      assert.equal(await run("document.querySelector('#mai-art').dataset.place"), 'library');
      assert.ok(await run(`(() => {
        const clip = document.querySelector('#mai-art video');
        return clip?.currentSrc.endsWith('/motion/library.mp4') && clip.currentTime > 0 &&
          clip.loop && clip.muted && Math.abs(clip.duration - 24) < 0.05 &&
          !document.querySelector('#mai-art .mote').checkVisibility();
      })()`));
      await shot('glass-chat');
      window.webContents.send('living:policy', { limited: true, batteryOnly: false });
      await wait(150);
      assert.equal(await run("document.querySelectorAll('#mai-art video').length"), 0);
      window.webContents.send('living:policy', { limited: true, batteryOnly: true });
      await wait(750);
      assert.ok(await run("document.querySelector('#mai-art video')?.currentTime > 0"));
      await click('#mai-motion');
      assert.equal(await run("document.querySelectorAll('#mai-art video').length"), 0);
      assert.equal(await run("document.querySelectorAll('.scene-acting').length"), 0);
      await click('#mai-motion');
      window.webContents.send('living:policy', { limited: false, batteryOnly: false });
      if (process.env.MAI_FILM_CHECK === '1') {
        const keys = await run('Object.keys(maiLiving.scenes)');
        const prompts = {
          station: '风吹乱头发啦', campus: '回头看看学校', beach: '小心海浪', lanterns: '扇子好漂亮',
          ginkgo: '看看银杏', library: '翻一页吧', snow: '喝一口吧', lights: '围巾暖和吗',
          aquarium: '有鱼群', train: '打盹吧', tea: '红茶好喝吗', desk: '先停笔吧',
          coast: '看看夕阳', rain: '画只兔子吧', festival: '烟花来了', night: '醒醒啦'
        };
        assert.equal(keys.length, 16);
        for (const key of keys) {
          await click('#mai-places');
          await click('#mai-landscapes button[data-scene="' + key + '"]');
          const source = await run(`(async () => {
            const film = document.querySelector('#mai-art video');
            for (let i = 0; i < 80 && (!film.currentTime || film.paused); i++)
              await new Promise(resolve => setTimeout(resolve, 50));
            if (!film.loop || !film.muted || !film.checkVisibility({opacityProperty:true}) ||
                document.querySelectorAll('video.living-clip').length !== 1) return '';
            film.currentTime = 10;
            for (let i = 0; i < 60 && (film.seeking || film.currentTime <= 10); i++)
              await new Promise(resolve => setTimeout(resolve, 50));
            return film.currentTime > 10 && !film.seeking ? film.currentSrc : '';
          })()`);
          assert.ok(source.endsWith('/motion/' + key + '.mp4'), key + ': ' + source);
          const acting = await run(`(async () => {
            const layer = document.querySelector('#mai-art .scene-acting');
            const stop = performance.now() + 4500;
            while (!layer?.dataset.action && performance.now() < stop)
              await new Promise(resolve => setTimeout(resolve, 40));
            if (!layer || document.querySelectorAll('.scene-acting').length !== 1) return false;
            maiLiving.respond(null, 'warm', '麻衣，我回来了', maiLiving.chatScene());
            await new Promise(resolve => setTimeout(resolve, 680));
            return layer.dataset.action === 'call' && layer.getBoundingClientRect().width > 0;
          })()`);
          assert.ok(acting, key + ' did not react');
          await shot('film-' + key);
          const story = await run(`(async () => {
            const layer = document.querySelector('#mai-art .scene-acting');
            maiLiving.respond(null, 'happy', ${JSON.stringify(prompts[key])}, maiLiving.chatScene());
            for (let n = 0; n < 150 && layer.dataset.action !== 'story'; n++)
              await new Promise(resolve => setTimeout(resolve, 50));
            await new Promise(resolve => setTimeout(resolve, 1020));
            return layer.dataset.action === 'story' && layer.checkVisibility({opacityProperty:true});
          })()`);
          assert.ok(story, key + ' missed the queued scene gesture');
          await shot('gesture-' + key);
          await run("document.querySelector('#mai-art video').currentTime = 23.8");
          assert.ok(await run(`(async () => {
            const film = document.querySelector('#mai-art video');
            for (let i = 0; i < 80; i++) {
              await new Promise(resolve => setTimeout(resolve, 50));
              if (!film.seeking && !film.paused && film.currentTime > 0 && film.currentTime < 2) return true;
            }
            return false;
          })()`), key + ' did not loop');
        }
        console.log('Verified all 16 glass chat films after 10s and across the loop.');
      }
      await click('#mai-diary');
      assert.ok(await run("document.querySelector('#journal').open && !document.querySelector('#studio').hidden"));
      await click('#studio-close');
      await click('[data-leave]');
      await click('#leave-mai');
      assert.equal(await run("document.querySelector('#mai-room').hidden"), true);
      await run("maiLiving.respond(null,'happy');document.querySelector('#message-input').focus()");
      assert.equal(await run('document.activeElement.id'), 'message-input');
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
      assert.equal(await run("document.querySelector('[data-promise]').hidden"), false);
      await click('[data-promise]');
      assert.equal(
        await run(
          "document.querySelector('#companion-page iframe').contentDocument.querySelector('#promises-panel').classList.contains('is-hidden')"
        ),
        false
      );
      await run('window.maiPages.close()');
      await run("localStorage.setItem('mai.preferred-place','house')");
      await click('#room-open');
      assert.equal(await run("document.querySelectorAll('#room-choices [data-key]').length"), 17);
      assert.ok(await run("!document.querySelector('[data-home], #visit-cafe, #day-toggle, #project-reel') && !maiPet.home"));
      await run("localStorage.removeItem('mai.preferred-place')");
      assert.equal(await run("document.querySelector('#quiet-room h2').textContent"), '窗外的雨');
      if (process.env.MAI_SPACE_HD) window.setContentSize(1140, 772);
      window.webContents.send('living:policy', { limited: true, batteryOnly: true });
      for (const key of ['station', 'campus', 'beach', 'lanterns', 'ginkgo', 'library', 'snow', 'lights']) {
        await click('[data-switch]');
        await click('[data-key="' + key + '"]');
        await wait(350);
        await inspectScene(key);
        assert.equal(await run("document.querySelectorAll('.room-view .season-art i').length"), 0);
      }
      window.webContents.send('living:policy', { limited: false, batteryOnly: false });
      await run("document.querySelector('.room-view video').dispatchEvent(new Event('error'))");
      assert.ok(await run("!document.querySelector('.room-view video') && getComputedStyle(document.querySelector('.room-view .season-art')).backgroundImage.includes('lights.png')"));
      await run("maiLiving.sync()");
      await checkFrame('lights');
      if (process.env.MAI_SCENE_STRESS === '1') {
        const keys = ['station', 'library', 'tea', 'lights', 'night'];
        const pid = window.webContents.getOSProcessId();
        const samples = [];
        for (let i = 0; i < 200; i++) {
          await run('maiLiving.open("' + keys[i % keys.length] + '")');
          await wait(120);
          assert.equal(await run("document.querySelectorAll('#quiet-room .living-clip').length"), 1);
          await run("document.querySelector('#quiet-room').close()");
          await wait(80);
          assert.equal(await run("document.querySelectorAll('#quiet-room .living-clip').length"), 0);
          if ((i + 1) % 20 === 0)
            samples.push(Math.round(app.getAppMetrics().find(x => x.pid === pid).memory.workingSetSize / 1024));
        }
        console.log('Scene renderer working set in MiB every 20 visits', samples);
        // Allow for image decoding and compositor warmup before comparing windows.
        assert.ok(Math.min(...samples.slice(-3)) - Math.max(...samples.slice(2, 5)) < 64, samples.join(', '));
        await run('maiLiving.open("lights")');
        await checkFrame('lights');
      }
      window.webContents.send('living:policy', { limited: true });
      await wait(200);
      assert.ok(await run("document.querySelector('.room-view.still-season') && !document.querySelector('.room-view video')"));
      window.webContents.send('living:policy', { limited: false });
      await click('#scene-more');
      assert.ok(await run("document.querySelector('#studio-toggle').checkVisibility()"));
      await click('#studio-toggle');
      await click('#performance summary');
      await shot('studio');
      await wait(2300);
      console.log('performance', await run("document.querySelector('#performance p').innerText"));
      if (!await run("document.querySelector('#journal').open")) await click('#journal summary');
      if (process.env.MAI_LIFE) {
        await click('#draft-note');
        for (let i = 0; i < 130 && (await run("document.querySelector('#draft-note').disabled")); i++)
          await wait(500);
        console.log('journal draft', await run("document.querySelector('#note-result').textContent"));
        assert.ok(await run("document.querySelector('#notes').value.length>0"));
        assert.equal(residence.journal.run().text, '');
        await shot('draft');
      }
      await run("document.querySelector('#notes').value='一封给明天的信'");
      await click('#save-note');
      assert.equal(await run("document.querySelector('#note-result').textContent"), '已保存');
      await click('.keepsakes > summary');
      await click('.keepsakes details > summary');
      assert.ok(await run("document.querySelector('.keepsakes details').open"));
      await run("document.querySelector('.keepsakes').scrollIntoView({block:'center'})");
      await shot('keepsakes');
      await click('.keepsakes > summary');
      await click('#studio-close');
      await click('#quiet-room [data-mail-open]');
      await wait(450);
      assert.equal(await run("document.querySelector('#mai-mail').open"), true);
      await click('#mai-mail form[method] button');
      for (const key of ['train', 'aquarium', 'desk', 'night', 'festival', 'tea', 'coast', 'rain']) {
        await click('[data-switch]');
        await click('[data-key="' + key + '"]');
        await wait(450);
        await inspectScene(key);
        if (key === 'train') {
          await click('[data-sound]');
          await wait(400);
          assert.ok(await run("document.querySelector('#quiet-room audio').currentTime > 0"));
          if (process.env.MAI_LIFE) {
            await run("maiLiving.open('aquarium')");
            await wait(850);
            assert.ok(
              await run(
                "document.querySelector('#quiet-room audio').volume>0 && !document.querySelector('#quiet-room audio').paused"
              )
            );
            await run("maiLiving.open('train')");
          }
          await click('[data-sound]');
        }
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
      await wait(350);
      assert.equal(
        await run(
          "(()=>{ const a=document.querySelector('#quiet-room audio'); return a.currentSrc.endsWith('rain.ogg') && !a.paused && !a.error && a.currentTime>0 })()"
        ),
        true
      );
      await click('[data-sound]');
      assert.equal(await run("document.querySelector('#quiet-room audio').paused"), true);
      await click('[data-focus]');
      assert.equal(await run("document.querySelector('[data-promise]').hidden"), true);
      assert.match(await run("document.querySelector('#quiet-room time').textContent"), /^(24|25):/);
      window.setContentSize(900, 640);
      await click('[data-switch]');
      await shot('compact');
      await click('#quiet-room [data-mail-open]');
      await run("document.querySelector('#mail-form textarea').value='隔离测试'");
      await click('#mail-form button');
      assert.equal(memory.livingSpace.letters[0].body, '隔离测试');
      assert.ok(!(await run("document.querySelector('#mail-list').textContent.includes('隔离测试')")));
      await run(
        "document.querySelector('#special-dates').open=true;document.querySelector('#birthday-form input').value='" +
          require('../src/life/living-space').dateKey().slice(5) +
          "'"
      );
      await click('#birthday-form button');
      assert.match(await run("document.querySelector('#time-cards').textContent"), /生日快乐/);
      await shot('mail');
      await click('#mai-mail form[method] button');
      await click('#quiet-room [data-reel-open]');
      await click('[data-year]');
      await wait(400);
      assert.equal(await run("document.querySelector('#mai-reel [type=range]').max"), '59.95');
      await shot('year');
      if (!process.env.MAI_YEAR) await click('[data-year]');
      await click('[data-picture]');
      await wait(500);
      if (process.env.MAI_LIFE) {
        await click('[data-picture]');
        await wait(450);
        await click('#earlier');
        await wait(350);
        assert.equal(await run("document.querySelector('#shot-order').value"), '2');
        await click('#later');
        await wait(350);
        await run(
          "const len=document.querySelector('#film-length');len.value='15';len.dispatchEvent(new Event('change'))"
        );
        assert.equal(await run("document.querySelector('#mai-reel [type=range]').max"), '14.95');
        await run("len.value='0';len.dispatchEvent(new Event('change'))");
      }
      await shot('reel');
      for (const style of ['journal', 'road', 'sea']) {
        await run(
          `(()=>{const t=document.querySelector('[data-template]');t.value='${style}';t.dispatchEvent(new Event('change'))})()`
        );
        await wait(180);
        await shot('reel-' + style);
      }
      if (process.env.MAI_YEAR) await run("document.querySelector('[data-template]').value='journal'");
      else if (process.env.MAI_ROAD) await run("document.querySelector('[data-template]').value='road'");
      assert.equal(await run("document.querySelector('[data-forget]').hidden"), false);
      await click('[data-write-end]');
      for (let i = 0; i < 110 && (await run("document.querySelector('[data-write-end]').disabled")); i++)
        await wait(500);
      const ending = await run("document.querySelector('[data-end]').value");
      assert.ok(ending, await run("document.querySelector('#mai-reel [role=status]').textContent"));
      console.log('Ending', ending);
      await shot('ending');
      await click('[data-export]');
      for (let i = 0; i < 160 && !fs.existsSync(target); i++) await wait(500);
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
