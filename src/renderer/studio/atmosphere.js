(() => {
  const $ = (s) => document.querySelector(s);
  const tracks = {
    train: 'wind',
    coast: 'birds',
    aquarium: 'wind',
    rain: 'wind',
    night: 'summer-night',
  };
  let far,
    pan,
    ac,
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
      }, 2400);
  }
  window.maiAir = { listen, swap };
})();
