const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const renderer = path.join(root, 'src/renderer');
const codexCss = fs.readFileSync(path.join(renderer, 'codex-ui.css'), 'utf8');
const wallpaperCss = fs.readFileSync(path.join(renderer, 'wallpaper.css'), 'utf8');

test('full-size Renderer pages load compatibility styles before their current visual layers', () => {
  for (const file of ['chat.html', 'assistant.html', 'timer.html']) {
    const html = fs.readFileSync(path.join(renderer, file), 'utf8');
    assert.match(html, /<link rel="stylesheet" href="codex-ui\.css">/);
    assert.ok(
      html.lastIndexOf('codex-ui.css') > html.lastIndexOf('light-theme.css'),
      `${file} must load the visual system after the compatibility theme`
    );
  }
});

test('Mai Design System provides shared tokens and a bounded appearance projection', () => {
  const html = fs.readFileSync(path.join(renderer, 'chat.html'), 'utf8');
  const tokens = fs.readFileSync(path.join(renderer, 'mai-design.css'), 'utf8');
  const appearance = fs.readFileSync(path.join(renderer, 'appearance.js'), 'utf8');
  const resources = fs.readFileSync(path.join(root, 'src/pet/custom-resources.js'), 'utf8');
  const appearanceIpc = fs.readFileSync(path.join(root, 'src/settings/appearance-ipc.js'), 'utf8');

  assert.match(html, /href="mai-design\.css"/);
  assert.match(html, /id="appearance-theme"/);
  assert.match(html, /id="appearance-transparency"/);
  assert.match(tokens, /--mai-bg-primary/);
  assert.match(tokens, /--mai-radius-panel/);
  assert.match(tokens, /--mai-space-6/);
  assert.match(tokens, /--mai-blur-frame/);
  assert.match(tokens, /--mai-motion-normal/);
  assert.match(appearance, /function applyAppearance/);
  assert.match(appearance, /dataset\.maiTheme/);
  assert.match(resources, /function normalizeAppearanceSettings/);
  assert.match(appearanceIpc, /chat:set-appearance/);
});

