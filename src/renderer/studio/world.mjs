import * as T from '../../../node_modules/three/build/three.module.js';

// Room coordinates remain in Blender space. Only the outer group changes basis.
export function createWorld(
  view,
  actor,
  fail,
  { compact = false, cafe = false, previous = null, mini = false } = {}
) {
  const framing = cafe ? 14.2 / 15.8 : 1;
  let fastUntil = 0,
    slow = 0,
    healthy = 0,
    autoLow = false,
    lastTexture = -1,
    lastFrame = '',
    lastActivity = performance.now();
  function wake() {
    lastActivity = performance.now();
    fastUntil = lastActivity + 1100;
  }
  const savedCamera = previous?.cafe === cafe ? previous.camera : null;
  const renderer = new T.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' });
  const canvas = renderer.domElement;
  canvas.className = 'world';
  canvas.addEventListener('webglcontextlost', fail);
  const scene = new T.Scene(),
    root = new T.Group(),
    camera = new T.OrthographicCamera(-7.1, 7.1, 3.994, -3.994, 0.1, 60);
  root.rotation.x = -Math.PI / 2;
  scene.add(root);
  const { objects, anchors, pins } = cafe ? window.MaiCafeData : window.MaiRoomData;
  const maps = [];
  function surface(fabric) {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = '#fff';
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 256; i++) {
      g.strokeStyle = 'rgba(90,53,24,' + (0.035 + 0.04 * Math.sin(i * 34)) + ')';
      g.beginPath();
      g.moveTo(0, i);
      g.bezierCurveTo(90, i + (fabric ? 0 : 12), 160, i - (fabric ? 0 : 8), 256, i);
      g.stroke();
      if (fabric && i % 3 === 0) g.fillRect(i, 0, 1, 256);
    }
    const map = new T.CanvasTexture(c);
    map.colorSpace = T.SRGBColorSpace;
    maps.push(map);
    return map;
  }
  const grain = surface(false),
    linen = surface(true);
  const groups = {},
    materials = new Map();
  const meshes = {
    cube: new T.BoxGeometry(),
    orb: new T.SphereGeometry(0.5, 16, 10),
    tube: new T.CylinderGeometry(0.5, 0.5, 1, 20).rotateX(Math.PI / 2),
    shade: new T.CylinderGeometry(0.24, 0.5, 1, 20).rotateX(Math.PI / 2)
  };
  // Bevel large furniture in object space so nonuniform scales keep soft corners.
  function box(size, radius) {
    const r = Math.min(...size.map((n) => n * 0.49), radius);
    const key = [...size, r].join(',');
    if (meshes[key]) return meshes[key];
    const g = new T.BoxGeometry(...size, 5, 5, 5);
    const p = g.attributes.position,
      n = g.attributes.normal;
    const point = new T.Vector3(),
      inside = new T.Vector3();
    for (let i = 0; i < p.count; i++) {
      point.fromBufferAttribute(p, i);
      // Reserve two subdivisions for each rounded edge.
      for (let axis = 0; axis < 3; axis++) {
        const value = point.getComponent(axis),
          half = size[axis] / 2;
        const step = Math.round(((half - Math.abs(value)) * 5) / size[axis]);
        const boundary = half - r;
        inside.setComponent(axis, Math.sign(value) * boundary);
        point.setComponent(axis, Math.sign(value) * (boundary + r * (1 - step / 2)));
      }
      point.sub(inside).normalize();
      n.setXYZ(i, point.x, point.y, point.z);
      point.multiplyScalar(r).add(inside);
      p.setXYZ(i, point.x, point.y, point.z);
    }
    return (meshes[key] = g);
  }
  for (const [name, kind, pos, size, color, rot, bevel] of objects) {
    const key = name + color;
    if (!materials.has(key)) {
      const mat = new T.MeshStandardMaterial({ color: '#' + color, roughness: 0.86 });
      if (['sky', 'lamp', 'fairy', 'talk', 'reel'].includes(name)) mat.emissive.copy(mat.color);
      if (['joinery', 'wall', 'desk', 'wardrobe', 'knowledge'].includes(name)) mat.map = grain;
      if (['sofa', 'curtain', 'rug'].includes(name)) mat.map = linen;
      materials.set(key, mat);
    }
    const rounded = kind === 'cube' && bevel >= 0.03 && Math.min(...size) > 0.09;
    const o = new T.Mesh(rounded ? box(size, bevel) : meshes[kind], materials.get(key));
    o.position.set(...pos);
    o.rotation.set(...rot, 'ZYX');
    if (!rounded) o.scale.set(...size);
    o.castShadow = name !== 'sky';
    o.receiveShadow = true;
    root.add(o);
    (groups[name] ??= []).push(o);
  }
  const sun = new T.DirectionalLight(0xffecd9, 2),
    ambient = new T.HemisphereLight(0xfffaff, 0xf5bbad, 1.55);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, { top: 6, bottom: -6, left: -6, right: 6, near: 0.1, far: 30 });
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.normalBias = 0.025;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.autoUpdate = false;
  const lamp = new T.PointLight(0xffac53, 3, 6);
  lamp.position.set(...anchors.desk);
  root.add(lamp);
  scene.add(sun, ambient);
  const decorations = { flowers: new T.Group(), boat: new T.Group() };
  for (const group of Object.values(decorations)) {
    group.position.set(1.89, 2.42, 1.18);
    root.add(group);
  }
  function prop(group, shape, pos, size, color, tilt = 0) {
    if (!materials.has(color)) materials.set(color, new T.MeshStandardMaterial({ color }));
    const item = new T.Mesh(meshes[shape], materials.get(color));
    item.position.set(...pos);
    item.scale.set(...size);
    item.rotation.y = tilt;
    group.add(item);
  }
  const { flowers, boat } = decorations;
  prop(flowers, 'orb', [0, 0, 0.17], [0.32, 0.32, 0.39], 0xe1b985);
  for (let i = -1; i <= 1; i++) {
    prop(flowers, 'tube', [i * 0.09, 0, 0.43], [0.019, 0.019, 0.45], 0x205847, i * 0.42);
    for (let j = 0; j < 5; j++)
      prop(
        flowers,
        'orb',
        [i * 0.17 + 0.064 * Math.sin(j * 1.257), -0.03, 0.69 - i * i * 0.1 + 0.064 * Math.cos(j * 1.257)],
        [0.095, 0.088, 0.1],
        i === 0 ? 0xfff4eb : 0xf38288
      );
  }
  prop(boat, 'orb', [0, 0, 0.083], [0.72, 0.25, 0.21], 0x943e21);
  prop(boat, 'tube', [0, 0, 0.41], [0.024, 0.024, 0.55], 0xfed796);
  for (let i = 0; i < 13; i++)
    prop(boat, 'cube', [0.105 - i * 0.007, 0, 0.22 + i * 0.034], [0.38 - 0.027 * i, 0.04, 0.035], 0xfff0da);
  const precipitation = new T.Group();
  root.add(precipitation);
  const weatherMat = new T.MeshBasicMaterial({ color: 0xdff6ff, transparent: true, opacity: 0.75 });
  for (let i = 0; i < 68; i++) {
    const particle = new T.Mesh(meshes.orb, weatherMat);
    particle.position.set(((i * 29) % 67) / 15 - 2.16, 2.64, 2.5);
    precipitation.add(particle);
  }
  const source = actor.matches('canvas') ? actor : actor.querySelector('canvas');
  const texture = new T.CanvasTexture(source);
  texture.colorSpace = T.SRGBColorSpace;
  texture.magFilter = T.NearestFilter;
  texture.generateMipmaps = false;
  texture.minFilter = T.LinearFilter;
  // A camera-facing Sprite tilts back through the desk when viewed from above.
  // Keep the feet anchored and the plane upright so furniture can still occlude it.
  const sprite = new T.Mesh(
    new T.PlaneGeometry(1.66, 1.8).translate(0, 0.9, 0),
    new T.MeshBasicMaterial({ map: texture, alphaTest: 0.1, transparent: true })
  );
  scene.add(sprite);
  const shadow = new T.Mesh(
    new T.CircleGeometry(1, 32),
    new T.MeshBasicMaterial({ color: 0x25122f, transparent: true, opacity: 0.32 })
  );
  shadow.scale.set(0.46, 0.29, 1);
  root.add(shadow);
  const spots = {
    rug: [-0.49, -1.15],
    desk: [-0.42, 0.39],
    // The sofa edge is x = -2.19. Allow for the width of the animated frames.
    sofa: [-1.72, -1.26],
    window: [-0.98, 0.43],
    wardrobe: [-1.72, 0.38],
    mail: [0.57, -0.95]
  };
  // Leave a clear walking lane between the cafe counter and the round tables.
  if (cafe)
    Object.assign(spots, {
      window: [-1.36, -0.62],
      desk: [-0.54, -0.44],
      sofa: [-1.49, -1.68],
      wardrobe: [-1.48, -0.23],
      mail: [0.49, -0.78]
    });
  let x = -0.49,
    y = -1.15,
    route = [],
    goal = '',
    state = {},
    drag,
    raf,
    last = 0,
    fps = 0,
    count = 0,
    start = performance.now(),
    shadowTime = -Infinity;
  let yaw = 0.412,
    pitch = 0.47,
    zoom = 1,
    center = new T.Vector3(0, 1.84, 0);
  if (savedCamera) {
    ({ yaw, pitch, zoom } = savedCamera);
    center.fromArray(savedCamera.center);
  }
  if (previous?.cafe === cafe) {
    x = previous.x;
    y = previous.y;
  }
  const dest = { yaw, pitch, zoom, center: center.clone() };
  const presets = {
    wide: [0.412, 0.47, 1, 0, 1.84, 0],
    desk: [0.25, 0.33, 1.65, -0.2, 1.59, -0.85],
    window: [0.095, 0.18, 1.64, 0.18, 2.15, -1.38]
  };
  function preset(key) {
    wake();
    const [a, b, c, ...p] = presets[key];
    Object.assign(dest, { yaw: a, pitch: b, zoom: c });
    dest.center.set(...p);
  }
  canvas.onpointerdown = (e) => {
    wake();
    drag = [e.clientX, e.clientY, dest.yaw, dest.pitch];
    canvas.setPointerCapture(e.pointerId);
  };
  canvas.onlostpointercapture = () => (drag = null);
  canvas.onpointermove = (e) => {
    if (drag) {
      wake();
      dest.yaw = T.MathUtils.clamp(drag[2] + (drag[0] - e.clientX) / 460, -0.24, 0.98);
      dest.pitch = T.MathUtils.clamp(drag[3] + (e.clientY - drag[1]) / 460, 0.14, 0.74);
    }
  };
  canvas.onwheel = (e) => {
    e.preventDefault();
    wake();
    dest.zoom = T.MathUtils.clamp(dest.zoom * Math.exp(-e.deltaY * 0.001), 0.8, 1.9);
  };
  const map = compact ? document.createElement('div') : document.querySelector('.house-map');
  const artifacts = {
    birthday: 'rug',
    holiday: 'window',
    bookmark: 'knowledge',
    stamp: 'calendar',
    book: 'knowledge',
    letter: 'memory',
    blossom: 'plant',
    photo: 'album'
  };
  const point = new T.Vector3();
  function project(el, a, dx = 0, dz = 0) {
    point.set(a[0] + dx, a[2] + dz, -a[1]).project(camera);
    el.style.left = 50 + point.x * 50 + '%';
    el.style.top = 50 - point.y * 50 + '%';
    el.style.visibility = Math.abs(point.x) > 0.96 || Math.abs(point.y) > 0.93 ? 'hidden' : '';
  }
  let hit = '',
    since = 0,
    visit = '',
    until = 0;
  function interact(id) {
    if (hit) resetHit();
    wake();
    hit = id;
    since = performance.now();
    visit = spots[id] ? id : ['focus', 'talk', 'memory'].includes(id) ? 'desk' : 'rug';
    until = since + 10000;
  }
  const bases = new Map(
    root.children.map((m) => [
      m,
      {
        size: m.scale.clone(),
        p: m.position.clone(),
        r: m.rotation.clone(),
        color: m.material?.color.clone()
      }
    ])
  );
  function resetHit() {
    for (const o of groups[hit] || []) {
      const base = bases.get(o);
      o.position.copy(base.p);
      o.rotation.copy(base.r);
      o.material.emissiveIntensity = 1;
    }
    hit = '';
  }
  // Keep the Blender meshes as transforms. Batch identical material/geometry
  // pairs, including the rain, waves and individual books, into one draw each.
  const batches = new Map();
  for (const o of [...root.children, ...precipitation.children]) {
    if (!o.isMesh || o === shadow) continue;
    const key = o.geometry.id + ':' + o.material.id;
    if (!batches.has(key)) batches.set(key, []);
    batches.get(key).push(o);
  }
  const instances = [];
  for (const list of batches.values()) {
    if (list.length < 2) continue;
    const first = list[0],
      mesh = new T.InstancedMesh(first.geometry, first.material, list.length);
    mesh.castShadow = first.castShadow;
    mesh.receiveShadow = first.receiveShadow;
    mesh.frustumCulled = false;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    first.parent.add(mesh);
    for (const o of list) o.visible = false;
    instances.push({
      list,
      mesh,
      staticGroup: list.every(
        (o) =>
          groups.wall.includes(o) ||
          groups.terrace?.includes(o) ||
          groups.joinery?.includes(o) ||
          groups.fairy?.includes(o)
      )
    });
  }
  const pane = new T.Mesh(new T.PlaneGeometry(cafe ? 8.2 : 5.32, 2.748), new T.MeshBasicMaterial());
  pane.rotation.x = Math.PI / 2;
  pane.position.set(0, 2.716, 2.536);
  root.add(pane);
  pane.visible = false;
  const bay = new T.TextureLoader().load(new URL('./bay.png', import.meta.url).href, () => {
    pane.visible = true;
    wake();
  });
  bay.colorSpace = T.SRGBColorSpace;
  pane.material.map = bay;
  maps.push(bay);
  const themes = {
    spring: ['e8a7ac', 'ffe8ef', 'bf708a'],
    winter: ['852b39', 'fff7ed', 'a73e33'],
    festival: ['e89345', 'fbd79a', '405479'],
    city: ['615d93', '9677bb', '343a78'],
    rain: ['394663', '95b4bf', '385867'],
    oak: ['d79867', 'f5ebd4', 'b76355'],
    sage: ['6ba798', 'feedd6', '41756d'],
    lilac: ['a38bbb', 'efe0f5', '775b91']
  };
  let closure = 0;
  const planter = new T.Group(),
    sprout = new T.Group(),
    bloom = new T.Group();
  root.add(planter);
  planter.add(sprout);
  sprout.add(bloom);
  planter.position.set(-1.55, 2.34, 1.17);
  prop(planter, 'tube', [0, 0, 0.12], [0.31, 0.31, 0.24], 0xbb6450);
  sprout.position.z = 0.22;
  prop(sprout, 'tube', [0, 0, 0.25], [0.021, 0.021, 0.52], 0x337744);
  for (let i = 0; i < 4; i++)
    prop(
      sprout,
      'orb',
      [i % 2 ? 0.1 : -0.1, 0, 0.09 + i * 0.09],
      [0.23, 0.12, 0.1],
      0x6caa60,
      i % 2 ? -0.46 : 0.46
    );
  for (let i = 0; i < 6; i++)
    prop(
      bloom,
      'orb',
      [Math.cos((i * Math.PI) / 3) * 0.1, 0, 0.54 + Math.sin((i * Math.PI) / 3) * 0.1],
      [0.15, 0.09, 0.15],
      0xf2a0c8
    );
  prop(bloom, 'orb', [0, -0.05, 0.54], [0.13, 0.1, 0.13], 0xffc356);
  const gift = new T.Group();
  root.add(gift);
  prop(gift, 'cube', [0, 0, 0.16], [0.46, 0.38, 0.32], 0xab3d4c);
  prop(gift, 'cube', [0, 0, 0.34], [0.5, 0.4, 0.08], 0xf6bc76);
  prop(gift, 'cube', [0, 0, 0.21], [0.08, 0.411, 0.43], 0xffe2af);
  const tv = new T.Mesh(new T.PlaneGeometry(1.46, 0.821), new T.MeshBasicMaterial({ color: 0xffffff }));
  tv.rotation.x = Math.PI / 2;
  tv.position.set(3.04, -0.72, 1.57);
  tv.visible = false;
  root.add(tv);
  let screen;
  function update(next) {
    if (next.video !== screen) {
      tv.material.map?.dispose();
      screen = next.video;
      tv.visible = !!screen;
      tv.material.map = screen ? new T.VideoTexture(screen) : null;
      if (screen) tv.material.map.colorSpace = T.SRGBColorSpace;
      tv.material.needsUpdate = true;
    }
    const position =
      next.position === 'table'
        ? [0.27, 1.07, 1.285]
        : next.position === 'left'
          ? [-1.89, 2.44, 1.18]
          : [1.89, 2.42, 1.18];
    for (const item of [gift, flowers, boat]) item.position.set(...position);
    planter.visible = !!next.seed;
    sprout.scale.setScalar((next.stage || 0) / 4);
    bloom.visible = next.stage === 4 && next.seed !== 'mint';
    bloom.children[0].material.color.set(next.seed === 'lavender' ? 0xab91e9 : 0xf2a0c8);
    gift.visible = next.ornament === 'gift' || !!next.delivery;
    if (next.delivery) gift.position.set(0.18, -0.74, 0.13);
    groups.rug.forEach((o, i) => {
      o.scale.x =
        next.rug === 'off'
          ? 0
          : next.rug === 'plain'
            ? 2.1
            : objects.find(
                (row) => row[2][0] === o.position.x && row[2][2] === o.position.z && row[0] === 'rug'
              )?.[3][0] || 2.8;
    });
    for (const o of groups.inlay || [])
      o.scale.copy(bases.get(o).size).multiplyScalar(['plain', 'off'].includes(next.rug) ? 0 : 1);
    for (const o of groups.upholstery || [])
      o.scale.copy(bases.get(o).size).multiplyScalar(['chair', 'bench'].includes(next.seat) ? 0 : 1);
    groups.sofa.forEach((o, i) => {
      const base = bases.get(o);
      const ratio = next.seat === 'chair' ? 0.55 : 1;
      o.scale.y = base.size.y * ratio;
      o.position.y = -0.63 + (base.p.y + 0.63) * ratio;
      o.scale.z = next.seat === 'bench' && i > 0 ? 0.04 : base.size.z;
      o.position.z = next.seat === 'bench' && i > 0 ? 0.43 : base.p.z;
    });
    flowers.visible = next.ornament === 'flowers';
    boat.visible = next.ornament === 'boat';
    if (next.theme !== state.theme) {
      ['rug', 'curtain', 'sofa'].forEach((k, i) =>
        (groups[k] || []).forEach((o) =>
          o.material.color
            .copy(bases.get(o).color)
            .lerp(new T.Color('#' + themes[next.theme][i]), next.theme === 'oak' ? 0 : 0.54)
        )
      );
    }
    state = next;
  }
  function move(t, dt, h) {
    const target = state.focus
      ? 'desk'
      : t < until
        ? visit
        : state.spot || (state.mail ? 'mail' : h < 6 || h >= 23 ? 'sofa' : 'rug');
    if (target !== goal) {
      goal = target;
      route = [];
      if (y > 0) route.push([x, -0.62]);
      if (spots[goal][1] > 0) route.push([spots[goal][0], -0.62]);
      route.push(spots[goal]);
    }
    if (route.length) {
      const [a, b] = route[0],
        d = Math.hypot(a - x, b - y),
        k = Math.min(1, (dt * 1.28) / (d || 1));
      actor.dataset.movePose = a < x ? 'runLeft' : 'runRight';
      x += (a - x) * k;
      y += (b - y) * k;
      if (d < 0.025) route.shift();
    } else
      actor.dataset.movePose =
        state.activity === 'movie'
          ? 'idle'
          : state.activity === 'read'
            ? 'study'
            : state.activity === 'tea'
              ? 'snack'
              : state.focus
                ? ''
                : goal === 'sofa'
                  ? 'sleep'
                  : goal === 'desk'
                    ? 'outfitPrimary'
                    : goal === 'window'
                      ? 'outfitSecondary'
                      : 'idle';
    sprite.visible = shadow.visible = !actor.hidden;
    sprite.position.set(x, 0.115, -y);
    sprite.rotation.y = yaw;
    sprite.scale.y = 1 / Math.cos(pitch);
    shadow.position.set(x, y, 0.111);
    const frame = source.dataset.spriteFrame;
    if (frame ? frame !== lastFrame : t - lastTexture > 90) {
      texture.needsUpdate = true;
      lastFrame = frame;
      lastTexture = t;
    }
    if (compact) return;
    project(actor, [x, y, 1.01]);
    actor.style.width = 9 * zoom + '%';
    actor.style.height = 22 * zoom + '%';
  }
  function draw(t) {
    raf = requestAnimationFrame(draw);
    const low = state.economy || autoLow;
    const rate = mini
      ? 12
      : low
        ? 15
        : t < fastUntil
          ? 60
          : t - lastActivity > 25000 && !route.length
            ? 15
            : 30;
    if (t - last < 1000 / rate - 1.8) return;
    const dt = Math.min(0.15, (t - last) / 1000);
    last = t;
    const w = Math.min(mini ? 560 : low ? 960 : 1920, Math.round(view.clientWidth * devicePixelRatio));
    if (!w) return;
    if (canvas.width !== w) renderer.setSize(w, Math.round((w * 9) / 16), false);
    const k = 1 - Math.exp(-8 * dt);
    yaw += (dest.yaw - yaw) * k;
    pitch += (dest.pitch - pitch) * k;
    zoom += (dest.zoom - zoom) * k;
    center.lerp(dest.center, k);
    camera.zoom = zoom * framing;
    camera.updateProjectionMatrix();
    camera.position.setFromSphericalCoords(19.58, Math.PI / 2 - pitch, yaw).add(center);
    camera.lookAt(center);
    if (cafe) camera.position.y += 0.22;
    camera.updateMatrixWorld();
    const now = new Date(),
      h = state.evening ? 18.2 : now.getHours() + now.getMinutes() / 60 + now.getSeconds() / 3600;
    const light = T.MathUtils.smoothstep(Math.sin(((h - 6) * Math.PI) / 12), -0.19, 0.34);
    const day = light * (state.rain ? 0.62 : 1);
    pane.material.color
      .set(0x414576)
      .lerp(new T.Color(0xffb586), 4 * light * (1 - light))
      .lerp(new T.Color(0xffffff), day);
    for (const o of groups.fairy || []) o.material.emissiveIntensity = 0.23 + (1 - day) * 1.3;
    sun.position.set((h - 12) * 1.2, 5 + day * 4, 3);
    sun.intensity = day * 1.92;
    ambient.intensity = 0.68 + day * 1.12;
    ambient.color.set(0x8698ef).lerp(new T.Color(0xfff7e7), day);
    lamp.intensity = state.lamp ? 7 - day * 4 : 0;
    for (const o of groups.lamp) o.material.emissiveIntensity = state.lamp ? 0.85 : 0;
    precipitation.visible = Boolean(state.snow || state.rain);
    if (precipitation.visible)
      precipitation.children.slice(0, 68).forEach((o, i) => {
        o.position.z = 3.82 - ((t * (state.snow ? 0.00045 : 0.002) + i * 0.817) % 2.4);
        o.position.x = ((i * 29) % 67) / 15 - 2.16 + Math.sin(t / 900 + i) * 0.07;
        if (state.snow) o.scale.setScalar(0.044);
        else o.scale.set(0.014, 0.014, 0.119);
      });
    const sky = groups.sky;
    sky[1].material.color
      .set(0x212348)
      .lerp(new T.Color(0xffaf86), 4 * light * (1 - light))
      .lerp(new T.Color(0x8ad4ff), light);
    if (state.rain) sky[1].material.color.lerp(new T.Color(0x475e85), 0.66);
    sky[1].material.emissive.copy(sky[1].material.color);
    sky[0].material.emissiveIntensity = 0.06 + day * 0.6;
    sky[2].visible = !state.rain;
    sky[2].position.x = 1.75 * Math.sin(((h - 12) * Math.PI) / 12);
    sky[2].material.emissive.set(day > 0.26 ? 0xffde72 : 0xcbeaff);
    for (let i = 3; i < 75; i++) sky[i].scale.x = 0.12 + 0.09 * Math.sin(i + t / 800);
    closure += ((state.curtain ? 1 : 0) - closure) * (1 - Math.exp(-2.6 * dt));
    (groups.curtain || []).forEach((o, i) => {
      o.rotation.x = 0.045 * Math.sin(t / 1300 + i * 0.38);
      o.position.y = 2.29 + o.rotation.x * 1.2;
      const base = bases.get(o).p.x;
      o.position.x = T.MathUtils.lerp(base, Math.sign(base) * (0.19 + (i % 6) * 0.39), closure);
      o.scale.x = T.MathUtils.lerp(0.127, 0.5, closure);
    });
    groups.plant.forEach((o, i) => {
      if (o.geometry === meshes.orb) o.rotation.y = bases.get(o).r.y + 0.05 * Math.sin(t / 720 + i);
    });
    boat.rotation.y = Math.sin(t / 1050) * 0.08;
    if (t - shadowTime > 700) {
      shadowTime = t;
      renderer.shadowMap.needsUpdate = true;
    }
    groups.focus[2].rotation.y = (h * Math.PI) / 6;
    groups.focus[3].rotation.y = (now.getMinutes() * Math.PI) / 30;
    if (hit) {
      const a = T.MathUtils.clamp((t - since) / 520, 0, 1),
        b = Math.sin(a * Math.PI);
      (groups[hit] || []).forEach((o, i) => {
        const base = bases.get(o);
        if (hit === 'wardrobe' && i >= 1 && i <= 3) {
          o.position.y = base.p.y + 0.78 * b;
          o.position.x = base.p.x + 0.14 * b;
        } else if (hit === 'mail' && i) o.position.z = base.p.z + 0.28 * b;
        else if (hit === 'sound') o.position.x = base.p.x + 0.04 * Math.sin(8 * Math.PI * a) * b;
        else if (hit === 'reel' || hit === 'talk' || hit === 'moments') o.material.emissiveIntensity = 1 + b;
        else if (hit === 'focus') o.position.x = base.p.x + 0.04 * Math.sin(12 * Math.PI * a) * b;
        else if (hit === 'memory' || hit === 'album') o.rotation.x = base.r.x + b * 0.65;
        else o.position.z = base.p.z + b * 0.13;
      });
      if (a === 1) resetHit();
    }
    move(t, dt, h);
    for (const el of map.children) {
      if (el === actor) continue;
      const id = el.dataset.item;
      if (id) project(el, anchors[id]);
      else
        project(
          el,
          anchors[artifacts[el.dataset.treasure]],
          0.24,
          el.dataset.treasure === 'book' ? -0.5 : 0.45
        );
    }
    for (const batch of instances) {
      const { list, mesh } = batch;
      if (!mesh.parent.visible || batch.done) continue;
      batch.done = batch.staticGroup;
      list.forEach((o, i) => {
        o.updateMatrix();
        mesh.setMatrixAt(i, o.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
    }
    renderer.render(scene, camera);
    count++;
    if (t - start >= 1500) {
      fps = (count * 1000) / (t - start);
      count = 0;
      start = t;
      slow = fps < 11 ? slow + 1 : 0;
      healthy = fps >= 14 ? healthy + 1 : 0;
      if (slow >= 2) autoLow = true;
      if (healthy >= 6 && autoLow) {
        autoLow = false;
        healthy = 0;
      }
    }
  }
  visit = 'rug';
  until = previous || compact ? 0 : performance.now() + 3200;
  const original = actor.parentElement,
    marker = actor.nextSibling;
  if (!compact) map.append(actor);
  view.append(canvas);
  view.classList.add('live-world');
  raf = requestAnimationFrame(draw);
  return {
    update,
    interact,
    preset,
    snapshot: () => ({
      cafe,
      x,
      y,
      camera: { yaw: dest.yaw, pitch: dest.pitch, zoom: dest.zoom, center: dest.center.toArray() }
    }),
    metrics: () => ({ fps: fps.toFixed(1), width: canvas.width, calls: renderer.info.render.calls }),
    dispose() {
      cancelAnimationFrame(raf);
      canvas.removeEventListener('webglcontextlost', fail);
      canvas.remove();
      view.classList.remove('live-world');
      if (!compact) {
        original.insertBefore(actor, marker);
        actor.removeAttribute('style');
      }
      pane.material.dispose();
      tv.geometry.dispose();
      tv.material.map?.dispose();
      tv.material.dispose();
      maps.forEach((m) => m.dispose());
      delete actor.dataset.movePose;
      for (const el of map.children) {
        el.style.visibility = '';
        const p = pins[el.dataset.item] || el.dataset.origin?.split(',');
        if (p) {
          el.style.left = p[0] + '%';
          el.style.top = p[1] + '%';
        }
      }
      for (const { mesh } of instances) mesh.dispose();
      for (const o of bases.keys())
        if (o.isMesh && !Object.values(meshes).includes(o.geometry) && o !== shadow) o.geometry.dispose();
      for (const g of Object.values(meshes)) g.dispose();
      for (const m of materials.values()) m.dispose();
      weatherMat.dispose();
      sun.shadow.dispose();
      texture.dispose();
      sprite.geometry.dispose();
      sprite.material.dispose();
      shadow.geometry.dispose();
      shadow.material.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    }
  };
}
