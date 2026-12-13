import * as T from '../../../node_modules/three/build/three.module.js';

// Room coordinates remain in Blender space. Only the outer group changes basis.
export function createWorld(view, actor, fail) {
  const renderer = new T.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' });
  const canvas = renderer.domElement;
  canvas.className = 'world';
  canvas.addEventListener('webglcontextlost', fail);
  const scene = new T.Scene(),
    root = new T.Group(),
    camera = new T.OrthographicCamera(-7.1, 7.1, 3.994, -3.994, 0.1, 60);
  root.rotation.x = -Math.PI / 2;
  scene.add(root);
  const { objects, anchors, pins } = window.MaiRoomData;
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
      if (['sky', 'lamp', 'talk', 'reel'].includes(name)) mat.emissive.copy(mat.color);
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
  const texture = new T.CanvasTexture(actor.querySelector('canvas'));
  texture.colorSpace = T.SRGBColorSpace;
  texture.magFilter = T.NearestFilter;
  texture.generateMipmaps = false;
  texture.minFilter = T.LinearFilter;
  const sprite = new T.Sprite(new T.SpriteMaterial({ map: texture, alphaTest: 0.1 }));
  sprite.center.set(0.5, 0);
  sprite.scale.set(1.66, 1.8, 1);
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
    sofa: [-2.16, -1.26],
    window: [-0.98, 0.43],
    wardrobe: [-2.05, 0.55],
    mail: [0.57, -0.95]
  };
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
  const dest = { yaw, pitch, zoom, center: center.clone() };
  const presets = {
    wide: [0.412, 0.47, 1, 0, 1.84, 0],
    desk: [0.25, 0.33, 1.65, -0.2, 1.59, -0.85],
    window: [0.095, 0.18, 1.64, 0.18, 2.15, -1.38]
  };
  function preset(key) {
    const [a, b, c, ...p] = presets[key];
    Object.assign(dest, { yaw: a, pitch: b, zoom: c });
    dest.center.set(...p);
  }
  canvas.onpointerdown = (e) => {
    drag = [e.clientX, e.clientY, dest.yaw, dest.pitch];
    canvas.setPointerCapture(e.pointerId);
  };
  canvas.onlostpointercapture = () => (drag = null);
  canvas.onpointermove = (e) => {
    if (drag) {
      dest.yaw = T.MathUtils.clamp(drag[2] + (drag[0] - e.clientX) / 460, -0.24, 0.98);
      dest.pitch = T.MathUtils.clamp(drag[3] + (e.clientY - drag[1]) / 460, 0.14, 0.74);
    }
  };
  canvas.onwheel = (e) => {
    e.preventDefault();
    dest.zoom = T.MathUtils.clamp(dest.zoom * Math.exp(-e.deltaY * 0.001), 0.8, 1.9);
  };
  const map = document.querySelector('.house-map');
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
    hit = id;
    since = performance.now();
    visit = spots[id] ? id : ['focus', 'talk', 'memory'].includes(id) ? 'desk' : 'rug';
    until = since + 10000;
  }
  const bases = new Map(
    root.children.map((m) => [
      m,
      { p: m.position.clone(), r: m.rotation.clone(), color: m.material?.color.clone() }
    ])
  );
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
    instances.push({ list, mesh });
  }
  const themes = {
    oak: ['d79867', 'f5ebd4', 'b76355'],
    sage: ['6ba798', 'feedd6', '41756d'],
    lilac: ['a38bbb', 'efe0f5', '775b91']
  };
  function update(next) {
    flowers.visible = next.ornament === 'flowers';
    boat.visible = next.ornament === 'boat';
    if (next.theme !== state.theme) {
      ['rug', 'curtain', 'sofa'].forEach((k, i) =>
        groups[k].forEach((o) =>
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
        : state.mail && Math.floor(t / 12000) % 4 === 1
          ? 'mail'
          : h < 6 || h >= 23
            ? 'sofa'
            : ['desk', 'window', 'rug', 'wardrobe', 'sofa'][Math.floor(Date.now() / 42000) % 5];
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
      actor.dataset.movePose = state.focus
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
    shadow.position.set(x, y, 0.111);
    texture.needsUpdate = true;
    project(actor, [x, y, 1.01]);
    actor.style.width = 9 * zoom + '%';
    actor.style.height = 22 * zoom + '%';
  }
  function draw(t) {
    raf = requestAnimationFrame(draw);
    if (t - last < 1000 / (state.economy ? 15 : 25) - 1) return;
    const dt = Math.min(0.15, (t - last) / 1000);
    last = t;
    const w = Math.min(state.economy ? 960 : 1920, Math.round(view.clientWidth * devicePixelRatio));
    if (!w) return;
    if (canvas.width !== w) renderer.setSize(w, Math.round((w * 9) / 16), false);
    const k = 1 - Math.exp(-8 * dt);
    yaw += (dest.yaw - yaw) * k;
    pitch += (dest.pitch - pitch) * k;
    zoom += (dest.zoom - zoom) * k;
    center.lerp(dest.center, k);
    camera.zoom = zoom;
    camera.updateProjectionMatrix();
    camera.position.setFromSphericalCoords(19.58, Math.PI / 2 - pitch, yaw).add(center);
    camera.lookAt(center);
    camera.updateMatrixWorld();
    const now = new Date(),
      h = now.getHours() + now.getMinutes() / 60 + now.getSeconds() / 3600;
    const light = T.MathUtils.smoothstep(Math.sin(((h - 6) * Math.PI) / 12), -0.19, 0.34);
    const day = light * (state.rain ? 0.62 : 1);
    sun.position.set((h - 12) * 1.2, 5 + day * 4, 3);
    sun.intensity = day * 1.92;
    ambient.intensity = 0.68 + day * 1.12;
    ambient.color.set(0x8698ef).lerp(new T.Color(0xfff7e7), day);
    lamp.intensity = state.lamp ? 7 - day * 4 : 0;
    for (const o of groups.lamp) o.material.emissiveIntensity = state.lamp ? 0.85 : 0;
    precipitation.visible = state.snow || state.rain;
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
    groups.curtain.forEach((o, i) => {
      o.rotation.x = 0.045 * Math.sin(t / 1300 + i * 0.38);
      o.position.y = 2.29 + o.rotation.x * 1.2;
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
      if (a === 1) hit = '';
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
    for (const { list, mesh } of instances) {
      if (!mesh.parent.visible) continue;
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
      if (fps < 10) state.economy = true;
    }
  }
  visit = 'rug';
  until = performance.now() + 4800;
  const original = actor.parentElement,
    marker = actor.nextSibling;
  map.append(actor);
  view.append(canvas);
  view.classList.add('live-world');
  raf = requestAnimationFrame(draw);
  return {
    update,
    interact,
    preset,
    metrics: () => ({ fps: fps.toFixed(1), width: canvas.width, calls: renderer.info.render.calls }),
    dispose() {
      cancelAnimationFrame(raf);
      canvas.removeEventListener('webglcontextlost', fail);
      canvas.remove();
      view.classList.remove('live-world');
      original.insertBefore(actor, marker);
      actor.removeAttribute('style');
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
      for (const g of Object.values(meshes)) g.dispose();
      for (const m of materials.values()) m.dispose();
      weatherMat.dispose();
      sun.shadow.dispose();
      texture.dispose();
      sprite.material.dispose();
      shadow.geometry.dispose();
      shadow.material.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    }
  };
}