test('Assistant and Timer retain compatibility tokens; Chat appearance is checked in Electron smoke', () => {
  for (const token of [
    '--codex-canvas:',
    '--codex-sidebar:',
    '--codex-surface:',
    '--codex-text:',
    '--codex-border:',
    '--codex-accent:'
  ]) {
    assert.match(codexCss, new RegExp(token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  }
  assert.match(codexCss, /\.ui-chat \.chat-app/);
  assert.match(codexCss, /\.ui-assistant \.app-shell/);
  assert.match(codexCss, /\.ui-timer \.timer-app/);
  assert.match(codexCss, /@media \(prefers-reduced-motion: reduce\)/);
});

test('visual system stays presentation-only and does not expand Renderer authority', () => {
  const cssWithoutComments = codexCss.replace(/\/\*[\s\S]*?\*\//g, '');
  assert.doesNotMatch(cssWithoutComments, /ipcRenderer|window\.maiPet|require\s*\(|fetch\s*\(|WebSocket|powershell/i);
});

test('Chat loads the wallpaper presentation layer after the shared visual system', () => {
  const html = fs.readFileSync(path.join(renderer, 'chat.html'), 'utf8');
  assert.ok(html.lastIndexOf('wallpaper.css') > html.lastIndexOf('codex-ui.css'));
  assert.match(html, /id="wallpaper-layer"/);
  assert.match(html, /id="wallpaper-grid"/);
  assert.match(html, /id="choose-custom-wallpaper"/);
  assert.match(html, /id="clear-custom-wallpaper"/);
  assert.match(wallpaperCss, /background-size:\s*cover/);
  assert.match(wallpaperCss, /pointer-events:\s*none/);
  assert.match(wallpaperCss, /object-fit:\s*cover/);
  assert.match(wallpaperCss, /grid-template-columns:\s*repeat\(auto-fit, minmax\(140px, 220px\)\)/);
  assert.doesNotMatch(wallpaperCss, /backdrop-filter|liquid-glass-enter/);
  // Wallpaper no longer owns all component materials or nests blur on messages.
  assert.match(wallpaperCss, /--mai-wallpaper-overlay/);
});

test('wallpaper picker spans both settings columns so its options cannot overflow a single column', () => {
  const layoutCss = fs.readFileSync(path.join(renderer, 'workspace-layout.css'), 'utf8');
  assert.match(
    layoutCss,
    /#settings-overlay \.wallpaper-settings,[\s\S]*?grid-column:\s*1\s*\/\s*-1/
  );
});

test('Chat has one companion view and exposes historical Work only under settings', () => {
  const html = fs.readFileSync(path.join(renderer, 'chat.html'), 'utf8');
  const script = fs.readFileSync(path.join(renderer, 'chat/chat.js'), 'utf8');
  assert.match(html, /id="companion-context"/);
  assert.match(html, /id="settings-panel-data"[\s\S]*?id="work-archive"/);
  assert.doesNotMatch(html, /runtime-switcher-button|data-runtime-mode="agent"|new-work-project-button|action-workspace-tree/);
  assert.doesNotMatch(script, /executeAction|workRendererBindings|renderActionWorkspace/);
  assert.match(script, /api\.getWorkArchive\(session\.id\)/);
  const history = fs.readFileSync(path.join(renderer, 'chat/conversation-history.js'), 'utf8');
  assert.doesNotMatch(html, /id="(?:new-chat-button|sidebar-new-chat|recent-list|conversation-menu)"/);
  assert.match(html, /id="active-session-title"[^>]*>樱岛麻衣</);
  assert.match(history, /api\.getChatTimeline\(/);
  assert.match(history, /api\.deleteChatMessages\(selection\)/);
  assert.doesNotMatch(history + script, /api\.(?:switchChatSession|renameChatSession|deleteChatSession)\(/);
});

test('Work project and settings controls keep their intended high-contrast states', () => {
  const designCss = fs.readFileSync(path.join(renderer, 'mai-design.css'), 'utf8');
  assert.match(designCss, /\.input-dialog-button--primary/);
  assert.match(designCss, /\.endpoint \{ color: var\(--mai-text-secondary\); \}/);
  assert.match(designCss, /\.endpoint code \{ color: var\(--mai-text-primary\);/);
});

test('Chat explicitly attaches one file and never infers filesystem intent from messages', () => {
  const html = fs.readFileSync(path.join(renderer, 'chat.html'), 'utf8');
  const script = ['chat', 'attachment-controller', 'composer'].map(name =>
    fs.readFileSync(path.join(renderer, 'chat', name + '.js'), 'utf8')).join('\n');
  const preload = fs.readFileSync(path.join(root, 'src/app/preload.js'), 'utf8');
  assert.match(html, /id="attach-file"/);
  assert.match(html, /id="chat-attachment"/);
  assert.match(script, /api\.selectChatAttachment/);
  assert.match(script, /attachmentId: attachment\?\.id/);
  assert.doesNotMatch(script, /workspaceIntentFromChat|executeChatWorkspaceCapability/);
  assert.doesNotMatch(preload, /workspace-capability:/);
  assert.match(preload, /chat-attachment:select/);
  assert.match(preload, /chat-attachment:remove/);
});

test('companion inspector remains accessible after removal of Work navigation', () => {
  const html = fs.readFileSync(path.join(renderer, 'chat.html'), 'utf8');
  assert.match(html, /aria-controls="companion-context"/);
  assert.match(html, /id="close-companion-inspector"/);
  assert.doesNotMatch(html, /id="action-context"|id="work-files-panel"|id="work-details-panel"/);
});

test('Chat exposes two local avatar triggers without a bundled catalog', () => {
  const html = fs.readFileSync(path.join(renderer, 'chat.html'), 'utf8');
  const script = fs.readFileSync(path.join(renderer, 'chat/chat.js'), 'utf8');

  assert.match(html, /id="mai-avatar-button"/);
  assert.match(html, /id="user-avatar-button"/);
  assert.match(html, /id="avatar-picker-overlay"/);
  assert.match(html, /id="avatar-grid"/);
  assert.match(html, /id="choose-custom-avatar"/);
  assert.match(html, /id="clear-custom-avatar"/);
  assert.match(script, /api\.chooseCustomAvatar\(target\)/);
  assert.match(script, /api\.clearCustomAvatar\(target\)/);
  assert.doesNotMatch(script, /mai_avatar_\d+/);
  assert.match(script, /openAvatarPicker\('mai'\)/);
  assert.match(script, /openAvatarPicker\('user'\)/);
  assert.doesNotMatch(script, /agent:set-avatar|tool.*avatar/i);
});
