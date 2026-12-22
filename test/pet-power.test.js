'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const { watchPetPower } = require('../src/pet/power-policy');

test('battery, motion and screen locks combine without waking a suspended pet', () => {
  const monitor = new EventEmitter();
  let battery = false, motion = 'full', releases = 0;
  monitor.isOnBatteryPower = () => battery;
  const contents = new EventEmitter();
  const flags = {};
  let scene;
  contents.send = (channel, value) => { flags[channel] = value; };
  const policy = watchPetPower({ powerMonitor: monitor, root: __dirname, getMotion: () => motion,
    onPolicy: value => { scene = value; },
    getWindow: () => ({ isDestroyed: () => false, webContents: contents }), releaseIdleModel: () => releases++ });
  assert.equal(flags['pet:reduce-motion'], false);
  battery = true;
  monitor.emit('on-battery');
  assert.deepEqual(scene, { paused: false, limited: true, batteryOnly: true });
  assert.equal(flags['pet:reduce-motion'], true);
  battery = false; motion = 'off';
  monitor.emit('on-ac');
  assert.deepEqual(scene, { paused: false, limited: false, batteryOnly: false });
  assert.equal(flags['pet:reduce-motion'], true);
  monitor.emit('lock-screen');
  monitor.emit('suspend');
  monitor.emit('resume');
  assert.equal(flags['pet:screen-locked'], true);
  monitor.emit('unlock-screen');
  assert.equal(flags['pet:screen-locked'], false);
  assert.ok(releases);
  policy.stop();
  assert.equal(monitor.listenerCount('resume'), 0);
});
