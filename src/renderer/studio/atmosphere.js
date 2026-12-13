(() => {
  const $ = (s) => document.querySelector(s);
  const film = document.createElement('canvas');
  film.className = 'air-film';
  const ctx = film.getContext('2d');
  const tracks = {
    train: 'wind',
    coast: 'birds',
    aquarium: 'wind',
    rain: 'wind',
    night: 'summer-night',
    house: 'waves'
  };
  let loop,
    key,
    far,
    pan,
    ac,
    playing = false,
    lastSound,
    tick;
  const fades = new Map();
  function stopFade(node) {
    const item = fades.get(node);
    if (item) {
      clearInterval(item.timer);
      node.volume = item.target;
      item.tail.pause();
      item.tail.removeAttribute('src');
      item.tail.load();
      fades.delete(node);
    }
  }
  function setLevel(node, value) {
    const item = fades.get(node);
    if (item) item.target = value;
    else node.volume = value;
  }
  function swap(node, name) {
    stopFade(node);
    if (!node.paused && node.readyState >= 2 && node.volume > 0) {
      const start = performance.now(),
        level = node.volume;
      const tail = new Audio(node.src);
      tail.loop = true;
      tail.volume = level;
      tail.currentTime = node.currentTime;
      tail.play().catch(() => {});
      const timer = setInterval(() => {
        const mix = Math.min(1, (performance.now() - start) / 700);
        tail.volume = level * (1 - mix);
        node.volume = fades.get(node).target * mix;
        if (mix === 1) stopFade(node);
      }, 35);
      fades.set(node, { timer, tail, target: level });
      node.volume = 0;
    }
    node.src = 'media/living/' + name + '.ogg';
  }
  function listen(scene, base, on) {
    setLevel(base, Number($('#base-level').value) / 100);
    playing = on;
    if (!on) {
      stopFade(base);
      stopFade(far);
      far?.pause();
      clearInterval(tick);
      tick = null;
      return;
    }
    if (!far) {
      far = new Audio();
      far.loop = true;
      try {
        ac = new AudioContext();
        pan = ac.createStereoPanner();
        ac.createMediaElementSource(far).connect(pan).connect(ac.destination);
      } catch {
        pan = null;
      }
    }
    if (ac?.state === 'suspended') ac.resume().catch(() => {});
    const sound = tracks[scene] || 'waves';
    if (sound !== lastSound) {
      swap(far, sound);
      lastSound = sound;
    }
    setLevel(far, Number($('#far-level').value) / 100);
    if (far.paused) far.play().catch(() => {});
    if (!tick)
      tick = setInterval(() => {
        if (pan) pan.pan.setTargetAtTime(Math.sin(performance.now() / 7300) * 0.65, ac.currentTime, 1);
        if (key === 'house' && Math.random() < 0.14) chime('focus');
      }, 2400);
  }
  function chime(id) {
    if (!playing || !ac) return;
    const at = ac.currentTime,
      vol = Number($('#near-level').value) / 100;
    const freq = { mail: 420, focus: 1030, memory: 186, sound: 660, wardrobe: 123, window: 750 }[id] || 510;
    const p = ac.createStereoPanner();
    const x = parseFloat(document.querySelector('.house-map [data-item="' + id + '"]')?.style.left);
    p.pan.value = Math.max(
      -1,
      Math.min(1, ((Number.isFinite(x) ? x : (window.MaiRoomData.pins[id]?.[0] ?? 50)) - 50) / 50)
    );
    p.connect(ac.destination);
    for (const multiple of [1, 2.04]) {
      const osc = ac.createOscillator(),
        gain = ac.createGain();
      osc.frequency.value = freq * multiple;
      gain.gain.setValueAtTime((vol * 0.14) / multiple, at);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.32);
      osc.connect(gain).connect(p);
      osc.start(at);
      osc.stop(at + 0.35);
    }
  }
  function oval(x, y, w, h, c) {
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.ellipse(x, y, w, h, 0, 0, 2 * Math.PI);
    ctx.fill();
  }
  function line(x, y, a, b, u, v, color, width = 1) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(a, b, u, v);
    ctx.stroke();
  }
  function render() {
    const t = performance.now() / 1000,
      w = film.width,
      h = film.height;
    ctx.clearRect(0, 0, w, h);
    if (key === 'train') {
      const dark = Math.min(1, Math.max(0, 4 * Math.sin(t * 0.29) - 3));
      ctx.fillStyle = 'rgba(14,18,44,' + 0.55 * dark + ')';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 4; i++) {
        const x = w + 340 - ((t * 520 + i * 410) % (w + 520));
        line(x, 0, x - 50, h * 0.5, x - 120, h, '#fff3cf14', 16 + dark * 26);
      }
      for (let i = 0; i < 10; i++)
        oval(w - ((i * 170 + t * 800) % w), h * 0.84 + Math.sin(t * 22) * 2, 54, 5, '#18223829');
    } else if (key === 'aquarium') {
      for (let i = 0; i < 24; i++) {
        const x = (i * 167 + Math.sin(t + i) * 20) % w;
        line(x, 0, x + 120, 100, x + 230, 350, '#c7fffe0a', 22);
        line(x, h * 0.72, x + 80, h * 0.72 + 22 * Math.sin(i + t), x + 120, h * 0.71, '#baffff22', 2);
      }
      for (let i = 0; i < 14; i++) {
        const x = ((i * 28 + t * 39) % (w + 70)) - 35,
          y = h * 0.33 + Math.sin(i * 7 + t * 0.7) * 29 + i * 3;
        oval(x, y, 10, 4, '#07245497');
        line(x - 8, y, x - 11, y, x - 15, y + Math.sin(t * 6 + i) * 4, '#07245497', 4);
      }
      for (let i = 0; i < 3; i++) {
        const x = 200 + i * 260 + Math.sin(t * 0.38 + i) * 45,
          y = 420 - i * 95 + Math.cos(t * 1.2 + i) * 13;
        for (let j = -2; j <= 2; j++)
          line(x + j * 5, y, x + j * 5 + Math.sin(t + j) * 9, y + 25, x + j * 6, y + 46, '#edddff77');
        oval(x, y, 21 + 3 * Math.sin(t + i), 13, '#f6cdff69');
      }
    } else if (key === 'coast') {
      for (let i = 0; i < 5; i++) {
        const x = ((t * 27 + i * 35) % (w + 80)) - 40,
          y = 52 + Math.sin(t + i) * 7 + i * 5;
        for (const d of [-1, 1])
          line(x, y, x + 5 * d, y - 6, x + d * 10, y + 4 * Math.sin(t * 4 + i), '#fffcedcf', 1.5);
      }
      for (let i = 0; i < 45; i++)
        oval(
          (i * 191 + t * 9) % w,
          h * 0.61 + (i % 8) * 7 + Math.sin(t + i) * 2,
          6 + 5 * Math.sin(i + t),
          1,
          '#fffbe55e'
        );
      const x = w - ((t * 9) % w);
      line(x, h * 0.58, x + 11, h * 0.6, x + 23, h * 0.58, '#344665bb', 4);
      oval(x + 11, h * 0.58 - 4, 4, 3, Math.sin(t * 3) > 0 ? '#ffdd88' : '#37485a');
    } else if (key === 'rain') {
      for (let i = 0; i < 35; i++) {
        const f = (t * 0.09 + i * 0.43) % 1,
          x = ((i * 119) % w) + Math.sin(f * 10) * 3,
          y = h * f * f;
        line(x - 2, y - 42, x + 2, y - 10, x, y, '#ecf6ff30', 1.4);
        oval(x, y, 1.6 + f * 2, 2 + f * 5, '#f4fbff69');
        if (f < 0.62) oval(x + 4 - f * 6, h * 0.62 ** 2, 2, 3, '#ecf6ff65');
      }
      oval(w * 0.75, h * 0.37, 95, 80, 'rgba(255,219,168,' + (0.05 + 0.04 * Math.sin(t)) + ')');
    }
  }
  function paint(scene, paused) {
    const next = !paused && ['rain', 'aquarium', 'train', 'coast'].includes(scene) ? scene : '';
    if (key === scene && !!loop === !!next) return;
    key = scene;
    clearInterval(loop);
    loop = null;
    film.remove();
    if (!next) return;
    film.width = 960;
    film.height = { train: 540, aquarium: 540, rain: 384, coast: 274 }[key];
    $('.room-view').append(film);
    render();
    loop = setInterval(render, 60);
  }
  window.maiAir = { listen, chime, paint, swap };
})();
