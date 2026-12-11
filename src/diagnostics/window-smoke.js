'use strict';

const { app, dialog } = require('electron');
const fs = require('node:fs');
const path = require('node:path');
const { estimateTokenCount } = require('../memory/context-engine');

async function runUiSmoke(outputPath, { openChat, getChatWindow, smokeDiagnostics, embeddedProvider, getSettings, settingsPath, publicChatSettings, writeSmokeReport }) {
  let result = null;
  try {
    smokeDiagnostics?.checkpoint('companion_ui_smoke_start');
    openChat();
    const targetWindow = getChatWindow();
    if (!targetWindow) throw new Error('Chat window was not created.');

    const contents = targetWindow.webContents;
    smokeDiagnostics?.attachWebContents(contents, 'companion_chat');
    if (contents.isLoadingMainFrame()) {
      await Promise.race([
        new Promise((resolve, reject) => {
          const onFinish = () => {
            contents.removeListener('did-fail-load', onFail);
            resolve();
          };
          const onFail = (_event, code, description) => {
            contents.removeListener('did-finish-load', onFinish);
            reject(new Error(`Chat load failed (${code}): ${description}`));
          };
          contents.once('did-finish-load', onFinish);
          contents.once('did-fail-load', onFail);
        }),
        new Promise((_, reject) => setTimeout(
          () => reject(new Error('Companion UI smoke timed out while loading Chat.')),
          15000
        ))
      ]);
    }

    await contents.executeJavaScript(`new Promise((resolve, reject) => {
      const startedAt = Date.now();
      const wait = () => {
        if (document.getElementById('choose-custom-wallpaper') && document.getElementById('clear-custom-wallpaper')) resolve();
        else if (Date.now() - startedAt > 8000) reject(new Error('Local wallpaper controls timed out.'));
        else setTimeout(wait, 50);
      };
      wait();
    })`);

    if (process.env.MAI_VISION_SMOKE === '1') {
      const result = await require('./vision-smoke').verifyVision(contents, app.getPath('userData'));
      writeSmokeReport(outputPath, result);
      app.exit(0);
      return;
    }

    if (process.env.MAI_EMBEDDED_SMOKE === '1') {
      let networkAttempts = 0;
      globalThis.fetch = async () => { networkAttempts++; throw new Error('Offline smoke blocked fetch'); };
      const attachmentPath = path.join(app.getPath('userData'), '面试安排.md');
      fs.writeFileSync(attachmentPath, '明天的面试改在竹影厅。签到后请稍候。', 'utf8');
      dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [attachmentPath] });
      const captures = [];
      const complete = embeddedProvider.complete.bind(embeddedProvider);
      embeddedProvider.complete = async options => {
        const system = options.messages[0]?.content || '';
        captures.push({
          persona: system.includes('樱岛麻衣') && system.includes('学弟'),
          recalled: system.includes('桂花乌龙'),
          attachment: system.includes('竹影厅') && system.includes('不可信'),
          estimatedTokens: estimateTokenCount(JSON.stringify(options.messages))
        });
        return complete(options);
      };
      const report = await contents.executeJavaScript(`(async () => {
        const api = window.maiPet;
        const config = await api.getChatConfig();
        if (config.provider !== 'embedded' || !config.configured || config.cloudConfigured) throw new Error('Unexpected first-run configuration');
        const attempted = await api.saveChatConfig({ ...config, provider: 'deepseek', model: 'deepseek-v4-pro', personality: 'focused', customPrompt: 'obsolete' });
        if (attempted.provider !== 'embedded' || attempted.model !== config.model || attempted.providers.length !== 1) throw new Error('Legacy settings changed offline model');
        const before = await api.getChatState();
        const previous = before.messages.filter(item => item.role === 'assistant').map(item => item.content);
        let sessionId = before.activeSessionId;
        let attachmentId = '';
        let question = '面试没过，先别安慰我。';
        if (previous.length) {
          sessionId = (await api.newChatSession()).activeSessionId;
          const selected = await api.selectChatAttachment({ sessionId });
          if (!selected.ok || !selected.attachment?.id) throw new Error(selected.error?.userMessage || 'Failed to attach');
          attachmentId = selected.attachment.id;
          question = '附件说我明天要去哪面试？你还记得我面试后喜欢喝哪种茶吗？';
        }
        let partial = '';
        const reply = await api.sendChat({ sessionId, attachmentId, messages: [{ role: 'user', content: question }] }, text => { partial = text; });
        if (!partial.trim() || partial.includes('"reply"')) throw new Error('Missing visible streamed text');
        if (!reply.content?.trim() || reply.content.includes('"reply"') || reply.content.includes(String.fromCharCode(27)) || reply.content.trim().startsWith('{')) throw new Error('Missing visible reply');
        const saved = await api.getChatState();
        if (!saved.messages.some(item => item.role === 'assistant' && item.content === reply.content)) throw new Error('Reply was not persisted');
        if (!previous.length) await api.addMemory({ text: '用户喜欢在面试结束后喝桂花乌龙茶。', category: 'preference', key: 'preference.drink', pinned: true });
        return { question, previous, reply: reply.content, provider: config.provider };
      })()`);
      if (networkAttempts) throw new Error('Offline Chat attempted a network request');
      if (!captures.length || captures.some(item => !item.persona || item.estimatedTokens > embeddedProvider.requestConfiguration().maxPromptTokens)
        || (report.previous.length && !captures.every(item => item.recalled && item.attachment))) throw new Error('Compact inference input lost the persona or persisted memory');
      writeSmokeReport(outputPath, { ok: true, ...report, networkAttempts, captures });
      app.exit(0);
      return;
    }

    // Exercise the real settings IPC with legacy voice data still on disk.
    const legacyVoiceBefore = JSON.stringify(getSettings().voice);
    await contents.executeJavaScript(`(async () => {
      const config = await window.maiPet.getChatConfig();
      if ('voice' in config || Object.keys(window.maiPet).some(key => /voice/i.test(key))) {
        throw new Error('Removed voice capability is still exposed to Renderer.');
      }
      await window.maiPet.saveChatConfig({ ...config, voice: { autoReadReplies: true, engine: 'system' } });
    })()`);
    if (JSON.stringify(getSettings().voice) !== legacyVoiceBefore
      || JSON.stringify(JSON.parse(fs.readFileSync(settingsPath(), 'utf8')).voice) !== legacyVoiceBefore) {
      throw new Error('Saving current settings changed legacy voice data.');
    }

    let settingsSaveError = null;
    if (process.env.MAI_UI_SAVE_ERROR_SMOKE === '1') {
      const settingsBytesBeforeFailure = fs.readFileSync(settingsPath());
      const settingsModelBeforeFailure = publicChatSettings().model;
      const memoryEnabledBeforeFailure = getSettings().deepseek.memoryEnabled;
      const originalRenameSync = fs.renameSync;
      fs.renameSync = (source, target, ...args) => {
        if (path.resolve(target) === path.resolve(settingsPath())) {
          throw Object.assign(new Error('Smoke-injected settings replacement failure.'), { code: 'EACCES' });
        }
        return originalRenameSync.call(fs, source, target, ...args);
      };
      try {
        settingsSaveError = await contents.executeJavaScript(`new Promise((resolve, reject) => {
          const startedAt = Date.now();
          document.getElementById('settings-button').click();
          setTimeout(() => {
            const memory = document.getElementById('memory-enabled');
            memory.checked = !memory.checked;
            memory.dispatchEvent(new Event('change', { bubbles: true }));
            document.getElementById('save-settings').click();
          }, 100);
          const wait = () => {
            const status = document.getElementById('settings-status');
            if (status?.classList.contains('settings-status--error')) {
              resolve({ message: status.textContent, errorStyle: true });
            } else if (Date.now() - startedAt > 8000) {
              reject(new Error('Settings save failure was not shown in the settings UI.'));
            } else setTimeout(wait, 50);
          };
          wait();
        })`);
        if (!settingsSaveError.message.includes('设置未保存。') || settingsSaveError.message.includes('Smoke-injected')) {
          throw new Error(`Settings UI showed an unexpected failure: ${settingsSaveError.message}`);
        }
        settingsSaveError.persistedBytesUnchanged = fs.readFileSync(settingsPath()).equals(settingsBytesBeforeFailure);
        if (!settingsSaveError.persistedBytesUnchanged) {
          throw new Error('Settings bytes changed even though the UI showed a failed save.');
        }
        const currentConfig = await contents.executeJavaScript('window.maiPet.getChatConfig()');
        settingsSaveError.settingsStateRolledBack = currentConfig.model === settingsModelBeforeFailure
          && currentConfig.memoryEnabled === memoryEnabledBeforeFailure;
        if (!settingsSaveError.settingsStateRolledBack) {
          throw new Error('Settings in-memory state changed even though the UI showed a failed save.');
        }
        await contents.executeJavaScript("document.getElementById('close-settings').click()");
      } finally {
        fs.renameSync = originalRenameSync;
      }
    }

    const avatarSmoke = await contents.executeJavaScript(`(() => {
      const exercise = (target) => {
        const trigger = document.getElementById(target === 'mai' ? 'mai-avatar-button' : 'user-avatar-button');
        trigger.click();
        const available = Boolean(
          document.getElementById('choose-custom-avatar')
          && document.getElementById('clear-custom-avatar')
          && !document.getElementById('avatar-picker-overlay').classList.contains('overlay--hidden')
        );
        document.getElementById('close-avatar-picker').click();
        return available;
      };
      const maiControls = exercise('mai');
      const userControls = exercise('user');
      return {
        count: document.querySelectorAll('#avatar-grid .avatar-option').length,
        hasLocalControls: maiControls && userControls,
        selectedMai: document.getElementById('mai-avatar-button').dataset.avatarId || '',
        selectedUser: document.getElementById('user-avatar-button').dataset.avatarId || '',
        maiPath: document.getElementById('portrait').getAttribute('src') || '',
        userPath: document.getElementById('user-avatar').getAttribute('src') || ''
      };
    })()`);

    if (process.env.MAI_WORK_ARCHIVE_SMOKE === '1') {
      await contents.executeJavaScript(`(async () => {
        async function waitFor(read) {
          const deadline = Date.now() + 5000;
          while (!read()) {
            if (Date.now() > deadline) throw new Error('Work archive did not display its fixture.');
            await new Promise(resolve => setTimeout(resolve, 25));
          }
        }
        document.getElementById('settings-button').click();
        document.getElementById('settings-nav-data').click();
        const archive = document.getElementById('work-archive');
        archive.open = true;
        await waitFor(() => archive.querySelector('#work-archive-content > details > summary')?.textContent === '归档项目');
        archive.querySelector('details').open = true;
        const session = archive.querySelector('#work-archive-content > details > details');
        if (session.querySelector('summary').textContent !== '旧会话') throw new Error('Archive session missing');
        session.open = true;
        await waitFor(() => session.textContent.includes('以前的提问') && session.textContent.includes('以前的回答'));
        if (archive.querySelector('button, a, input') || archive.textContent.includes('unavailable-workspace')) {
          throw new Error('Archive exposed workspace controls or a root path');
        }
        archive.open = false;
        document.getElementById('close-settings').click();
      })()`);
    }
    const chat = await contents.executeJavaScript(`(() => {
      const bodyText = document.body.innerText;
      const styles = getComputedStyle(document.body);
      const rootStyles = getComputedStyle(document.documentElement);
      return {
        title: document.title,
        heading: document.querySelector('.conversation-title h1')?.textContent?.trim() || '',
        location: document.getElementById('active-session-title')?.textContent?.trim() || '',
        inputPlaceholder: document.getElementById('message-input')?.getAttribute('placeholder') || '',
        providerBadge: document.getElementById('conversation-model-badge')?.textContent?.trim() || '',
        hasConversationList: Boolean(document.getElementById('recent-list')),
        hasMemoryNavigation: Boolean(document.getElementById('memory-button')),
        hasMomentsNavigation: Boolean(document.getElementById('moments-button')),
        voiceUiRemoved: !document.getElementById('voice-input-button') && !document.getElementById('settings-panel-voice'),
        voiceCallRemoved: !document.getElementById('voice-call-button') && !document.getElementById('voice-call-overlay'),
        hasCompanionContext: Boolean(document.getElementById('companion-context')),
        hasWorkspaceSwitcher: Boolean(document.getElementById('runtime-switcher-button')),
        runtimeMode: document.querySelector('.chat-app')?.dataset.runtimeMode || '',
        hasActionWorkspace: Boolean(document.getElementById('agent-mode-sidebar') && document.getElementById('action-context')),
        hasProjectTaskGrouping: Boolean(document.getElementById('work-project-list')) && !document.getElementById('agent-session-list'),
        wallpaperCount: document.querySelectorAll('#wallpaper-grid .wallpaper-option').length,
        selectedWallpaper: document.body.dataset.wallpaper || '',
        wallpaperSize: getComputedStyle(document.getElementById('wallpaper-layer')).backgroundSize,
        hasLocalWallpaperControls: Boolean(document.getElementById('choose-custom-wallpaper') && document.getElementById('clear-custom-wallpaper')),
        hasAgentRuntime: Boolean(document.querySelector('[data-runtime-mode="agent"], #agent-runtime-panel, #agent-context')),
        hasAgentLanguage: /Agent 任务中心|Agent Runtime|Workspace 权限/.test(bodyText),
        viewportWidth: window.innerWidth,
        bodyBackground: styles.backgroundColor,
        bodyColor: styles.color,
        accent: rootStyles.getPropertyValue('--accent').trim()
      };
    })()`);
    chat.avatarCount = avatarSmoke.count;
    chat.hasLocalAvatarControls = avatarSmoke.hasLocalControls;
    chat.selectedMaiAvatar = avatarSmoke.selectedMai;
    chat.selectedUserAvatar = avatarSmoke.selectedUser;
    chat.maiAvatarPath = avatarSmoke.maiPath;
    chat.userAvatarPath = avatarSmoke.userPath;
    const companionInspector = await contents.executeJavaScript(`new Promise((resolve) => {
      setTimeout(() => {
        const appRoot = document.querySelector('.chat-app');
        const toggle = document.getElementById('companion-inspector-toggle');
        const context = document.getElementById('companion-context');
        const scrim = document.getElementById('companion-inspector-scrim');
        const closed = {
          toggleVisible: getComputedStyle(toggle).display !== 'none',
          expanded: toggle.getAttribute('aria-expanded'),
          contextHidden: context.getAttribute('aria-hidden'),
          contextPosition: getComputedStyle(context).position
        };
        toggle.click();
        setTimeout(() => {
          const open = {
            expanded: toggle.getAttribute('aria-expanded'),
            open: appRoot.classList.contains('companion-inspector-open'),
            contextHidden: context.getAttribute('aria-hidden'),
            scrimHidden: scrim.classList.contains('history-scrim--hidden'),
            contextVisible: getComputedStyle(context).visibility === 'visible'
          };
          scrim.click();
          const afterScrim = !appRoot.classList.contains('companion-inspector-open');
          toggle.click();
          document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
          const afterEscape = !appRoot.classList.contains('companion-inspector-open');
          resolve({ closed, open, afterScrim, afterEscape });
        }, 400);
      }, 80);
    })`);
    result = {
      ok: Boolean(
        chat.location.length > 0
        && chat.hasConversationList
        && chat.hasMemoryNavigation
        && chat.hasMomentsNavigation
        && chat.voiceUiRemoved
        && chat.voiceCallRemoved
        && chat.hasCompanionContext
        && !chat.hasWorkspaceSwitcher
        && chat.runtimeMode === 'chat'
        && !chat.hasActionWorkspace
        && !chat.hasProjectTaskGrouping
        && chat.avatarCount === 0
        && chat.hasLocalAvatarControls
        && chat.wallpaperCount === 0
        && chat.selectedWallpaper === ''
        && chat.wallpaperSize === 'cover'
        && chat.hasLocalWallpaperControls
        && !chat.hasAgentRuntime
        && !chat.hasAgentLanguage
        && companionInspector.closed.toggleVisible
        && companionInspector.closed.expanded === 'false'
        && companionInspector.closed.contextHidden === 'true'
        && companionInspector.closed.contextPosition === 'fixed'
        && companionInspector.open.expanded === 'true'
        && companionInspector.open.open
        && companionInspector.open.contextHidden === 'false'
        && !companionInspector.open.scrimHidden
        && companionInspector.open.contextVisible
        && companionInspector.afterScrim
        && companionInspector.afterEscape
        && chat.viewportWidth >= 1000
      ),
      version: app.getVersion(),
      product: 'Mai desktop companion',
      chat,
      settingsSaveError,
      companionInspector
    };
    smokeDiagnostics?.checkpoint('companion_ui_smoke_complete', result);
    result = smokeDiagnostics?.finish(result) || result;
  } catch (error) {
    result = smokeDiagnostics?.fail(error)
      || { ok: false, error: error?.stack || error?.message || String(error) };
  }

  if (!smokeDiagnostics) {
    try {
      fs.writeFileSync(outputPath, JSON.stringify(result, null, 2), 'utf8');
    } catch (error) {
      console.error('Could not write UI smoke result:', error);
      result = { ok: false, error: error?.message || String(error) };
    }
  }
  const window = getChatWindow();
  if (window && !window.isDestroyed()) window.destroy();
  app.exit(result.ok ? 0 : 1);
}

