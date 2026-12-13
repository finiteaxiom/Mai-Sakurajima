// 20-second, sample-aligned rail loop: bogie impacts, wheel hum, air, tunnel reverb.
const fs = require('fs'),
  rate = 44100,
  frames = 20 * rate,
  data = Buffer.alloc(frames * 4);
let seed = 41,
  low = 0,
  air = 0;
const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2147483648 - 1;
for (let i = 0; i < frames; i++) {
  const t = i / rate,
    a = 2 * Math.PI * t,
    tunnel = Math.max(0, -Math.cos(a / 20)) ** 6;
  const noise = rand();
  low = low * 0.982 + 0.018 * noise;
  air = air * 0.79 + 0.21 * noise;
  const hum =
    0.052 * Math.sin(a * 56 + 0.8 * Math.sin(a / 10)) + 0.02 * Math.sin(a * 111) + 0.012 * Math.sin(a * 335);
  for (let j = 0; j < 2; j++) {
    let impact = 0;
    for (let x of [0, 0.165, 0.84, 1]) {
      const dt = (t + 4 - x - j * 0.008) % 2;
      impact +=
        Math.exp(-dt * 26) * (0.19 * Math.sin(2 * Math.PI * 89 * dt) + 0.49 * air) +
        0.061 * Math.exp(-dt * 9) * Math.sin(2 * Math.PI * 45 * dt);
    }
    const echo = (tunnel * data.readInt16LE(Math.max(0, i - 3980 - j * 619) * 4 + j * 2)) / 100000;
    data.writeInt16LE(
      Math.round(19900 * Math.tanh(hum + low * 1.1 + air * 0.082 + impact + echo)),
      i * 4 + j * 2
    );
  }
}
fs.writeFileSync(require('node:path').join(process.env.MAI_ART_OUT, 'train.raw'), data);
