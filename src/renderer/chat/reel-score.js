// 原创的 30 秒分解和弦，按时间轴定位，预览和导出共用同一份音符。
window.startReelScore = (offset, record, duration = 30, template = 'sea') => {
  const context = new AudioContext();
  const destination = record ? context.createMediaStreamDestination() : context.destination;
  const master = context.createGain();
  master.connect(destination);
  const start = context.currentTime;
  master.gain.setValueAtTime(0, start);
  master.gain.linearRampToValueAtTime(0.14, start + 0.18);
  master.gain.setTargetAtTime(0, start + Math.max(0, duration - 2 - offset), 0.52);
  function note(key, time, length, level) {
    if (time + length <= offset) return;
    const at = start + Math.max(0, time - offset);
    const osc = context.createOscillator(),
      env = context.createGain();
    const sustain = Math.max(0.06, time + length - offset - (at - start));
    if (template === 'journal') key -= 2;
    if (template === 'road') osc.type = 'triangle';
    osc.frequency.value = 440 * 2 ** ((key - 69) / 12);
    env.gain.setValueAtTime(0, at);
    env.gain.linearRampToValueAtTime(level * Math.exp(-Math.max(0, offset - time) * 2), at + 0.03);
    env.gain.exponentialRampToValueAtTime(0.0001, at + sustain);
    osc.connect(env).connect(master);
    osc.start(at);
    osc.stop(at + sustain + 0.01);
  }
  const chords = [
    [50, 57, 61, 66],
    [45, 52, 59, 64],
    [47, 54, 57, 62],
    [43, 50, 57, 59],
    [50, 57, 61, 66],
    [45, 52, 57, 61],
    [43, 50, 54, 59],
    [50, 57, 62, 66]
  ];
  const tune = [69, 73, 71, 69, 66, 64, 66, 62, 69, 76, 74, 73, 71, 69, 66, 62];
  Array.from({ length: duration / 3.75 }, (_, i) => chords[i % chords.length]).forEach((chord, index) => {
    const t = index * 3.75;
    const pattern =
      template === 'journal'
        ? [0, 2, 1, 3, 1, 2]
        : template === 'road'
          ? [0, 1, 3, 1, 2, 3]
          : [0, 1, 2, 3, 2, 1];
    pattern.forEach((degree, i) => note(chord[degree], t + i * 0.625, 3.2, 0.38));
    note(tune[(index * 2) % tune.length], t, 3.5, 0.46);
    note(tune[(index * 2 + 1) % tune.length], t + 1.875, 3.4, 0.38);
  });
  context.resume().catch(() => {});
  return { track: destination.stream?.getAudioTracks()[0], close: () => context.close().catch(() => {}) };
};
