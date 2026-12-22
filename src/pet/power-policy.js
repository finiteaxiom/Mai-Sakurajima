'use strict';

const { spawn } = require('node:child_process');
const path = require('node:path');
const fs = require('node:fs');

function watchPetPower({ powerMonitor, root, getWindow, getMotion, releaseIdleModel, onPolicy }) {
  let locked = false, sleeping = false, quiet = false;
  const listeners = [];
  function sync() {
    const paused = locked || sleeping;
    const batteryOnly = !quiet && powerMonitor.isOnBatteryPower();
    const limited = quiet || batteryOnly;
    onPolicy?.({ paused, limited, batteryOnly });
    const reduced = limited || getMotion() !== 'full';
    if (quiet || paused) releaseIdleModel();
    const window = getWindow();
    if (!window || window.isDestroyed()) return;
    window.webContents.send('pet:screen-locked', paused);
    window.webContents.send('pet:reduce-motion', reduced);
  }
  function on(name, update) {
    const callback = () => { update?.(); sync(); };
    listeners.push([name, callback]);
    powerMonitor.on(name, callback);
  }
  on('lock-screen', () => { locked = true; });
  on('unlock-screen', () => { locked = false; });
  on('suspend', () => { sleeping = true; });
  on('resume', () => { sleeping = false; });
  on('on-battery');
  on('on-ac');
  const target = path.join(root, 'mai-power.exe');
  let watcher;
  if (fs.existsSync(target)) {
    watcher = spawn(target, [], { cwd: root, windowsHide: true, stdio: ['pipe', 'pipe', 'ignore'],
      env: { SystemRoot: process.env.SystemRoot } });
    watcher.on('error', () => {});
    watcher.stdout.on('data', chunk => { quiet = chunk.at(-1) === 49; sync(); });
    watcher.once('close', () => { quiet = false; sync(); });
  }
  getWindow()?.webContents.on('did-finish-load', sync);
  sync();
  return {
    sync,
    stop() {
      for (const [name, callback] of listeners) powerMonitor.removeListener(name, callback);
      watcher?.kill();
    }
  };
}

module.exports = { watchPetPower };
