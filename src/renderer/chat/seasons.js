(() => {
  const room = document.querySelector('#quiet-room');
  const actor = document.querySelector('#room-actor');
  const caption = actor.querySelector('span');
  const art = {
    station: ['樱花车站', '下一班还有几分钟。陪我看看花吧。'],
    campus: ['春日校园', '放学了。今天走远一点的那条路？'],
    beach: ['夏日海风', '鞋子往后放一点。浪要来了。'],
    lanterns: ['夏日祭典', '慢点走，灯还要亮好一会儿呢。'],
    ginkgo: ['银杏小径', '这片叶子不错，留着做书签吧。'],
    library: ['黄昏图书馆', '靠窗还有两个位子。'],
    snow: ['窗外初雪', '冷的话，再靠近一点也没关系。'],
    lights: ['圣诞灯街', '这条街的灯，果然还是晚上好看。']
  };
  function scenic(key) {
    return Object.hasOwn(art, key);
  }
  // Posters and clips share the same frame. Size in physical pixels even when
  // moving between monitors with different scaling and the same CSS dimensions.
  const view = room.querySelector('.room-view');
  function fitRoom(key = view.dataset.landscape) {
    if (!room.open || !key) return;
    const [w, h] = ['house', 'train', 'aquarium'].includes(key)
      ? [1920, 1080]
      : scenic(key)
        ? [1672, 941]
        : key === 'coast'
          ? [2100, 600]
          : ['tea', 'desk'].includes(key)
            ? [2184, 728]
            : [1980, 792];
    const scale = Math.min(innerWidth / w, innerHeight / h, 1.2 / devicePixelRatio);
    const spare = Math.max(0, innerHeight - h * scale);
    const top = Math.min(innerHeight * 0.13, spare / 2);
    room.style.setProperty('--frame-width', w * scale + 'px');
    room.style.setProperty('--frame-height', h * scale + 'px');
    room.style.setProperty('--frame-top', top + 'px');
    room.toggleAttribute('data-wide-art', spare - top >= 195);
  }
  new ResizeObserver(() => fitRoom()).observe(room);
  function watchDensity() {
    matchMedia('(resolution: ' + devicePixelRatio + 'dppx)').addEventListener(
      'change',
      () => {
        fitRoom();
        watchDensity();
      },
      { once: true }
    );
  }
  watchDensity();
  function backdrop(node, key) {
    if (key === 'house') {
      node.style.backgroundImage = 'url("media/living/house/' + window.seasideLight() + '.png")';
      return;
    }
    const index = Object.keys(art).indexOf(key);
    if (index < 0) {
      node.style.backgroundImage = 'url("media/living/' + key + '.jpg")';
      return;
    }
    const sheet = index < 4 ? 'spring-summer' : 'fall-winter';
    node.style.backgroundImage = 'url("media/living/' + sheet + '.png")';
    node.style.backgroundSize = '202% 202%';
    node.style.backgroundPosition =
      (index % 2 ? '99.5%' : '0.5%') + ' ' + (index % 4 >= 2 ? '99.5%' : '0.5%');
  }
  function landscape(host, key) {
    if (host === view) fitRoom(key);
    host.querySelector('.season-art')?.remove();
    if (!scenic(key)) {
      backdrop(host, key);
      return;
    }
    host.style.backgroundImage = 'none';
    const layer = host.ownerDocument.createElement('div');
    layer.className = 'season-art';
    if (host === view) layer.style.backgroundImage = 'url("media/living/seasons/' + key + '.png")';
    else backdrop(layer, key);
    host.prepend(layer);
    const effect = ['station', 'campus', 'ginkgo', 'lights', 'snow'].includes(key) ? 'drift' : 'shine';
    for (let i = 0; i < (effect === 'drift' ? 25 : 16); i++) {
      const leaf = host.ownerDocument.createElement('i');
      leaf.className = effect;
      leaf.style.left = ((i * 37) % 98) + '%';
      leaf.style.top =
        effect === 'drift' ? '-6%' : (key === 'beach' ? 45 + ((i * 13) % 23) : 10 + ((i * 47) % 69)) + '%';
      leaf.style.animationDelay = -(i * 2.61) + 's';
      leaf.style.animationDuration = (effect === 'drift' ? 10 + (i % 7) : 3 + (i % 4)) + 's';
      layer.append(leaf);
    }
  }
  const player = window.MaiPetSprites.createPlayer(actor.querySelector('canvas').getContext('2d'), true);
  let loaded = '',
    requested = '',
    frame,
    still = true,
    action = '',
    scene = '',
    greeting = 0,
    taps = 0,
    tappedAt = 0;
  let poseStarted = 0,
    focused = false,
    lastPose = '';
  let outfit = 'original',
    received = false;
  const attire = window.maiWardrobe;
  function change(state) {
    outfit = window.MaiPetCatalog.normalize(state?.outfitId);
    window.maiLiving?.sync();
  }
  attire?.onChanged?.((state) => {
    received = true;
    change(state);
  });
  attire
    ?.get?.()
    .then((state) => {
      if (!received) change(state);
    })
    .catch(() => {});
  function paint() {
    clearTimeout(frame);
    if (!scene || !loaded || document.hidden) return;
    const time = performance.now();
    if (!greeting) {
      const phase = (time - poseStarted) % 24000;
      const pose = focused || phase < 4200 || action === 'sleep' ? action : 'idle';
      if (lastPose !== pose) {
        player.setAction(pose, time);
        lastPose = pose;
      }
    }
    const delay = player.draw(time, still);
    if (!still) frame = setTimeout(paint, Math.ceil(delay));
  }
  function react() {
    const now = Date.now();
    taps = now - tappedAt < 1800 ? taps + 1 : 1;
    tappedAt = now;
    const secret = taps === 3;
    if (secret) taps = 0;
    const message = secret ? '好啦，第三次了。我一直都在。' : actor.dataset.detail;
    caption.textContent = message;
    player.setAction(secret ? 'love' : 'wave', performance.now(), true);
    paint();
    clearTimeout(greeting);
    greeting = setTimeout(
      () => {
        caption.textContent = '';
        greeting = 0;
        lastPose = action;
        player.setAction(action, performance.now(), true);
        paint();
      },
      secret ? 4200 : 3000
    );
  }
  actor.onclick = react;
  function sync(key, quiet, timer, policy, special) {
    const next = room.open && !document.querySelector('#mai-mail[open],#mai-reel[open]') ? key : '';
    if (!next) {
      clearTimeout(frame);
      clearTimeout(greeting);
      greeting = 0;
      scene = '';
      caption.textContent = '';
      return;
    }
    const target =
      timer.active && timer.mode !== 'rest'
        ? 'school'
        : ['snow', 'lights'].includes(key)
          ? 'winter'
          : ['library', 'campus', 'desk'].includes(key)
            ? 'school'
            : ['tea', 'rain', 'night'].includes(key)
              ? 'home'
              : outfit;
    actor.dataset.detail = special
      ? special + '，信箱里有东西给你。'
      : timer.active
        ? '我陪你。先把手边的事做完吧。'
        : policy.detail
          ? '今天带了' + policy.detail + '。'
          : '嗯，我在听。';
    const pose =
      timer.active && timer.mode === 'rest'
        ? 'sleep'
        : timer.active
          ? 'outfitPrimary'
          : ['desk', 'library', 'tea', 'snow'].includes(key)
            ? 'outfitPrimary'
            : ['rain', 'night', 'lights'].includes(key)
              ? 'outfitSecondary'
              : 'idle';
    if (
      scene === next &&
      focused === Boolean(timer.active) &&
      still === quiet &&
      pose === action &&
      requested === target &&
      loaded === target
    )
      return;
    scene = next;
    still = quiet;
    action = pose;
    focused = Boolean(timer.active);
    poseStarted = performance.now();
    clearTimeout(frame);
    clearTimeout(greeting);
    greeting = 0;
    caption.textContent = '';
    requested = target;
    function draw() {
      lastPose = action;
      player.setAction(action, performance.now(), true);
      paint();
    }
    if (loaded === target) {
      actor.hidden = false;
      return draw();
    }
    actor.hidden = true;
    window.MaiPetSprites.load(target)
      .then((asset) => {
        if (target !== requested) return;
        player.setAsset(asset);
        loaded = target;
        actor.hidden = false;
        draw();
      })
      .catch(() => {
        if (target === requested) actor.hidden = true;
      });
  }
  const sound = new Audio();
  sound.hidden = true;
  room.append(sound);
  sound.loop = true;
  sound.volume = 0.23;
  let track = '';
  function listen(key, play) {
    if (!play) {
      sound.pause();
      return;
    }
    const name =
      {
        rain: 'rain',
        train: 'train',
        aquarium: 'waves',
        house: room.dataset.light === 'rain' ? 'rain' : 'fireplace',
        coast: 'waves',
        beach: 'waves',
        lanterns: 'summer-night',
        night: 'fireplace',
        festival: 'summer-night',
        ginkgo: 'wind',
        lights: 'wind',
        snow: 'fireplace',
        library: 'fireplace'
      }[key] || 'birds';
    if (name !== track) {
      track = name;
      sound.src = 'media/living/' + name + '.ogg';
    }
    if (sound.paused)
      sound.play().catch((error) => {
        if (error.name !== 'AbortError')
          room.querySelector('small').textContent = '环境音无法播放，请重新开启。';
      });
  }
  window.maiSeasons = { art, scenic, backdrop, landscape, sync, listen };
})();
