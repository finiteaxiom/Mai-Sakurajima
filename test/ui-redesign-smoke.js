// 用模拟 preload 运行真实 Electron 界面，验证模式切换和布局，并检查正式数据文件未变。
'use strict';
// Real local Renderer + synthetic preload; never loads production main.js or a Provider.
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const assert = require('node:assert/strict');
const output = process.env.MAI_UI_REDESIGN_OUTPUT || path.join(os.tmpdir(), 'mai-ui-redesign');
if (!process.versions.electron) {
  const { spawnSync } = require('node:child_process');
  const userData = fs.mkdtempSync(path.join(os.tmpdir(), 'mai-redesign-'));
  try {
    const env = { ...process.env, MAI_UI_TEST_ROOT: userData };
    delete env.ELECTRON_RUN_AS_NODE;
    const crypto = require('node:crypto');
    const realRoot = path.join(process.env.APPDATA, 'Mai Sakurajima');
    const protectedFiles = ['mai-pet-deepseek-settings.json', 'mai-pet-memory.json', 'mai-work.json', 'mai-knowledge-index.json', 'custom-wallpaper.jpg', 'custom-avatar-mai.jpg', 'custom-avatar-user.jpg'];
    const hashes = () => protectedFiles.map(name => {
      const file = path.join(realRoot, name);
      return fs.existsSync(file) ? crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex') : null;
    });
    const before = hashes();
    const result = spawnSync(require('electron'), [__filename, `--user-data-dir=${userData}`], {
      env, encoding: 'utf8', timeout: 90000, windowsHide: true
    });
    process.stdout.write(result.stdout || '');
    if (result.status !== 0) throw result.error || new Error(result.stderr || `Smoke exit ${result.status}`);
    assert.deepEqual(hashes(), before, 'Formal product data must remain byte-identical');
    console.log('Protected APPDATA files unchanged (7 known persistence/resource paths).');
  } finally { fs.rmSync(userData, { recursive: true, force: true }); }
} else {
  const { app, BrowserWindow, ipcMain } = require('electron');
  const { readTimeline, deletionPredicate } = require('../src/chat/chat-timeline');
  const timeline = { activeSessionId: 'preview', sessions: [] };
  ipcMain.handle('fixture:timeline', (_, input) => readTimeline(timeline, input));
  ipcMain.handle('fixture:delete-messages', (_, selection) => {
    const remove = deletionPredicate(timeline, selection);
    for (const session of timeline.sessions) session.messages = session.messages.filter(message => !remove(message));
  });
  const { initializeStorage } = require('../src/persistence/storage');
  assert.ok(process.env.MAI_UI_TEST_ROOT);
  assert.equal(path.resolve(app.getPath('userData')), path.resolve(process.env.MAI_UI_TEST_ROOT));
  assert.equal(initializeStorage(app).userDataDirectory, app.getPath('userData'));
  app.disableHardwareAcceleration();
  const delay = (ms = 280) => new Promise(resolve => setTimeout(resolve, ms));
  app.whenReady().then(async () => {
    fs.mkdirSync(output, { recursive: true });
    const window = new BrowserWindow({ width: 1180, height: 820, useContentSize: true, show: false,
      webPreferences: { preload: path.join(__dirname, 'mock-preload.js'), contextIsolation: true, sandbox: true, backgroundThrottling: false,
        additionalArguments: ['--mai-timeline-fixture'] }
    });
    const errors = [];
    window.webContents.on('console-message', (_e, level, message) => { if (level >= 3) { errors.push(message); console.error(message); } });
    const run = code => window.webContents.executeJavaScript(code, true);
    window.showInactive();
    await window.loadFile(path.join(__dirname, '../src/renderer/chat.html'));
    await delay(600);
    const labelPoint = await run(`(() => {
      const rect=document.querySelector('#chat-home').getBoundingClientRect();
      return {x:Math.round(rect.left+rect.width/2),y:Math.round(rect.top+rect.height/2)};
    })()`);
    for (const clickCount of [1,2]) {
      for (const type of ['mouseDown','mouseUp']) {
        window.webContents.sendInputEvent({type,button:'left',clickCount,...labelPoint});
      }
    }
    await delay(80);
    assert.equal(await run('getSelection().toString()'), '');
    await run(`showWelcomeMessage()`);
    assert.deepEqual(await run(`Array.from(document.querySelectorAll('.header-actions .nav-item'),item=>item.id)`),
      ['chat-home','room-open','assistant-button','memories-button','moments-button']);
    assert.ok(await run(`activeSessionTitle.textContent==='樱岛麻衣' && moodLabel.textContent===sharedLifeState.world.currentLabel &&
      !document.querySelector('.runtime-welcome__suggestions,#new-chat,#recent-list,.sidebar-group')`));
    await delay();
    async function checkRail() {
      assert.ok(await run(`(() => {
        const rail = document.querySelector('.chat-header').getBoundingClientRect();
        const art = document.querySelector('.runtime-welcome .scene-tea').getBoundingClientRect();
        const input = document.querySelector('#composer').getBoundingClientRect();
        return rail.left > 0 && rail.top > 0 && rail.bottom < innerHeight &&
          art.left <= 1 && art.right >= innerWidth - 1 && input.left > rail.right &&
          document.querySelector('#messages').scrollWidth <= document.querySelector('#messages').clientWidth;
      })()`), 'floating rail must overlap only the scene');
    }
    await checkRail();
    await run("workspaceSidebarToggle.click()");
    await delay();
    await checkRail();
    assert.ok(await run("!activeSessionTitle.getClientRects().length && document.getElementById('session-more').checkVisibility()"));
    fs.writeFileSync(path.join(output,'rail-compact.png'), (await window.webContents.capturePage()).toPNG());
    await run("document.getElementById('session-more').click()");
    assert.ok(await run(`document.getElementById('session-options').matches(':popover-open') &&
      !document.querySelector('#current-pin,#current-rename,#current-delete') &&
      document.getElementById('history-button').checkVisibility() && document.getElementById('saved-letters').checkVisibility() &&
      document.getElementById('temporary-open').checkVisibility()`));
    await run("workspaceSidebarToggle.click()");
    await delay();
    assert.ok(await run("!document.getElementById('session-options').matches(':popover-open')"));
    fs.writeFileSync(path.join(output,'companion-welcome.png'), (await window.webContents.capturePage()).toPNG());
    await run(`messageInput.value='这句话还没写完';openSettings('data');knowledgeButton.click()`);
    await delay(500);
    fs.writeFileSync(path.join(output,'companion-library.png'), (await window.webContents.capturePage()).toPNG());
    assert.equal(BrowserWindow.getAllWindows().length, 1);
    await run(`workspaceSidebarToggle.click()`);
    assert.ok(await run("!document.getElementById('session-more').getClientRects().length"));
    await run(`workspaceSidebarToggle.click()`);
    assert.equal(await run(`document.getElementById('companion-page').open`), true);
    assert.equal(await run(`document.querySelector('#companion-page iframe').contentDocument.querySelector('#knowledge-panel').classList.contains('is-hidden')`), false);
    await run(`document.querySelector('#companion-page iframe').contentDocument.querySelector('#knowledge-search').value='笔记';document.getElementById('back-from-page').click();knowledgeButton.click()`);
    assert.equal(await run(`document.querySelector('#companion-page iframe').contentDocument.querySelector('#knowledge-search').value`), '笔记');
    await run(`document.getElementById('back-from-page').click()`);
    assert.equal(await run(`messageInput.value`), '这句话还没写完');
    await run(`messageInput.value=''`);
    await run(`assistantButton.click()`);
    await delay();
    const cards = await run(`(() => {
      const doc = document.querySelector('#companion-page iframe').contentDocument;
      const tabs = [...doc.querySelectorAll('nav.day-links button')];
      if (doc.querySelector('.tabs').getClientRects().length || tabs.some(t => t.getBoundingClientRect().bottom > doc.defaultView.innerHeight)) throw Error('Today shortcuts should be on the first screen');
      return { count: tabs.length, columns: new Set(tabs.map(tab => tab.offsetLeft)).size,
        selectable: doc.defaultView.getComputedStyle(doc.querySelector('.day-reports summary')).userSelect,
        cardSelect: doc.defaultView.getComputedStyle(tabs[0]).userSelect };
    })()`);
    assert.equal(cards.count, 4); assert.ok(cards.columns >= 2);
    assert.equal(cards.selectable, 'none'); assert.equal(cards.cardSelect, 'none');
    fs.writeFileSync(path.join(output,'companion-life-cards.png'), (await window.webContents.capturePage()).toPNG());
    // A broadcast must reach both surfaces before the user visits the calendar.
    await run(`
      window.dayDoc = document.querySelector('#companion-page iframe').contentDocument;
      const localDay = (delta, hour) => {
        const d = new Date(); d.setDate(d.getDate()+delta); d.setHours(hour,0,0,0); return d.toISOString();
      };
      window.dayItems = [
        {id:'tomorrow',title:'明日图书馆',dueAt:localDay(1,0)},
        {id:'walk',title:'散步',kind:'todo',recurring:'weekly',dueAt:localDay(-7,10),effectiveDueAt:localDay(0,10)},
        {id:'done',title:'已完成',dueAt:localDay(0,9),completed:true},
        {id:'morning',title:'早读',dueAt:localDay(0,8)}
      ];
      maiUiTest.schedule(dayItems);
    `);
    await delay();
    assert.deepEqual(await run("Array.from(dayDoc.querySelectorAll('[data-agenda-id]'), el=>el.textContent)"), ['早读','散步']);
    assert.deepEqual(await run("Array.from(contextTodayList.querySelectorAll('strong'), el=>el.textContent)"), ['早读','散步']);
    assert.ok(await run(`!lifeButton.hidden && ['早读','散步'].includes(lifeButton.querySelector('strong').textContent)`));
    await run(`dayDoc.querySelector('[data-agenda-id=walk]').click()`); await delay();
    assert.equal(await run("lifeList.querySelector('.agenda-selected')?.textContent.includes('每周')"),true);
    assert.deepEqual(await run("Array.from(lifeRecurringSelect.options, el=>el.value)"),['none','daily','weekly','monthly','yearly']);
    await run("document.getElementById('folio-back').click();maiUiTest.schedule(dayItems)"); await delay();
    assert.equal(await run('dayDoc.activeElement.dataset.agendaId'),'walk','return to the same title after an unrelated refresh');
    await run("dayDoc.getElementById('all-schedule').click()"); await delay();
    assert.equal(await run("lifeList.textContent.includes('明日图书馆')"),true);
    await run("document.getElementById('folio-back').click();maiUiTest.schedule([])"); await delay();
    assert.equal(await run("lifeButton.hidden && !contextTodayList.children.length && !dayDoc.querySelector('[data-agenda-id]')"),true);
    await run("dayDoc.querySelector('.day-reports summary').click();dayDoc.querySelector('[data-section=usage]').click();dayDoc.getElementById('usage-settings').click()"); await delay();
    assert.equal(await run("document.activeElement.id"),'activity-enabled');
    await run("document.getElementById('close-settings').click()"); await delay();
    assert.equal(await run("dayDoc.activeElement.id"),'usage-settings');
    await run("document.getElementById('folio-back').click()"); await delay();
    window.setContentSize(760, 640);
    await run(`maiAppearance.apply({theme:'dark'});maiPages.open('today')`);
    await delay();
    assert.equal(await run(`(() => {
      const frame=document.querySelector('#companion-page iframe'), doc=frame.contentDocument;
      return doc.documentElement.scrollWidth <= frame.clientWidth+1 && [...doc.querySelectorAll('nav.day-links button')].every(button=>button.offsetHeight>=44);
    })()`), true);
    fs.writeFileSync(path.join(output,'companion-life-cards-dark.png'), (await window.webContents.capturePage()).toPNG());
    window.setContentSize(1180,820);
    await run(`document.getElementById('back-from-page').click();maiAppearance.apply({theme:'light'})`);
    // Switch between the embedded assistant and the three native Chat pages.
    // Each page must keep the sidebar usable and leave drafts intact.
    await run(`messageInput.value='聊天草稿';window.originalAppearance=chatConfig.appearance;
      chatConfig.appearance=window.maiAppearance.apply({theme:'light',motion:'off',uiScale:120});`);
    window.setContentSize(900,640);
    for (const [id, owner] of [['assistant','assistant'],['life','assistant'],['memory','memories'],['knowledge','settings'],['moments','moments']]) {
      if (id === 'life') await run("dayDoc.querySelector('[data-section=calendar]').click()");
      else if (id === 'knowledge' || id === 'memory') await run(`openSettings('data');document.getElementById('${id}-button').click()`);
      else await run(`document.getElementById('${id}-button').click()`);
      await delay();
      const layout = await run(`(() => {
        const nav=document.getElementById('${owner}-button');
        const frame=document.querySelector('#companion-page[open] iframe:not([hidden])');
        const host=frame?.contentDocument.documentElement || document.querySelector('.folio-host:not(.overlay--hidden)');
        const page=host.querySelector('.folio-page:not(.is-hidden)');
        return { selected:nav.getAttribute('aria-current')==='page' && !nav.closest('[inert]'),
          current:[...document.querySelectorAll('.chat-header [aria-current="page"]')].map(node=>node.id),
          heading:!activeSessionTitle.getClientRects().length, action:page.querySelector('.folio-primary').offsetWidth>40,
          poster:!!page.querySelector('.folio-art') && !page.querySelector('video'), noOverflow:host.scrollWidth <= host.clientWidth+1 };
      })()`);
      assert.deepEqual(layout, { selected:true,current:[owner+'-button'],heading:true,action:true,poster:true,noOverflow:true },id+' navigation, static poster and narrow layout');
      if (id === 'life') {
        assert.equal(await run(`(() => {
          const week=document.getElementById('agenda-week');
          const days=()=>[...week.children].map(day=>day.getAttribute('aria-label')).join(',');
          const first=days();
          document.getElementById('week-next').click();
          const changed=days()!==first;
          document.getElementById('week-prev').click();
          document.getElementById('agenda-new').click();
          lifeTitleInput.value='稍后填写';
          return changed && days()===first && week.children.length===7 &&
            week.querySelector('[aria-current="date"]').getAttribute('aria-pressed')==='true' &&
            document.activeElement===lifeTitleInput;
        })()`),true,'week navigation uses local dates');
      }
      if (id === 'memory') {
        await run(`document.getElementById('memory-search').value='散步';document.getElementById('view-picker').click()`);
        await delay();
        assert.equal(await run("!!document.querySelector('#view-options:popover-open') && memoryOverlay.offsetWidth>0"),true);
        for (const type of ['keyDown','keyUp']) window.webContents.sendInputEvent({type,keyCode:'Escape'});
        await delay();
        assert.equal(await run("!document.querySelector(':popover-open') && memoryOverlay.offsetWidth>0"),true);
        await run(`for (let i=0;i<2;i++) {document.getElementById('view-picker').click();document.getElementById('low-power').click()}`);
        assert.equal(await run("memoryOverlay.offsetWidth>0 && document.getElementById('memory-search').value==='散步'"),true);
        assert.equal(await run(`(() => {
          const search=document.getElementById('memory-search');
          search.value='no-match-869';search.dispatchEvent(new Event('input'));
          const empty=!document.getElementById('memory-no-match').hidden;
          document.getElementById('memory-reset').click();
          document.querySelector('#memory-filters [data-category="preference"]').click();
          const detail=memoryList.querySelector('details');
          detail.querySelector('summary').click();
          return empty && detail.open && detail.querySelector('details')!==null && !!detail.querySelector('.memory-delete');
        })()`),true,'filter, reset and expand memory with scope controls');
      }
      if (id === 'knowledge') {
        assert.equal(await run(`(() => {
          const doc=document.querySelector('#companion-page iframe').contentDocument;
          doc.getElementById('library-note').click();
          doc.getElementById('note-content').value='笔记草稿';
          doc.getElementById('library-import').click();
          return doc.getElementById('note-form').hidden && !doc.getElementById('library-destination').hidden &&
            doc.getElementById('library-access').getClientRects().length>0;
        })()`),true,'the destination and privacy hint are shown before import');
      }
    }
    await run(`document.querySelector('.moment-comment-toggle').click();
      var replyDraft=document.querySelector('.moment-reply-form textarea');
      replyDraft.value='评论草稿';replyDraft.dispatchEvent(new Event('input'));
      assistantButton.click();dayDoc.querySelector('[data-section=calendar]').click();`);
    await delay();
    assert.equal(await run("lifeTitleInput.value"),'稍后填写');
    await run("lifeTitleInput.value='';document.getElementById('agenda-new').click();openSettings('data');knowledgeButton.click()");
    await delay();
    assert.equal(await run("document.querySelector('#companion-page iframe').contentDocument.getElementById('note-content').value"),'笔记草稿');
    await run("momentsButton.click()");
    await delay();
    assert.equal(await run("document.querySelector('.moment-reply-form:not([hidden]) textarea').value"),'评论草稿');
    await run("document.getElementById('folio-back').click()");
    assert.equal(await run('messageInput.value'),'聊天草稿');
    await run("messageInput.value='';chatConfig.appearance=window.originalAppearance;maiAppearance.apply({theme:'light'})");
    window.setContentSize(1180,820);
    const brokenReply = '{"reply":"我在。","memories":["private-metadata"],"mind":';
    await run(`loadHistory([{role:'assistant',content:${JSON.stringify(brokenReply)}},{role:'user',content:${JSON.stringify(brokenReply)}}]);`);
    assert.deepEqual(await run(`Array.from(document.querySelectorAll('.bubble')).map(el => el.textContent)`), ['我在。', brokenReply]);
    assert.equal(await run(`document.querySelector('.sidebar-account') === null && !document.getElementById('voice-call-button') && !document.getElementById('voice-call-overlay') && !document.getElementById('voice-input-button') && !document.getElementById('settings-panel-voice') && document.getElementById('settings-overlay').contains(document.getElementById('user-avatar-button'))`),true);
    await run(`window.maiAppearance.apply({theme:'light'}); loadHistory([
      {role:'user',content:'今天有一点累。',createdAt:'2026-10-21T12:14:00Z'},
      {role:'assistant',content:'辛苦了，学弟。\\n先休息一下吧，今天想和我聊些什么？',createdAt:'2026-10-21T12:15:00Z'},
      {role:'user',content:'陪我待一会儿就好。',createdAt:'2026-10-21T12:16:00Z'},
      {role:'assistant',content:'嗯，我在。',createdAt:'2026-10-21T12:16:30Z'}]);`);
    const screenshots = [];
    const checks = [];
    const contrast = [];
    async function capture(name) {
      await delay(); await run(`new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))`); await delay(120); const file = path.join(output, `${name}.png`);
      fs.writeFileSync(file, (await window.webContents.capturePage()).toPNG()); screenshots.push(file);
    }
    async function geometry(mode, width, height) {
      window.setContentSize(width, height); await delay();
      const result = await run(`(() => {
        const input = document.getElementById('composer').getBoundingClientRect();
        const messages = document.getElementById('messages');
        const sidebar = document.querySelector('.chat-header').getBoundingClientRect();
        return {mode:${JSON.stringify(mode)},width:innerWidth,height:innerHeight,
          composerVisible:input.top>=0 && input.bottom<=innerHeight && input.width>250,
          noHorizontalOverflow:messages.scrollWidth<=messages.clientWidth+1 && document.documentElement.scrollWidth<=innerWidth,
          bottomGap:innerHeight-input.bottom, sidebarWidth:sidebar.width, inputTop:input.top, messageHeight:messages.clientHeight};
      })()`);
      assert.ok(result.bottomGap >= 12, JSON.stringify(result)); assert.ok(result.composerVisible, JSON.stringify(result)); assert.ok(result.noHorizontalOverflow, JSON.stringify(result));
      assert.ok(result.messageHeight > 180, JSON.stringify(result)); checks.push(result);
    }
    async function checkContrast(selectors) {
      const ratios = await run(`(${function (selectors) {
        // Chromium serializes color-mix as color(srgb ...), not always rgb(0..255).
        const context = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
        const rgba = value => {
          context.clearRect(0,0,1,1); context.fillStyle = value; context.fillRect(0,0,1,1);
          const pixel = [...context.getImageData(0,0,1,1).data];
          return [...pixel.slice(0,3),pixel[3]/255];
        };
        const blend = (front, back) => front.slice(0,3).map((v,i) => v*(front[3]??1)+back[i]*(1-(front[3]??1)));
        function background(node) {
          if (!node) return [255,255,255];
          return blend(rgba(getComputedStyle(node).backgroundColor),background(node.parentElement));
        }
        const luminance = rgb => rgb.map(v => v/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((sum,v,i)=>sum+v*[.2126,.7152,.0722][i],0);
        return selectors.map(selector => {
          const el = document.querySelector(selector); if (!el || !el.getClientRects().length) return {selector,skipped:true};
          const bg=background(el), fg=blend(rgba(getComputedStyle(el).color),bg);
          const a=luminance(bg),b=luminance(fg);
          return {selector,ratio:(Math.max(a,b)+.05)/(Math.min(a,b)+.05)};
        });
      }.toString()})(${JSON.stringify(selectors)})`);
      for (const result of ratios) if (!result.skipped) assert.ok(result.ratio >= 4.5, JSON.stringify(result));
      contrast.push(...ratios);
    }
    for (const size of [[900,640],[1180,820],[1440,900]]) { await geometry('chat',...size); await capture(`chat-${size[0]}`); }
    await checkContrast(['.message--user .bubble','.message--assistant .bubble','.message-time','#send-button']);
    await run(`document.getElementById('companion-inspector-toggle').click()`); await delay();
    assert.equal(await run(`document.getElementById('companion-context').contains(document.activeElement)`),true);
    await run("maiAppearance.apply({theme:'dark',uiScale:110});maiUiTest.schedule(dayItems)"); await delay();
    const inspector = ['#context-today-list strong','#context-today-list small','.context-section__heading span','#context-open-schedule','#context-open-plans'];
    await checkContrast(inspector);
    assert.ok(contrast.slice(-inspector.length).every(item => !item.skipped));
    assert.equal(await run(`[contextOpenPlans,contextOpenSchedule].every(b=>b.offsetHeight>=32) &&
      parseFloat(getComputedStyle(contextTodayList.querySelector('small')).fontSize)>=13`),true);
    await run("maiUiTest.schedule([]);maiAppearance.apply({theme:'light',uiScale:100})");
    await run(`document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}))`); await delay();
    assert.equal(await run(`document.activeElement.id`),'companion-inspector-toggle');
    window.setContentSize(760,680);
    for (const [theme,uiScale] of [['light',90],['dark',110]]) {
      await run(`maiAppearance.apply({theme:'${theme}',uiScale:${uiScale}});loadHistory([{role:'assistant',content:'这是一条阅读排版测试消息。'.repeat(60)}])`);
      const reading=await run(`(()=>{
        const bubble=document.querySelector('.message--assistant .bubble'), style=getComputedStyle(bubble);
        return {size:parseFloat(style.fontSize),line:parseFloat(style.lineHeight),width:bubble.getBoundingClientRect().width,overflow:messagesElement.scrollWidth>messagesElement.clientWidth};
      })()`);
      assert.ok(Math.abs(reading.size-16*uiScale/100)<.01 && Math.abs(reading.line-reading.size*1.75)<.05);
      assert.ok(!reading.overflow && reading.width<=36*reading.size+1);
    }
    await run("maiAppearance.apply({theme:'light'})");
    window.setContentSize(1440,900); await delay();
    // Long history uses one batch and never replays entry animations on hydration.
    await run(`loadHistory(Array.from({length:500},(_,i)=>({role:i%2?'assistant':'user',content:'合成历史 '+i+'：保留阅读位置，测试长内容。'.repeat(4)})))`);
    async function checkWindow(first, last) {
      await delay(100);
      const indexes = await run("Array.from(messagesElement.querySelectorAll('[data-history-index]'), row => Number(row.dataset.historyIndex))");
      assert.equal(indexes.length, 96);
      assert.equal(indexes[0], first);
      assert.equal(indexes.at(-1), last);
    }
    await checkWindow(404, 499);
    assert.equal(await run(`document.querySelectorAll('.message--new').length`),0);
    await run(`messagesElement.scrollTop=240; messagesElement.dispatchEvent(new Event('scroll'));`);
    await run(`addMessage('assistant','阅读期间到达的新消息');`); await delay();
    await checkWindow(0, 95);
    assert.equal(await run(`messagesElement.scrollTop`),240);
    assert.equal(await run(`document.getElementById('scroll-latest').hidden`),false);
    await run(`document.getElementById('scroll-latest').click()`); await delay();
    assert.equal(await run(`document.getElementById('scroll-latest').hidden`),true);
    await checkWindow(404, 499);
    await run(`window.testScrollState = {activeSessionId:activeChatSessionId(), sessions:[], messages:conversation.slice()};
      window.testHistory = Array.from({length:160},(_,i)=>({role:'user',content:'会话位置 '+i}));
      projectChatState({...testScrollState,messages:testHistory});`);
    await delay(100);
    await run(`messagesElement.scrollTop=320;messagesElement.dispatchEvent(new Event('scroll'));
      openHistory();closeHistory();
      projectChatState({...testScrollState,messages:testHistory});`); await delay();
    await delay(100);
    assert.equal(await run('messagesElement.scrollTop'),320);
    await run('projectChatState(testScrollState)');
    await run(`loadHistory(['2026-10-01T10:00:00','2026-10-01T10:02:00','2026-10-01T10:32:00'].map((createdAt,i)=>({role:'assistant',content:'时间分组 '+i,createdAt})))`);
    assert.equal(await run("messagesElement.querySelectorAll('.message--grouped').length"),1);
    assert.equal(await run("messagesElement.querySelector('.message--grouped').tabIndex"),0);
    // Modal focus, rapid open/close and Escape close exactly one layer.
    await run(`for(let i=0;i<12;i++){document.getElementById('settings-button').click();document.getElementById('close-settings').click()} document.getElementById('settings-button').click()`); await delay();
    assert.equal(await run(`document.getElementById('settings-overlay').contains(document.activeElement)`),true);
    await capture('settings-light');
    // Exercise the real settings bindings with an isolated persistence fixture.
    for (const section of ['appearance','companion','data','diagnostics']) {
      await run(`document.querySelector('[data-settings-section="${section}"]').click()`);
      assert.equal(await run(`document.querySelectorAll('.settings-panel:not([hidden])').length`),1);
      assert.equal(await run(`document.getElementById('settings-panel-${section}').getBoundingClientRect().width>100`),true);
    }
    assert.equal(await run("!!document.querySelector('#personality,#custom-prompt,#model-provider,#api-key,[data-mode-tab]')"),false);
    await run("maiSettingsView.select('data');document.querySelector('#work-archive summary').click()");
    await delay();
    await run("document.querySelector('#work-archive-content details summary').click(); document.querySelector('#work-archive-content details details summary').click()");
    await delay();
    assert.match(await run("document.getElementById('work-archive-content').textContent"), /文件操作反馈/);
    assert.equal(await run("document.querySelectorAll('#work-archive-content button, #work-archive-content a').length"),0);
    await capture('read-only-archive');
    await run("maiSettingsView.select('appearance')");
    const key = keyCode => {
      for (const type of ['keyDown', 'keyUp']) window.webContents.sendInputEvent({type, keyCode});
    };
    for (const [theme,width] of [['light',1180],['dark',760]]) {
      window.setContentSize(width,820);
      await run(`maiAppearance.apply({theme:'${theme}'});appearanceThemeInput.focus();appearanceThemeInput.showPicker()`);
      await delay();
      assert.equal(await run(`appearanceThemeInput.matches(':open') && [...settingsOverlay.querySelectorAll('select')].every(el=>getComputedStyle(el).appearance==='base-select')`),true);
      await capture('settings-picker-'+theme);
      key('Escape'); await delay();
      assert.equal(await run(`!appearanceThemeInput.matches(':open') && settingsOverlay.offsetWidth>0`),true);
    }
    await run(`appearanceThemeInput.focus();appearanceThemeInput.showPicker()`);
    key('Home'); key('Enter'); await delay();
    assert.equal(await run(`appearanceThemeInput.value==='auto' && !appearanceThemeInput.matches(':open')`),true);
    await run(`maiAppearance.apply({theme:'light'})`);
    window.setContentSize(1180,820);
    await run(`window.maiSettingsView.select('companion');weatherEnabledInput.click();weatherCityInput.value='横滨';weatherCityInput.dispatchEvent(new Event('input',{bubbles:true}));window.maiSettingsView.select('appearance');`);
    assert.equal(await run(`weatherCityInput.value`),'横滨');
    await run(`closeSettings();openSettings('companion')`); await delay();
    assert.equal(await run(`weatherCityInput.value`),'横滨');
    await run(`window.maiUiTest.failNextSave();saveSettings()`);
    assert.equal(await run(`weatherCityInput.value`),'横滨');
    assert.equal(await run(`window.maiSettingsView.isDirty() && settingsStatus.classList.contains('settings-status--error')`),true);
    await run(`saveSettings()`);
    assert.equal(await run(`window.maiSettingsView.isDirty()`),false);
    assert.equal(await run(`window.maiUiTest.savedConfig().weatherCity`),'横滨');
    await run(`
      window.maiSettingsView.select('companion');
      const morning=document.getElementById('morning-time');
      morning.value='07:35'; morning.dispatchEvent(new Event('input',{bubbles:true}));
      maiUiTest.failNextDailySave();saveSettings()
    `);
    assert.equal(await run(`maiSettingsView.isDirty() && settingsStatus.textContent.includes('常规设置已保存') &&
      document.getElementById('morning-time').value==='07:35'`),true,'secondary save failure retains draft');
    await run("saveSettings()");
    assert.equal(await run("maiPet.getAssistantState().then(state=>state.settings.morningTime)"),'07:35');
    await run(`window.maiSettingsView.select('appearance');appearanceThemeInput.value='dark';appearanceThemeInput.dispatchEvent(new Event('change',{bubbles:true}));closeSettings()`);
    assert.equal(await run(`document.documentElement.dataset.maiTheme`),'auto');
    await run(`openSettings('appearance');document.getElementById('discard-settings').click()`);
    assert.equal(await run(`appearanceThemeInput.value`),'auto');
    for (const [width,height] of [[900,640],[760,680],[1180,820]]) {
      window.setContentSize(width,height); await delay();
      assert.equal(await run(`(()=>{const r=settingsOverlay.getBoundingClientRect();return r.left===0&&r.top===0&&r.right===innerWidth&&r.bottom===innerHeight&&settingsOverlay.contains(document.elementFromPoint(12,12))})()`),true);
      assert.equal(await run(`(()=>{const r=saveSettingsButton.getBoundingClientRect();return r.width>0&&r.bottom<=innerHeight&&r.left>=0&&document.documentElement.scrollWidth<=innerWidth})()`),true);
      await capture(`settings-product-${width}`);
    }
    await run(`closeSettings()`); window.setContentSize(760,680); await delay();
    assert.equal(await run(`document.querySelector('.chat-header').getClientRects().length`),0);
    await run(`workspaceSidebarToggle.click()`); await delay();
    assert.equal(await run(`document.getElementById('memories-button').getBoundingClientRect().width>0 && !document.getElementById('memories-button').closest('[inert]')`),true);
    assert.equal(await run(`getComputedStyle(document.getElementById('memories-button'),'::after').display!=='none' && settingsButton.getBoundingClientRect().bottom<=innerHeight`),true);
    await capture('chat-narrow-navigation');
    await run(`document.getElementById('memories-button').click()`); await delay();
    assert.equal(await run(`chatApp.classList.contains('small-sidebar-open')`),false);
    assert.equal(await run(`sharedLifeOverlay.contains(document.activeElement) && !document.getElementById('memory-letters').closest('[hidden]')`),true);
    await run(`document.getElementById('close-shared-life').click()`); window.setContentSize(1180,820); await delay();
    await run(`closeSettings();chatConfig.configured=false;showWelcomeMessage();document.getElementById('welcome-diagnostics').click()`); await delay();
    assert.equal(await run(`document.getElementById('settings-panel-diagnostics').hidden`),false);
    await capture('missing-model-diagnostics');
    await run(`chatConfig.configured=true;closeSettings();loadHistory([]);window.maiUiTest.failNextChat();messageInput.value='发送失败保留的文本';sendMessage()`);
    assert.equal(await run(`messageInput.value`),'发送失败保留的文本');
    assert.equal(await run(`!!document.querySelector('#notice .notice-recover')`),true);
    assert.equal(await run(`document.querySelectorAll('.message--pending').length`),0);
    await capture('chat-recovery');
    await run(`hideNotice();messageInput.value='';resizeInput();loadHistory([{role:'user',content:'今天有一点累。'},{role:'assistant',content:'辛苦了，先休息一下吧。'}]);closeSettings();settingsButton.click();window.maiSettingsView.select('appearance')`); await delay();
    assert.equal(await run(`!!document.getElementById('choose-custom-wallpaper') && !!document.getElementById('clear-custom-wallpaper') && document.querySelectorAll('#wallpaper-grid .wallpaper-option').length === chatConfig.wallpapers.length`),true);
    await run(`document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}))`); await delay();
    assert.equal(await run(`document.querySelector('.chat-app').inert`),false);
    assert.equal(await run(`document.activeElement.id`),'settings-button');
    await run(`document.getElementById('mai-avatar-button').click()`); await delay();
    assert.equal(await run(`document.getElementById('avatar-picker-overlay').contains(document.activeElement) && !!document.getElementById('choose-custom-avatar') && !!document.getElementById('clear-custom-avatar')`),true);
    assert.equal(await run(`document.querySelectorAll('.avatar-option').length`),0);
    await capture('avatar-picker');
    await run(`document.getElementById('close-avatar-picker').click()`); await delay();
    await run("chatConfig.appearance=maiAppearance.apply({theme:'dark'});");
    // Exercise production filtering and cursor lookup against two synthetic segments only.
    timeline.sessions = [
      { id: 'older', messages: [
        { id: 'older-question', role: 'user', content: '周末去海边吗？', createdAt: '2026-10-20T09:15:00' },
        { id: 'older-reply', role: 'assistant', content: '好啊，那天我带相机。', createdAt: '2026-10-20T09:15:01' }
      ] },
      { id: 'preview', messages: [
        // Legacy imports can reuse a message ID in another segment.
        { id: 'older-question', role: 'user', content: '海边的风好大。', createdAt: '2026-10-21T12:14:00' },
        { id: 'newest', role: 'assistant', content: '外套带了吗？小心着凉。', createdAt: '2026-10-21T12:15:00' }
      ] }
    ];
    await run("window.byId=id=>document.getElementById(id);readChatState().then(applyChatState)");
    assert.equal(await run("messagesElement.querySelectorAll('.letter-day').length"),2);
    assert.equal(await run("messagesElement.querySelectorAll('.letter-actions').length"),4);
    await capture('chat-dark');
    const openMenu = () => run(`messagesElement.querySelector('[data-message-id="older-question"]').dispatchEvent(
      new MouseEvent('contextmenu',{bubbles:true,cancelable:true,clientX:700,clientY:250}))`);
    for (const label of ['收藏','取消收藏','收藏']) {
      await openMenu();
      assert.equal(await run("document.activeElement.id"),'letter-star');
      assert.equal(await run("byId('letter-star').textContent"),label);
      await run("byId('letter-star').click()");
    }
    await openMenu();
    await run("document.querySelector('#letter-menu [data-reaction]').click()");
    assert.equal(await run("messagesElement.querySelector('.letter-actions').textContent"),'★ ❤️');
    assert.equal(await run(`messagesElement.querySelector('[data-session-id="preview"][data-message-id="older-question"] .letter-actions').textContent`),'···');
    assert.equal(await run("localStorage.getItem('mai.letters.v1').includes('周末去海边吗')"),false);
    await openMenu();
    const items = ['#letter-reply','#letter-star','#letter-copy','#letter-delete'];
    assert.ok(await run(`Array.from(document.querySelectorAll('#letter-menu > button')).every(node=>
      node.offsetHeight>=32 && node.scrollWidth<=node.clientWidth && node.offsetWidth===byId('letter-star').offsetWidth)`));
    window.webContents.sendInputEvent({type:'mouseMove',x:1000,y:50});
    await delay();
    await checkContrast(items);
    assert.ok(contrast.slice(-items.length).every(item => !item.skipped));
    await capture('message-menu-dark');
    for (const selector of items) {
      const point = await run(`(()=>{const r=document.querySelector('${selector}').getBoundingClientRect();return {x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2)}})()`);
      window.webContents.sendInputEvent({type:'mouseMove',...point});
      await delay();
      assert.equal(await run(`document.querySelector('${selector}').matches(':hover')`),true);
      await checkContrast([selector]);
    }
    await run("messageInput.value='草稿';byId('letter-reply').click()");
    await delay();
    assert.ok(await run("byId('quoting').textContent.includes('周末去海边吗') && document.activeElement===messageInput && messageInput.value==='草稿'"));
    await run("byId('quoting').querySelector('button').click();workspaceSidebarToggle.click()");
    await delay();
    await run("byId('session-more').click()");
    await delay();
    assert.equal(await run("document.activeElement.id"),'history-button');
    assert.ok(await run(`(() => {
      const menu=byId('session-options').getBoundingClientRect();
      const trigger=byId('session-more').getBoundingClientRect();
      return menu.top>=trigger.bottom && menu.right<=innerWidth && menu.left<trigger.right && menu.right>=trigger.left;
    })()`));
    await capture('session-more-dark');
    await run("byId('saved-letters').click()");
    await delay();
    assert.ok(await run(`historyList.querySelectorAll('.letter-result').length===1 && historyList.textContent.includes('周末去海边吗') &&
      document.activeElement===keywordInput && favoritesFilter.getAttribute('aria-pressed')==='true'`));
    await run("favoritesFilter.click();keywordInput.value='海边';letterSearch.requestSubmit()");
    await delay();
    assert.equal(await run("historyList.querySelectorAll('.letter-result').length"),2);
    await run("filterDates.click();startInput.value=endInput.value='2026-10-20';letterSearch.requestSubmit()");
    await delay();
    assert.equal(await run("historyList.querySelectorAll('.letter-result').length"),1);
    await checkContrast(['#letter-keyword','#letter-search [type=submit]','.letter-result small','.letter-result span','#only-favorites']);
    await capture('history-search-dark');
    await run("historyList.querySelector('.letter-result button').click()");
    await delay();
    assert.ok(await run(`historyList.querySelectorAll('.letter-result').length===4 && !!document.activeElement.closest('.located') &&
      activeChatSessionId()==='preview' && messageInput.value==='草稿'`));
    await run("closeHistoryButton.click();workspaceSidebarToggle.click()");
    await delay();
    assert.ok(await run("activeSessionTitle.checkVisibility() && !byId('session-more').getClientRects().length"));
    // A reply may complete behind search. The search text, keyboard focus and unsent draft survive.
    await run("messageInput.value='好啊';window.sending=sendMessage();messageInput.value='下一句';workspaceSearchButton.click()");
    await delay(80);
    await run("keywordInput.value='海边';letterSearch.requestSubmit();window.sending");
    await delay();
    assert.ok(await run(`document.activeElement===keywordInput && keywordInput.value==='海边' && messageInput.value==='下一句' &&
      historyList.querySelectorAll('.letter-result').length===2 && !chatTurnCoordinator.getState().busy`));
    await run("closeHistoryButton.click();messageInput.value=''");
    // Exercise confirmation only on the in-memory fixture and restore the native dialog immediately.
    await run(`(async()=>{
      const original=window.confirm;
      try {
        window.confirm=()=>false;
        await removeRecords({sessionId:'older',messageId:'older-reply'},'删除这条消息');
      } finally { window.confirm=original; }
    })()`);
    assert.equal(timeline.sessions[0].messages.length,2);
    await run(`(async()=>{
      const original=window.confirm;
      try {
        window.confirm=()=>true;
        await removeRecords({sessionId:'older',messageId:'older-reply'},'删除这条消息');
      } finally { window.confirm=original; }
    })()`);
    assert.deepEqual(timeline.sessions[0].messages.map(message=>message.id),['older-question']);
    assert.equal(await run("messagesElement.querySelectorAll('.letter-actions').length"),3);
    await run("void openInputDialog({title:'修正记忆',description:'修改这条记录的内容。',fields:[{name:'text',label:'内容',value:'喜欢看电影'}]})");
    await delay();
    assert.equal(await run("byId('input-dialog-title').offsetWidth > 0"),true);
    await checkContrast(['#input-dialog-title','#input-dialog-description','.input-dialog-field','#input-dialog-cancel','#input-dialog-submit']);
    await run("byId('input-dialog-cancel').click()");
    await delay();
    await checkContrast(['.message--user .bubble','.message--assistant .bubble','.message-time','#send-button']);
    for (const [button,overlay,close] of [['settings-button','settings-overlay','close-settings'],['memory-button','memory-overlay','close-memory'],['plans','shared-life-overlay','close-shared-life'],['calendar','life-overlay','close-life'],['moments-button','moments-overlay','close-moments'],['workspace-search-button','history-sidebar','close-history']]) {
      if (button==='memory-button') await run("openSettings('data');memoryButton.click()");
      else if (button==='plans' || button==='calendar') {
        await run(`assistantButton.click();dayDoc.querySelector('[data-section=${button}]').click()`);
      } else await run(`document.getElementById('${button}').click()`);
      await delay();
      assert.equal(await run(`document.getElementById('${overlay}').contains(document.activeElement)`),true,overlay);
      assert.equal(await run(`document.documentElement.dataset.maiTheme`),'dark');
      if (overlay === 'life-overlay') {
        await run("document.getElementById('agenda-info').click()");
        await delay(250);
        await checkContrast(['#mind-mood','#life-now','#weather-summary']);
        assert.ok(await run("!document.querySelector('#intimacy-value,.mind-meter') && byId('life-now').textContent===sharedLifeState.world.currentLabel"));
        assert.equal(await run(`(() => {
          const el=document.getElementById('refresh-weather'), range=document.createRange();
          range.selectNodeContents(el);
          return range.getClientRects().length===1 && range.getBoundingClientRect().bottom<=el.getBoundingClientRect().bottom;
        })()`),true,'weather action fits its label');
      }
      if (overlay === 'moments-overlay') {
        assert.equal(await run(`Boolean(momentsButton.closest('[inert]'))`), false);
        await checkContrast(['.moment-author time','.moment-comment time','.moment-comment p']);
        assert.equal(await run("parseFloat(getComputedStyle(document.querySelector('.moment-comment time')).fontSize)>=11.5"),true);

        assert.equal(await run(`document.querySelector('.moment-comment--assistant span')?.textContent`),'当然买了，不过要看你什么时候来陪我一起吃。你今晚有空吗？');
        assert.equal(await run(`document.getElementById('moments-list').textContent.includes('"action"')`),false);
      }
      if (overlay === 'shared-life-overlay') {
        await run("sharedPrimary.click()");
        assert.equal(await run("document.activeElement.closest('#projects-editor') !== null && !chatApp.inert"),true,'+ starts editing inline');
        await run("projectsTab.focus();projectsTab.dispatchEvent(new KeyboardEvent('keydown',{key:'End',bubbles:true}))");
        assert.equal(await run("document.activeElement.id"),'habits-tab');
        assert.equal(await run("habitsTab.getAttribute('aria-selected')"),'true');
        await run("openSettings('data');document.getElementById('management-button').click()");
        await delay();
        await run("reviewTab.focus();reviewTab.dispatchEvent(new KeyboardEvent('keydown',{key:'End',bubbles:true}))");
        assert.equal(await run("document.activeElement.id"),'maintenance-tab');
        assert.equal(await run("maintenanceTab.getAttribute('aria-selected')"),'true');
        await run("selectSharedLifeTab('projects')");
        assert.equal(await run("digestsPanel.contains(rebuildSharedLifeButton)"),true);
        for (const selector of ['#timeline-list .hub-item','#people-list .hub-item','#digests-list .hub-item','#projects-list .hub-item','#habits-list .hub-item','#review-list .hub-item','.episode-item','.topic-item']) {
          assert.equal(await run(`document.querySelectorAll(${JSON.stringify(selector)}).length`),1,selector);
        }
        assert.equal(await run(`document.querySelectorAll('.memory-correction-actions button').length`),4);
        assert.equal(await run(`!document.getElementById('projects-panel').classList.contains('shared-life-panel--hidden')`),true);
        await run("selectSharedLifeTab('episodes')");
        await delay();
        await capture('memory-album');
        assert.equal(await run("episodesList.querySelectorAll('h3').length"), 1);
        assert.equal(await run("['dawn','day','dusk','night'].includes(document.documentElement.dataset.scene)"), true);
        assert.equal(await run("albumQuery.value='unmatched-57321';albumQuery.dispatchEvent(new Event('input'));episodesList.children.length"), 0);
        assert.equal(await run("albumQuery.value='';albumQuery.dispatchEvent(new Event('input'));episodesList.querySelectorAll('article').length"), 1);
        await run("importantOnly.click()");
        assert.equal(await run("episodesList.querySelectorAll('article').length === Number(Boolean(sharedLifeState.episodes[0].pinned))"), true);
        await run("importantOnly.click()");
        await run(`document.getElementById('timeline-tab').click()`);
        assert.equal(await run(`!!document.getElementById('world-activity').textContent && !document.getElementById('timeline-panel').classList.contains('shared-life-panel--hidden')`),true);
      }
      await capture(`${overlay}-dark`);
      await run(`document.getElementById('${close}').click()`); await delay();
    }
    // Font/density settings at the minimum viewport, with a synthetic high-contrast wallpaper.
    await run(`window.maiAppearance.apply({theme:'light',uiScale:110,chatDensity:'relaxed',glassIntensity:'clear',transparency:58});document.getElementById('wallpaper-layer').style.backgroundImage='repeating-linear-gradient(45deg, black 0 20px, white 20px 40px)'`);
    await geometry('chat-large-text-wallpaper',900,640);
    await checkContrast(['.message--assistant .bubble','.message-time','#send-button']);
    await capture('chat-wallpaper-scale110');
    for (const motion of ['off','reduced']) {
      await run(`window.maiAppearance.apply({theme:'light',motion:'${motion}'});addMessage('assistant','动效偏好检查')`);
      assert.equal(await run(`getComputedStyle(document.querySelector('.message--new')).animationName`),'none');
    }
    // OS preference wins even if full was selected.
    await window.webContents.debugger.attach('1.3');
    await window.webContents.debugger.sendCommand('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
    await run(`window.maiAppearance.apply({theme:'light',motion:'full'})`);
    assert.equal(await run(`getComputedStyle(document.querySelector('.message--new')).animationName`),'none');
    window.webContents.debugger.detach();
    // Validate the new controls in the real Renderer. The model stays mocked in this suite.
    await run("window.byId=id=>document.getElementById(id);byId('active-session-title').click();byId('temporary-open').click()");
    assert.equal(await run("byId('temporary-chat').open"), true);
    await run("byId('temporary-chat').querySelector('textarea').value='临时草稿';byId('temporary-end').click()");
    await delay(80);
    assert.equal(await run("byId('temporary-chat').querySelector('textarea').value"), '');
    assert.deepEqual(await run("Array.from(document.querySelectorAll('#view-options button'), b=>b.id)"), ['plain-chat','visit-mai','low-power']);
    await run("messageInput.value='浮光草稿';byId('view-picker').click();byId('visit-mai').click();byId('mai-places').click()");
    assert.equal(await run("byId('visit-mai').getAttribute('aria-pressed') === 'true'"),true);
    assert.equal(await run("byId('mai-landscapes').matches(':popover-open') && byId('mai-landscapes').children.length"),16);
    await run("document.querySelector('[data-scene=desk]').click();byId('mai-light').click();byId('mai-motion').click()");
    assert.equal(await run("byId('mai-location').textContent"),'午后书桌');
    assert.equal(await run("byId('mai-art').querySelector('video')"),null);
    await run("byId('mai-hide').click();byId('mai-room').click();byId('leave-mai').click()");
    assert.equal(await run("byId('mai-room').hidden && messageInput.value"),'浮光草稿');
    assert.equal(await run("byId('plain-chat').getAttribute('aria-pressed') === 'true'"),true);
    await run("byId('plain-chat').click()");
    await run("byId('active-session-title').click();byId('mark-place').click()");
    await delay(1000);
    assert.ok(await run("!notice.classList.contains('notice--hidden') && notice.textContent.includes('已标记当前可见的第一条消息')"));
    await delay(1150);
    assert.ok(await run("notice.classList.contains('notice--hidden')"));
    await run("byId('active-session-title').click();byId('unmark-place').click()");
    await run("showNotice('请检查连接',true)");
    await delay(2150);
    assert.ok(await run("!notice.classList.contains('notice--hidden') && notice.textContent === '请检查连接'"));
    await run("hideNotice()");
    await run("byId('view-picker').click();byId('low-power').click();messageInput.value='原有草稿';messageInput.setSelectionRange(1,3);maiLiving.open('station')");
    await delay(180);
    assert.equal(await run("document.querySelectorAll('video.living-clip').length"),0);
    await run("byId('scene-more').click();byId('place-favorite').click();byId('scene-pause').click();byId('scene-hide').click()");
    assert.equal(await run("byId('quiet-room').classList.contains('only-landscape')"),true);
    await run("byId('quiet-room').click();document.querySelector('[data-switch]').click()");
    assert.deepEqual(await run("Array.from(byId('room-choices').querySelectorAll('section'), s => s.getAttribute('aria-label'))"), ['我的收藏','四季风景','日常生活']);
    assert.equal(await run("byId('room-choices').querySelectorAll('button').length"), 17);
    assert.equal(await run("byId('room-choices').querySelector('section [data-current]').dataset.key"), 'station');
    await run("byId('quiet-room').dispatchEvent(new Event('cancel',{cancelable:true}))");
    assert.ok(await run("byId('room-choices').hidden && byId('quiet-room').open"));
    await run("byId('quiet-room').querySelector('[data-talk]').click()");
    assert.equal(await run("messageInput.value"),'原有草稿');
    assert.equal(await run("byId('place-chip').textContent.includes('樱花车站')"),true);
    assert.equal(await run("maiComfort.takePlace()"),'');
    await run("maiComfort.offerPlace('樱花车站');byId('place-chip').click()");
    assert.equal(await run("maiComfort.takePlace()"),'樱花车站');
    assert.equal(await run("maiComfort.takePlace()"),'');
    await run("byId('low-power').click()");
    // Preserve the standalone windows previously covered by smoke-light-theme-ui.
    for (const [page,width,height,selector] of [['assistant',1180,820,'.feature-card'],['timer',520,700,'.countdown-card']]) {
      const auxiliary = new BrowserWindow({width,height,useContentSize:true,show:false,webPreferences:{preload:path.join(__dirname,'mock-preload.js'),contextIsolation:true,sandbox:true,backgroundThrottling:false}});
      auxiliary.webContents.on('console-message', (_e,level,message) => { if(level>=3) errors.push(message); });
      auxiliary.showInactive();
      await auxiliary.loadFile(path.join(__dirname, `../src/renderer/${page}.html`)); await delay(600);
      const visible = await auxiliary.webContents.executeJavaScript(`(() => { const el=document.querySelector(${JSON.stringify(selector)}); return !!el && el.getBoundingClientRect().width>0 && document.documentElement.scrollWidth<=innerWidth; })()`);
      assert.equal(visible,true,page);
      for (const theme of ['light','dark']) {
        const readable = await auxiliary.webContents.executeJavaScript(`(() => {
          maiAppearance.apply({theme:'${theme}',uiScale:90});
          const el=document.querySelector('${page==='timer'?'.footnote':'.card-label'}');
          return getComputedStyle(el).fontFamily.includes('Microsoft YaHei UI') && parseFloat(getComputedStyle(el).fontSize)>=11.5;
        })()`);
        assert.equal(readable,true,page+' captions in '+theme);
      }
      await auxiliary.webContents.executeJavaScript("maiAppearance.apply({theme:'light'})");

      const file=path.join(output,`${page}.png`); fs.writeFileSync(file,(await auxiliary.webContents.capturePage()).toPNG()); screenshots.push(file);
      auxiliary.destroy();
    }
    assert.deepEqual(errors, []);
    const report = { ok:true, userDataIsolated:true, checks, contrast, screenshots, longHistory:500, focusAndRapidToggle:true, reducedMotion:true,
      settingsCategories:true, draftAcrossCategoriesAndReopen:true, saveFailureRetainsDraft:true, savedFixtureVerified:true,
      appearancePreviewReverted:true, saveFooterVisible:true, narrowNavigation:true, missingModelRecovery:true, failedChatDraftRecovered:true, errors };
    fs.writeFileSync(path.join(output,'report.json'),JSON.stringify(report,null,2));
    console.log(JSON.stringify(report));
    window.destroy(); app.exit(0);
  }).catch(error => { console.error(error.stack); app.exit(1); });
}
