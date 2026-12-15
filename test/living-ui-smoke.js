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
    { env, stdio: 'inherit', timeout: 225000 }
  );
  process.exitCode = child.status ?? 1;
} else {
  const { app, BrowserWindow, ipcMain } = require('electron');
  const root = process.env.MAI_SPACE_ROOT;
  assert.equal(app.getPath('userData'), root);
  if (!process.env.MAI_3D) app.disableHardwareAcceleration();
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
              bridge.slice(bridge.indexOf('  home:'), bridge.indexOf('  onScenePolicy:')) +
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
      residence.tick();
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
        residence,
        journal: residence.journal,
        broadcastHome: () => window.webContents.send('living:home-state', residence.read()),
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
          const actor = document.querySelector('#room-actor');
          const bounds = actor.getBoundingClientRect();
          return {
            actorInside: bounds.left >= frame.left && bounds.right <= frame.right &&
              bounds.top >= frame.top && bounds.bottom <= frame.bottom + 1,
            native: [image.naturalWidth, image.naturalHeight],
            url: image.src, inlinePoster: art.style.backgroundImage,
            actorHidden: actor.hidden && !actor.getClientRects().length,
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
        if (key === 'house') {
          assert.equal(state.clip, null, info);
          assert.ok(!state.actorHidden && state.actorInside, info);
          return;
        }
        assert.ok(state.actorHidden, info);
        assert.equal(state.inlinePoster, '', info);
        assert.ok(state.clip?.playing && state.clip.visible && state.clip.loop && state.clip.muted, info);
        assert.equal(state.clip.count, 1, info);
        assert.ok(Math.abs(state.clip.duration - 8) < 0.05, info);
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
      await click('#immerse');
      if (process.env.MAI_LIFE) await wait(1100);
      await shot('nook');
      if (process.env.MAI_LIFE) {
        console.log('side', await run("document.querySelector('#nook').className"));
        await click('#panorama');
        // Reproduce the desk overlap regardless of the current daily schedule.
        window.webContents.send('living:home-state', { ...residence.read(), spot: 'desk', activity: 'write' });
        await wait(2600);
        if (process.env.MAI_3D) {
          assert.ok(await run("!!document.querySelector('#nook .world')"));
          assert.equal(await run("document.querySelector('#nook canvas:not(.world)').dataset.movePose"), 'outfitPrimary');
        }
        await shot('panorama');
        if (process.env.MAI_3D) {
          await run("document.querySelector('#quality').value='still';maiLiving.sync()");
          await wait(350);
          assert.ok(await run("!document.querySelector('#nook .world')"));
          await shot('panorama-still');
          await run("document.querySelector('#quality').selectedIndex=0;maiLiving.sync()");
        }
        window.webContents.send('living:home-state', residence.read());
        await click('#panorama');
      }
      await run("maiLiving.respond(null,'happy');document.querySelector('#message-input').focus()");
      assert.equal(await run('document.activeElement.id'), 'message-input');
      await click('#immerse');
      if (!process.env.MAI_3D) await run("document.querySelector('#quality').value='still'");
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
      await click('#room-open');
      assert.equal(await run("document.querySelector('#quiet-room h2').textContent"), '窗外的雨');
      if (process.env.MAI_SPACE_HD) window.setContentSize(1140, 772);
      for (const key of ['station', 'campus', 'beach', 'lanterns', 'ginkgo', 'library', 'snow', 'lights']) {
        await click('[data-switch]');
        await click('[data-key="' + key + '"]');
        await wait(350);
        await inspectScene(key);
        const animated = await run("document.querySelector('.room-view .season-art i').getAnimations().length > 0");
        assert.equal(animated, key !== 'station');
      }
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
      assert.equal(await run("document.querySelector('.season-art i').getAnimations().length"), 0);
      window.webContents.send('living:policy', { limited: false });
      await click('[data-home]');
      await wait(500);
      assert.equal(await run("document.querySelectorAll('.house-map [data-item]').length"), 12);
      assert.ok(await run("document.querySelector('#quiet-room').classList.contains('in-house')"));
      assert.ok(await run("!document.querySelector('#room-actor').hidden"));
      await run("for(let i=0;i<3;i++)document.querySelector('#room-actor').click()");
      assert.match(await run("document.querySelector('#room-actor span').textContent"), /第三次/);
      if (process.env.MAI_3D) {
        await wait(2400);
        await shot('world');
        if (process.env.MAI_LIFE) {
          assert.ok(await run("!!document.querySelector('.world')"));
          await click('#day-toggle');
          await shot('parcel');
          await click('#receive');
          assert.match(await run("document.querySelector('#collection').textContent"), /收到的礼物/);
          await click('#go-cafe');
          await wait(1750);
          await shot('cafe');
          await run("document.querySelector('#quality').value='still';maiLiving.sync()");
          await wait(350);
          assert.ok(await run("document.querySelector('#quiet-room.in-cafe:not(:has(.world))') !== null"));
          await shot('cafe-still');
          await run("document.querySelector('#quality').selectedIndex=0;maiLiving.sync()");
          await wait(500);
          assert.equal(residence.read().decor.place, 'cafe');
          await click('#day-toggle');
          await click('[data-day=garden]');
          await click('#plant');
          await click('#water');
          await shot('garden');
          assert.ok(residence.read().watered);
          await click('[data-day=letter]');
          await click('#get-note');
          await shot('note');
          assert.ok(residence.read().note);
          await click('[data-day=cinema]');
          const sample = fs
            .readFileSync(path.join(__dirname, '../src/renderer/media/living/tea.mp4'))
            .toString('base64');
          await run(
            `(()=>{const el=document.querySelector('#film-file'),dt=new DataTransfer();dt.items.add(new File([Uint8Array.from(atob('${sample}'),c=>c.charCodeAt(0))],'test.mp4',{type:'video/mp4'}));el.files=dt.files;el.dispatchEvent(new Event('change'));return true})()`
          );
          await wait(1000);
          await shot('watch');
          assert.ok(await run("document.querySelector('#watch').currentTime>0"));
          await click('#theatre');
          await shot('theatre');
          await click('#shrink');
          await click('#day-toggle');
          await click('#clear-film');
          await click('[data-day=home]');
          await click('#go-house');
          await wait(900);
          assert.equal(residence.read().decor.place, 'house');
          assert.deepEqual(errors, []);
          await run(
            "document.querySelector('[data-item=memory]').click();document.querySelector('[data-item=reel]').click()"
          );
          await wait(620);
          assert.ok(
            await run(
              "document.querySelector('#quiet-room').open&&!document.querySelector('#day-panel').hidden"
            )
          );
          await click('#day-close');
        }
        const gpu = app.getAppMetrics().find((m) => m.type === 'GPU');
        if (gpu && process.platform === 'win32') {
          const result = require('node:child_process').spawnSync(
            'powershell.exe',
            [
              '-NoProfile',
              '-NonInteractive',
              '-Command',
              `Get-CimInstance Win32_PerfFormattedData_GPUPerformanceCounters_GPUEngine -Filter "Name like 'pid_${gpu.pid}_%engtype_3D'" | Select-Object -ExpandProperty UtilizationPercentage`
            ],
            { encoding: 'utf8', windowsHide: true, timeout: 10000 }
          );
          console.log('GPU 3D engine samples (%)', result.stdout.trim() || 'unavailable');
        }
        assert.ok(await run("!!document.querySelector('.world')"));
        const initial = await run("document.querySelector('[data-item=focus]').style.left");
        await run("document.querySelector('.world').dispatchEvent(new WheelEvent('wheel',{deltaY:-250}))");
        await wait(650);
        const zoomed = await run("parseFloat(document.querySelector('[data-item=focus]').style.left)");
        assert.notEqual(zoomed, parseFloat(initial));
        window.webContents.send('living:policy', { generating: true });
        await wait(320);
        assert.ok(await run("!document.querySelector('.world')"));
        window.webContents.send('living:policy', { generating: false });
        await wait(600);
        assert.ok(await run("!!document.querySelector('.world')"));
        assert.ok(
          Math.abs(
            zoomed - (await run("parseFloat(document.querySelector('[data-item=focus]').style.left)"))
          ) < 0.3
        );
        await click('#studio-toggle');
        await run(
          "const decorChoice=document.querySelector('#decor');decorChoice.value='sage';document.querySelector('#trinket').value='flowers';decorChoice.dispatchEvent(new Event('input'))"
        );
        await click('#performance summary');
        await shot('studio');
        await wait(2300);
        console.log('performance', await run("document.querySelector('#performance p').innerText"));
        await click('#journal summary');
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
        await click('[data-lens=desk]');
        await wait(1300);
        await shot('desk-view');
        await click('#studio-toggle');
        await click('[data-lens=window]');
        await wait(1300);
        await shot('window-view');
        await run("document.querySelector('#quality').value='still';maiLiving.sync()");
        await wait(250);
        assert.ok(await run("!document.querySelector('.world')"));
      }
      await checkFrame('house');
      assert.ok(
        await run(
          "getComputedStyle(document.querySelector('.room-view')).backgroundImage.endsWith('/house/rain.png\\\")')"
        )
      );
      await shot('house');
      await click('[data-treasure="letter"]');
      assert.ok(await run("document.querySelector('.keepsakes details').open"));
      await shot('keepsakes');
      await click('.keepsakes > summary');
      await click('[data-item="memory"]');
      await wait(400);
      assert.equal(await run("memoryOverlay.classList.contains('overlay--hidden')"), false);
      await click('#close-memory');
      await click('#room-open');
      await click('[data-home]');
      await click('[data-item="album"]');
      await wait(450);
      assert.equal(
        await run(
          "document.querySelector('#episodes-panel').classList.contains('shared-life-panel--hidden')"
        ),
        false
      );
      await click('#close-shared-life');
      await click('#room-open');
      await click('[data-home]');
      if (process.env.MAI_3D) {
        await run("document.querySelector('#quality').value='eco';maiLiving.sync()");
        await wait(600);
      }
      await click('[data-item="mail"]');
      await wait(450);
      assert.equal(await run("document.querySelector('#mai-mail').open"), true);
      await click('#mai-mail form[method] button');
      await click('[data-item="window"]');
      await wait(420);
      await click('[data-key="house"]');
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
            await run("maiLiving.go('aquarium')");
            await wait(850);
            assert.ok(
              await run(
                "document.querySelector('#quiet-room audio').volume>0 && !document.querySelector('#quiet-room audio').paused"
              )
            );
            await run("maiLiving.go('train')");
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
      if (process.env.MAI_LIFE) {
        await run("len.value='15';len.dispatchEvent(new Event('change'))");
        await click('#project-reel');
        for (let i = 0; i < 52 && (await run("document.querySelector('#mai-reel').open")); i++)
          await wait(500);
        await wait(1200);
        assert.ok(await run("document.querySelector('#watch').currentTime>0"));
        await shot('tv-reel');
        await click('#shrink');
      } else await click('#mai-reel form[method] button');
      if (process.env.MAI_LIFE) {
        await click('#day-toggle');
        await click('[data-day=home]');
        await click('#sleep-in');
        await shot('night-ritual');
        await click('#skip-night');
        assert.equal(await run("document.querySelector('#quiet-room').open"), false);
        assert.ok(residence.read().decor.curtain);
        await run(
          "window.RealDate=Date;window.Date=class extends RealDate{getHours(){return 7}};document.querySelector('#rituals').checked=true"
        );
        await click('#room-open');
        await wait(300);
        assert.equal(await run("document.querySelector('#ritual').dataset.phase"), 'morning');
        assert.equal(residence.read().decor.curtain, false);
        await shot('morning');
        await click('#skip-night');
        await click('[data-leave]');
        await run("window.Date=RealDate;document.querySelector('#rituals').checked=false");
        await click('#room-open');
      }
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
