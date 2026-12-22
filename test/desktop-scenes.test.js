const { test } = require('node:test');
const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const os = require('node:os'),
  fs = require('node:fs'),
  path = require('node:path');
const { createDesktopScenes } = require('../src/app/desktop-scenes');

test(
  'desktop remembers only explicit choices, handles negative coordinates and missing screens',
  { skip: process.platform !== 'win32' },
  async (t) => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'mai-displays-'));
    t.after(() => fs.rmSync(root, { recursive: true, force: true }));
    const primary = { id: 1, bounds: { x: 0, y: 0, width: 1920, height: 1080 } };
    const left = { id: 42, bounds: { x: -1280, y: -200, width: 1280, height: 720 } };
    let screens = [primary, left],
      current,
      paused = false;
    class Window extends EventEmitter {
      constructor(options) {
        super();
        current = this;
        this.options = options;
        this.webContents = {
          send: (name, v) => {
            if (name === 'wall:pause') this.paused = v;
          }
        };
      }
      setIgnoreMouseEvents() {}
      async loadFile() {}
      isDestroyed() {
        return this.closed;
      }
      destroy() {
        this.closed = true;
        this.emit('closed');
      }
      showInactive() {}
    }
    const screen = Object.assign(new EventEmitter(), {
      getAllDisplays: () => screens,
      getPrimaryDisplay: () => primary
    });
    const create = () =>
      createDesktopScenes({
        app: Object.assign(new EventEmitter(), { whenReady: async () => {} }),
        BrowserWindow: Window,
        screen,
        storage: { userDataDirectory: root },
        getPolicy: () => ({ generating: paused }),
        guard() {},
        attach: async () => {}
      });
    fs.writeFileSync(path.join(root, 'mai-mini-room.json'), JSON.stringify({
      size: 3, pass: true, lock: true, wall: { name: 'live', display: 42 }
    }));
    const first = create();
    await first.resume();
    assert.equal(current, undefined);
    assert.equal((await first.wallpaper('screens')).remember, false);
    await assert.rejects(first.wallpaper('live'));
    await assert.rejects(first.wallpaper('house-film'));
    await first.wallpaper({ name: 'rain', display: 42, remember: false });
    assert.equal((await first.wallpaper('screens')).remember, false);
    assert.equal(current.options.x, -1280);
    assert.equal(current.options.y, -200);
    paused = true;
    first.sync();
    assert.equal(current.paused, true);
    await first.wallpaper({ name: 'tea', display: 42, remember: true });
    screens = [primary];
    screen.emit('display-removed', {}, left);
    assert.ok(current.closed);
    const second = create();
    await assert.rejects(second.wallpaper({ name: 'tea', display: 42 }), /断开/);
    assert.equal(await second.wallpaper('status'), 'off');
    screens.push(left);
    await second.resume();
    assert.equal(await second.wallpaper('status'), 'tea');
    assert.equal(current.options.x, -1280);
    await second.wallpaper('off');
    await create().resume();
    assert.ok(current.closed);
  }
);
