'use strict';

// Run in an isolated Electron renderer. Compare the normal depth buffer against
// the same frame without furniture occlusion. Never change the production shader.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

async function checkRooms() {
  const T = await import('../../node_modules/three/build/three.module.js');
  const { createWorld } = await import('./studio/world.mjs');
  const { positions, cameraYaw } = await import('./studio/layout.mjs');
  const actor = document.querySelector('canvas');
  const ctx = actor.getContext('2d', { willReadFrequently: true });
  const mask = ctx.createImageData(actor.width, actor.height);
  const actions = [
    'idle',
    'wave',
    'love',
    'runLeft',
    'runRight',
    'sleep',
    'outfitPrimary',
    'outfitSecondary'
  ];
  for (const { id } of MaiPetCatalog.outfits) {
    const asset = await MaiPetSprites.load(id);
    for (const name of actions) {
      const action = MaiPetCatalog.action(id, name);
      for (const frame of new Set(action.frames)) {
        MaiPetSprites.paint(ctx, asset, action.row, frame, action.mirror);
        const rgba = ctx.getImageData(0, 0, actor.width, actor.height).data;
        for (let j = 0; j < rgba.length; j += 4) if (rgba[j + 3] > 90) mask.data.set([255, 0, 255, 255], j);
      }
    }
  }
  ctx.putImageData(mask, 0, 0);
  const view = document.querySelector('main');
  let draw,
    renderer,
    scene,
    camera,
    time = 1000,
    samples = 0;
  // This page owns its only animation loop. Drive it deterministically.
  window.requestAnimationFrame = (callback) => {
    draw = callback;
    return 0;
  };
  T.Scene.prototype.onBeforeRender = function (r, s, c) {
    renderer = r;
    scene = s;
    camera = c;
  };
  const buffer = document.createElement('canvas');
  buffer.width = 800;
  buffer.height = 450;
  const copy = buffer.getContext('2d', { willReadFrequently: true });
  function capture() {
    copy.clearRect(0, 0, 800, 450);
    copy.drawImage(renderer.domElement, 0, 0, 800, 450);
    return copy.getImageData(0, 0, 800, 450).data;
  }
  function check(label) {
    draw((time += 150));
    const material = scene.children.find((o) => o.material?.map?.image === actor).material;
    if (!material.depthTest) throw Error('actor depth testing disabled');
    const actual = capture();
    material.depthTest = false;
    renderer.render(scene, camera);
    material.depthTest = true;
    const reference = capture();
    let lost = 0;
    let visible = 0;
    for (let j = 0; j < actual.length; j += 4) {
      if (reference[j] < 220 || reference[j + 1] > 35 || reference[j + 2] < 220) continue;
      visible++;
      if (actual[j] < 190 || actual[j + 1] > 65 || actual[j + 2] < 190) lost++;
    }
    if (visible < 200 || lost > 0.01 * visible) throw Error(label + ' lost ' + lost + '/' + visible);
    samples++;
  }
  for (const cafe of [false, true]) {
    const spots = positions(cafe);
    const room = createWorld(
      view,
      actor,
      () => {
        throw Error('context lost');
      },
      { compact: true, cafe }
    );
    const canvas = view.querySelector('.world');
    canvas.setPointerCapture = () => {};
    for (const pitch of [0.14, 0.32, 0.47, 0.74]) {
      for (const yaw of [cameraYaw(cafe, -1, pitch), 0.15, cameraYaw(cafe, 1, pitch)]) {
        for (const [spot, [x, y]] of Object.entries(spots)) {
          room.update({ spot, theme: 'oak', delivery: true, seed: 'cosmos', stage: 4 });
          // Sample the approach too. A clear destination can hide a blocked path.
          for (let n = 0; n < 25; n++) {
            const s = room.snapshot();
            if (Math.hypot(s.x - x, s.y - y) < 0.025) break;
            if (n % 3 === 1) check([cafe ? 'cafe' : 'house', 'walking to', spot, s.x, s.y].join(' '));
            else draw((time += 150));
          }
          const s = room.snapshot();
          if (Math.hypot(s.x - x, s.y - y) > 0.03) throw Error('unreachable ' + spot);
          canvas.onpointerdown({ clientX: 0, clientY: 0 });
          canvas.onpointermove({
            clientX: (s.camera.yaw - yaw) * 460,
            clientY: (pitch - s.camera.pitch) * 460
          });
          for (let n = 0; n < 5; n++) draw((time += 150));
          check([cafe ? 'cafe' : 'house', spot, yaw, pitch].join(' '));
        }
      }
    }
    for (const lens of ['desk', 'window', 'wide']) {
      room.preset(lens);
      for (const spot of Object.keys(spots)) {
        room.update({ spot, theme: 'oak', ornament: 'flowers', position: 'table', curtain: true });
        for (let n = 0; n < 25; n++) draw((time += 150));
        check([cafe ? 'cafe' : 'house', lens, spot].join(' '));
      }
    }
    // Exercise each ordered pair without teleporting the character.
    function walk(spot, label) {
      const [x, y] = spots[spot];
      room.update({ spot, theme: 'oak', delivery: true, seat: 'chair', rug: 'plain' });
      for (let n = 0; n < 28; n++) {
        const s = room.snapshot();
        if (Math.hypot(s.x - x, s.y - y) < 0.025) return;
        if (label) check(label);
        else draw((time += 150));
      }
      throw Error('unreachable ' + spot);
    }
    for (const from of Object.keys(spots)) {
      for (const to of Object.keys(spots)) {
        if (from === to) continue;
        walk(from);
        walk(to, [cafe ? 'cafe' : 'house', from, 'to', to].join(' '));
      }
    }
    room.dispose();
  }
  return samples;
}

if (!process.versions.electron) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'mai-occlusion-'));
  const env = { ...process.env, MAI_ROOM_TEST: root };
  delete env.ELECTRON_RUN_AS_NODE;
  const child = require('node:child_process').spawnSync(
    require('electron'),
    [__filename, '--user-data-dir=' + root, '--force-device-scale-factor=1'],
    { env, stdio: 'inherit', timeout: 150000 }
  );
  process.exitCode = child.status ?? 1;
} else {
  const { app, BrowserWindow } = require('electron');
  app
    .whenReady()
    .then(async () => {
      const base = pathToFileURL(path.resolve(__dirname, '../src/renderer')).href + '/';
      const html = path.join(process.env.MAI_ROOM_TEST, 'scene.html');
      const scripts = ['pet/pet-catalog', 'pet/pet-sprites', 'studio/room-data', 'studio/cafe-data'];
      fs.writeFileSync(
        html,
        '<base href="' +
          base +
          '"><canvas width="192" height="208"></canvas>' +
          '<main style="width:800px"></main>' +
          scripts.map((s) => '<script src="' + s + '.js"></script>').join('')
      );
      const win = new BrowserWindow({ show: false, webPreferences: { backgroundThrottling: false } });
      await win.loadFile(html);
      const count = await win.webContents.executeJavaScript('(' + checkRooms.toString() + ')()');
      console.log('PASS', count, 'room occlusion samples');
      app.exit(0);
    })
    .catch((error) => {
      console.error(error);
      app.exit(1);
    });
}
