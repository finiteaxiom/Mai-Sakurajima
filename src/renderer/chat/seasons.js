(() => {
  const room = document.querySelector('#quiet-room');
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
    const [w, h] = window.MaiSceneSizes[key];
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
    node.style.backgroundImage = 'url("media/living/seasons/' + key + '.png")';
  }
  function landscape(host, key) {
    if (host === view) fitRoom(key);
    host.querySelector('.season-art')?.remove();
    if (!scenic(key)) {
      if (host === view) host.style.removeProperty('background-image');
      else host.style.backgroundImage = 'url("media/living/' + key + '.jpg")';
      return;
    }
    host.style.backgroundImage = 'none';
    const layer = host.ownerDocument.createElement('div');
    layer.className = 'season-art';
    if (host !== view) backdrop(layer, key);
    host.prepend(layer);
    // The companion films already contain their own weather and light.
    if (host === view) return;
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
  const sound = new Audio();
  sound.hidden = true;
  room.append(sound);
  sound.loop = true;
  sound.volume = 0.23;
  let track = '';
  function listen(key, play) {
    window.maiAir.listen(key, sound, play);
    if (!play) {
      sound.pause();
      return;
    }
    const name =
      {
        rain: 'rain',
        train: 'train',
        aquarium: 'waves',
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
      window.maiAir.swap(sound,name);
    }
    if (sound.paused)
      sound.play().catch((error) => {
        if (error.name !== 'AbortError')
          room.querySelector('.room-caption small').textContent = '环境音无法播放，请重新开启。';
      });
  }
  window.maiSeasons = { art, scenic, backdrop, landscape, listen };
})();