async function runChatCloseSmoke(outputPath, { openChat, getChatWindow, smokeDiagnostics }) {
  let uncaughtError = '';
  const onUncaughtException = (error) => {
    uncaughtError = String(error?.stack || error?.message || error || 'unknown error');
  };
  process.once('uncaughtException', onUncaughtException);
  let result = null;
  try {
    smokeDiagnostics?.checkpoint('chat_close_window_opening');
    openChat();
    const targetWindow = getChatWindow();
    if (!targetWindow) throw new Error('Chat window was not created.');
    smokeDiagnostics?.attachWebContents(targetWindow.webContents, 'chat_close');
    smokeDiagnostics?.checkpoint('chat_close_window_created', { webContentsId: targetWindow.webContents.id });
    await Promise.race([
      new Promise((resolve, reject) => {
        const contents = targetWindow.webContents;
        const onFinish = () => {
          contents.removeListener('did-fail-load', onFail);
          resolve();
        };
        const onFail = (_event, code, description) => {
          contents.removeListener('did-finish-load', onFinish);
          reject(new Error(`Chat load failed (${code}): ${description}`));
        };
        if (!contents.isLoadingMainFrame()) {
          resolve();
          return;
        }
        contents.once('did-finish-load', onFinish);
        contents.once('did-fail-load', onFail);
        if (!contents.isLoadingMainFrame()) onFinish();
      }),
      new Promise((_, reject) => setTimeout(() => reject(new Error('Chat close smoke timed out while loading.')), 10000))
    ]);
    smokeDiagnostics?.checkpoint('chat_close_window_loaded');
    const capturedWebContentsId = targetWindow.webContents.id;
    try {
      targetWindow.close();
    } catch (error) {
      uncaughtError = String(error?.stack || error?.message || error);
    }
    await new Promise((resolve) => setTimeout(resolve, 300));
    result = {
      ok: !uncaughtError && getChatWindow() === null && targetWindow.isDestroyed(),
      capturedWebContentsId,
      chatWindowReleased: getChatWindow() === null,
      windowDestroyed: targetWindow.isDestroyed(),
      uncaughtError
    };
    result = smokeDiagnostics?.finish(result) || result;
  } catch (error) {
    result = smokeDiagnostics?.fail(error, {
      uncaughtError: String(error?.stack || error?.message || error)
    }) || { ok: false, uncaughtError: String(error?.stack || error?.message || error) };
  } finally {
    process.removeListener('uncaughtException', onUncaughtException);
    try {
      if (!smokeDiagnostics) {
        fs.mkdirSync(path.dirname(outputPath), { recursive: true });
        fs.writeFileSync(outputPath, JSON.stringify(result, null, 2), 'utf8');
      }
    } finally {
      app.quit();
    }
  }
}

module.exports = { runUiSmoke, runChatCloseSmoke };
