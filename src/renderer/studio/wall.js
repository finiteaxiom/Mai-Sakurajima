(() => {
  if (new URLSearchParams(location.search).get('name') !== 'live') return;
  const view = document.querySelector('main'),
    actor = view.querySelector('canvas');
  document.querySelector('video').hidden = true;
  view.hidden = false;
  const update = window.createMaiSatellite(view, actor);
  const player = MaiPetSprites.createPlayer(actor.getContext('2d'), true);
  let timer,
    outfit,
    home = {},
    paused = true;
  function paint() {
    player.setAction(actor.dataset.movePose || 'idle');
    player.draw(performance.now());
    timer = setTimeout(paint, 120);
  }
  function apply() {
    clearTimeout(timer);
    const cafe = home.decor?.place === 'cafe';
    view.classList.toggle('cafe', cafe);
    update(
      paused
        ? null
        : {
            ...home.decor,
            spot: home.spot,
            activity: home.activity,
            seed: home.seed,
            stage: home.stage,
            delivery: home.delivery,
            cafe,
            economy: true
          }
    );
    if (!paused) paint();
  }
  window.wallState.listen((kind, value) => {
    if (kind === 'pause') paused = value;
    else {
      home = value;
      const id = MaiPetCatalog.normalize(home.outfit);
      if (id !== outfit) {
        outfit = id;
        MaiPetSprites.load(id)
          .then((asset) => {
            if (id === outfit) player.setAsset(asset);
          })
          .catch(() => {
            outfit = null;
          });
      }
    }
    apply();
  });
})();
