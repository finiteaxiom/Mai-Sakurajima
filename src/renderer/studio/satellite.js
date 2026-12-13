// One lightweight renderer per visible surface. Keep the existing sprite as the fallback.
window.createMaiSatellite = (view, actor, mini = false) => {
  let instance,
    latest,
    failed = false,
    building = false,
    previous,
    activeCafe;
  function release() {
    if (!instance) return;
    previous = instance.snapshot();
    instance.dispose();
    instance = null;
  }
  async function sync(options) {
    latest = options;
    if (!latest || failed) {
      release();
      return;
    }
    if (building) return;
    if (instance && activeCafe !== latest.cafe) release();
    if (!instance) {
      building = true;
      try {
        const { createWorld } = await import('./world.mjs');
        if (!latest) return;
        activeCafe = latest.cafe;
        instance = createWorld(
          view,
          actor,
          () => {
            failed = true;
            release();
          },
          { compact: true, mini, cafe: activeCafe, previous }
        );
      } catch {
        failed = true;
        return;
      } finally {
        building = false;
      }
    }
    instance.update({ theme: 'oak', lamp: true, ...latest });
  }
  return sync;
};
