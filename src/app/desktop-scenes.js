'use strict';
const fs = require('node:fs'),
  path = require('node:path');
const { execFile } = require('node:child_process');
const { promisify } = require('node:util');
const { writeJsonAtomic } = require('../persistence/json-persistence');
const clips = [
  'coast',
  'tea',
  'desk',
  'rain',
  'night',
  'festival',
  'train',
  'aquarium',
  'house-film',
  'live'
];

async function attachDesktop(win) {
  const id = win.getNativeWindowHandle().readBigUInt64LE().toString();
  const script = fs.readFileSync(path.join(__dirname, 'desktop-layer.ps1'), 'utf8');
  const exe = path.join(process.env.SystemRoot, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
  const { stdout } = await promisify(execFile)(
    exe,
    [
      '-NoProfile',
      '-NonInteractive',
      '-Command',
      script.replace('__HANDLE__', id).replace('__PID__', String(process.pid))
    ],
    { windowsHide: true, timeout: 12000 }
  );
  if (!stdout.includes('MAI_ATTACHED')) throw Error('桌面层不可用');
}

function createDesktopScenes({
  app,
  BrowserWindow,
  screen,
  storage,
  getPet,
  getPolicy,
  guard,
  attach = attachDesktop
}) {
  const file = path.join(storage.userDataDirectory, 'mai-mini-room.json');
  let state = { size: 0, lock: false, pass: false },
    protectedFile = false;
  try {
    const value = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (
      ![0, 1, 2, 3].includes(value.size) ||
      typeof value.lock !== 'boolean' ||
      typeof value.pass !== 'boolean'
    )
      throw Error();
    state = value;
  } catch (error) {
    protectedFile = error.code !== 'ENOENT';
  }
  let wall = null,
    key = 'off',
    displayId;
  function apply() {
    const pet = getPet();
    if (!pet || pet.isDestroyed()) return;
    pet.setIgnoreMouseEvents(!!state.size && state.pass);
    pet.webContents.send('pet:mini-options', { locked: !!state.size && state.lock });
  }
  function configure(change) {
    const next = { ...state, ...change };
    if (!next.size) next.pass = false;
    try {
      guard();
      if (!protectedFile) writeJsonAtomic(file, next);
    } catch {
      console.warn('小屋偏好仅本次生效');
    }
    state = next;
    apply();
  }
  function stop() {
    const active = wall;
    wall = null;
    key = 'off';
    if (active && !active.isDestroyed()) active.destroy();
  }
  function sync() {
    if (!wall || wall.isDestroyed()) return;
    const p = getPolicy();
    if (key === 'live')
      wall.webContents.send('wall:home', {
        decor: p.home?.decor,
        spot: p.home?.spot,
        activity: p.home?.activity,
        seed: p.home?.seed,
        stage: p.home?.stage,
        outfit: p.outfit,
        delivery: !!p.home?.delivery
      });
    wall.webContents.send('wall:pause', !!(p.paused || p.generating || p.limited || p.reduced));
  }
  async function wallpaper(input) {
    if (input === 'screens')
      return {
        screens: screen
          .getAllDisplays()
          .map(({ id, bounds }, i) => ({
            id,
            label: '屏幕 ' + (i + 1) + ' · ' + bounds.width + ' × ' + bounds.height
          })),
        display: displayId ?? state.wall?.display ?? screen.getPrimaryDisplay().id,
        remember: !!state.wall
      };
    const { name, display, remember } = typeof input === 'string' ? { name: input } : input;
    if (name === 'status') return key;
    if (name === 'off') {
      if (state.wall) configure({ wall: null });
      stop();
      return key;
    }
    if (!clips.includes(name) || process.platform !== 'win32') throw Error('壁纸不可用');
    const monitor =
      display == null ? screen.getPrimaryDisplay() : screen.getAllDisplays().find((d) => d.id === display);
    if (!monitor) throw Error('屏幕已断开');
    stop();
    const win = (wall = new BrowserWindow({
      ...monitor.bounds,
      frame: false,
      show: false,
      focusable: false,
      skipTaskbar: true,
      hasShadow: false,
      backgroundColor: '#121424',
      webPreferences: {
        preload: path.join(__dirname, 'wall-preload.js'),
        sandbox: true,
        nodeIntegration: false,
        contextIsolation: true
      }
    }));
    win.once('closed', () => {
      if (win === wall) {
        wall = null;
        key = 'off';
      }
    });
    win.setIgnoreMouseEvents(true);
    try {
      await win.loadFile(path.join(__dirname, '../renderer/studio/wall.html'), { query: { name } });
      if (win !== wall) return key;
      await attach(win);
      if (win !== wall) return key;
      key = name;
      displayId = monitor.id;
      if (remember === true || state.wall)
        configure({ wall: remember === true ? { name, display: displayId } : null });
      win.showInactive();
      sync();
      return key;
    } catch {
      if (win === wall) stop();
      throw Error('当前桌面不支持动态壁纸。');
    }
  }
  app.once('before-quit', stop);
  async function resume() {
    if (!clips.includes(state.wall?.name)) return;
    try {
      await wallpaper({ ...state.wall, remember: true });
    } catch {
      console.warn('动态壁纸暂时无法恢复');
    }
  }
  app.whenReady().then(() => {
    screen.on('display-metrics-changed', stop);
    screen.on('display-removed', (_, d) => {
      if (d.id === displayId) stop();
    });
  });
  return {
    get state() {
      return state;
    },
    configure,
    apply,
    wallpaper,
    resume,
    sync
  };
}
module.exports = { createDesktopScenes };
