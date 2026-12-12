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
  contents.send = (channel, value) => { flags[channel] = value; };
  const policy = watchPetPower({ powerMonitor: monitor, root: __dirname, getMotion: () => motion,
    getWindow: () => ({ isDestroyed: () => false, webContents: contents }), releaseIdleModel: () => releases++ });
  assert.equal(flags['pet:reduce-motion'], false);
  battery = true;
  monitor.emit('on-battery');
  assert.equal(flags['pet:reduce-motion'], true);
  battery = false; motion = 'off';
  monitor.emit('on-ac');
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
