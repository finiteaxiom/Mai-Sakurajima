import React, { useRef, useLayoutEffect } from 'react';
import { Composition, registerRoot, useCurrentFrame } from 'remotion';

const W = 1680,
  H = 480,
  frames = 360,
  pi = Math.PI,
  sin = Math.sin,
  cos = Math.cos;
const Study = () => {
  const ref = useRef<HTMLCanvasElement>(null),
    f = useCurrentFrame();
  useLayoutEffect(() => {
    const c = ref.current!.getContext('2d')!,
      t = (2 * pi * f) / frames;
    c.setTransform(1.25, 0, 0, 1.25, 0, 0);
    let seed = 187;
    const r = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
    const rect = (x: number, y: number, w: number, h: number, k: any) => {
      c.fillStyle = k;
      c.fillRect(x, y, w, h);
    };
    const dot = (x: number, y: number, a: number, b: number, k: any) => {
      c.fillStyle = k;
      c.beginPath();
      c.ellipse(x, y, a, b, 0, 0, 2 * pi);
      c.fill();
    };
    const grad = (a: number, b: number, ...colors: string[]) => {
      const g = c.createLinearGradient(0, a, 0, b);
      colors.forEach((k, i) => g.addColorStop(i / (colors.length - 1), k));
      return g;
    };
    const glow = (x: number, y: number, s: number, k: string) => {
      const g = c.createRadialGradient(x, y, 0, x, y, s);
      g.addColorStop(0, k);
      g.addColorStop(1, k.slice(0, 7) + '00');
      rect(x - s, y - s, 2 * s, 2 * s, g);
    };
    const line = (x: number, y: number, X: number, Y: number, k: string, w = 1) => {
      c.strokeStyle = k;
      c.lineWidth = w;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(X, Y);
      c.stroke();
    };
    const path = (s: string, k: any) => {
      c.fillStyle = k;
      c.fill(new Path2D(s));
    };
    rect(0, 0, W, H, grad(0, 294, '#343967', '#6363a2', '#c992be', '#ffada6', '#ffda9d'));
    glow(1060, 255, 470, '#ff9a6380');
    for (let i = 0; i < 125; i++) {
      let x = r() * W,
        y = r() * 139,
        s = r() ** 3 * 1.6 + 0.2;
      c.globalAlpha = (1 - y / 170) * (0.68 + 0.28 * sin(2 * t + i));
      dot(x, y, s, s, '#fffbea');
    }
    c.globalAlpha = 1;
    // Long cirrus lit from below
    for (let i = 0; i < 47; i++) {
      const x = r() * 2100 - 320 + sin(t + i) * 5,
        y = 48 + r() * 204,
        a = 30 + r() * 365,
        b = 1 + r() * 8;
      for (let j = 0; j < 19; j++) {
        let v = r();
        dot(
          x + a * v,
          y - 12 * v + r() * b,
          a * (0.02 + r() * 0.15),
          0.3 + r() * b * sin(v * pi),
          j < 14 ? '#ffcfcd1a' : '#ffe1c635'
        );
      }
    }
    glow(1060, 245, 174, '#ffb554fe');
    glow(1060, 245, 80, '#ffdf70ee');
    dot(1060, 245, 23, 23, '#fffbd9');
    for (let i = 0; i < 28; i++)
      rect(985 + r() * 115, 235 + r() * 37, 16 + r() * 110, 0.4 + r() * 2, '#ffb39566');
    path('M170 292 Q353 237 441 183 L465 181 Q560 247 799 292Z', grad(180, 293, '#8e719b', '#d297ab'));
    path(
      'M354 232 L441 183 L465 181 L532 224 L481 202 L493 214 L464 199 L468 207 L447 194 L420 212 L427 201Z',
      '#ffd4c699'
    );
    for (let j = 0; j < 3; j++) {
      let y = 280;
      for (let i = 0; i < W; i++) {
        let d = Math.abs(i - 1040) / 790;
        y =
          y * 0.96 +
          0.04 * (293 - d * (33 + 17 * j + 16 * sin(i * 0.019 + j) + 23 * cos(i * 0.006 + 2 * j))) +
          r() * 3 -
          1.5;
        rect(i, Math.round(y + 11 * j), 1, 120, ['#a77d9d', '#886f96', '#5a5782'][j]);
      }
    }
    rect(0, 290, W, 190, grad(290, 410, '#df95a1', '#756e9d', '#44497c', '#2d3154'));
    for (let i = 0; i < 2200; i++) {
      let x = r() * W,
        y = 290 + r() * 118,
        a = r() * 39 + 1;
      c.globalAlpha = 0.15 + 0.13 * sin(i + 2 * t);
      rect(x + 4 * sin(i + t), y, a, r() * 1.8 + 0.3, i % 2 ? '#ffc5a4' : '#362e61');
    }
    c.globalAlpha = 1;
    glow(1060, 302, 133, '#ffad5377');
    for (let i = 0; i < 270; i++) {
      let d = r(),
        x = 1060 + (r() - r()) * (54 + 160 * d);
      c.globalAlpha = 0.53 + 0.43 * sin(i + 3 * t);
      rect(x + sin(t + i) * 6, 290 + d * 113, 2 + r() * (10 + 22 * d), 1 + r() * 2, '#fff3ba');
    }
    c.globalAlpha = 1;
    // Distant hillside houses, and a lighthouse
    for (let j = 0; j < 2; j++)
      for (let i = 0; i < 150; i++) {
        let x = j ? W - r() * 415 : r() * 595,
          w = 4 + r() * 24,
          y = 290 - (1 - (j ? W - x : x) / (j ? 415 : 595)) * (20 + r() * 92);
        rect(x, y, w, 292 - y, '#544972');
        if (r() > 0.25) rect(x + 2, y + 3, 2 + r() * 4, 2, '#ffd495');
      }
    rect(1407, 197, 6, 56, '#514467');
    rect(1402, 201, 16, 3, '#443c64');
    rect(1404, 193, 12, 3, '#45365b');
    rect(1406, 196, 8, 5, '#fff6bf');
    glow(1410, 198, 19 + 6 * sin(t * 3), '#ffcb6ecc');
    for (let i = 0; i < 8; i++) {
      let x = -220 + f * 5.5 + i * 22,
        y = 125 + 17 * cos(t + i) + i * 4,
        s = 3 + sin(t * 5 + i) * 3;
      line(x - 7, y - s, x, y, '#665177', 1.4);
      line(x, y, x + 6, y - s * 0.75, '#665177', 1.4);
    }
    // Electric railway
    const ink = '#24233e';
    for (let j = 0; j < 4; j++) {
      let x = j * 530 - 188;
      rect(x, 236, 5, 165, ink);
      rect(x - 24, 242, 52, 3, ink);
      for (let k = 0; k < 2; k++) {
        c.strokeStyle = ink;
        c.lineWidth = 1.25;
        c.beginPath();
        c.moveTo(x, 244 + k * 21);
        c.quadraticCurveTo(x + 265, 271 + k * 10, x + 530, 244 + k * 21);
        c.stroke();
      }
    }
    const X = (f / frames) * 3000 - 950;
    c.save();
    c.translate(X, 0);
    for (let i = 0; i < 3; i++) {
      c.save();
      c.translate(i * 272, 0);
      rect(0, 319, 274, 48, ink);
      rect(24, 299, 88, 10, '#403659');
      rect(160, 300, 67, 9, '#403659');
      rect(6, 307, 258, 7, '#645777');
      rect(4, 313, 262, 57, grad(313, 370, '#f4b99b', '#d99587', '#58455e'));
      rect(4, 349, 262, 20, '#214151');
      rect(4, 351, 262, 2, '#8caa91');
      for (let j = 0; j < 10; j++) {
        const x = 10 + j * 25;
        rect(x, 318, 23, 26, '#453d56');
        rect(x + 2, 320, 19, 21, grad(320, 341, '#ffdd9b', '#ffb978'));
        rect(x + 2, 323, 19, 1, '#fff9bd');
        if (r() > 0.48) {
          dot(x + 11, 334, 4.3, 4.7, '#654852');
          dot(x + 11, 341, 7, 4, '#694956');
        }
        if (j === 2 || j === 7) {
          rect(x - 1, 315, 1, 52, ink);
          rect(x + 23, 315, 1, 52, ink);
          rect(x + 11, 318, 1, 48, ink);
        }
      }
      rect(3, 366, 263, 7, ink);
      for (let j = 0; j < 2; j++) {
        dot(55 + 150 * j, 373, 10, 10, ink);
        dot(80 + 150 * j, 373, 10, 10, ink);
      }
      if (i === 2) {
        dot(264, 352, 4, 3, '#fffaaf');
        glow(268, 352, 34, '#ffca5bec');
      }
      if (i === 0) {
        dot(4, 352, 3, 3, '#fa6553');
        glow(4, 352, 18, '#ff484388');
      }
      c.restore();
    }
    c.restore();
    rect(0, 382, W, 8, ink);
    rect(0, 389, W, 11, '#352f4a');
    for (let x = 0; x < W; x += 132) {
      rect(x, 399, 12, 90, ink);
      line(x, 402, x + 132, 452, ink, 6);
      line(x + 132, 402, x, 452, ink, 6);
    }
    // Foreground cables
    for (let i = 0; i < 3; i++) {
      c.strokeStyle = ink;
      c.lineWidth = i ? 1.5 : 3;
      c.beginPath();
      c.moveTo(0, 24 + i * 8);
      c.quadraticCurveTo(740, 193 - i * 22, 1510, 9 - i * 12);
      c.lineTo(W, -22);
      c.stroke();
    }
    rect(1498, -1, 19, H + 2, ink);
    rect(1481, 60, 53, 6, ink);
    rect(1495, 171, 26, 37, ink);
    line(1500, 144, 1449, 85, ink, 4);
    line(1449, 85, 1390, 85, ink, 4);
    dot(1399, 91, 21, 6, ink);
    dot(1399, 96, 14, 3, '#fffcbf');
    glow(1399, 98, 64, '#ffb452a8');
    // Foreground summer grasses
    rect(0, 454, W, 26, '#171b34');
    for (let i = 0; i < 1250; i++) {
      const x = r() * W,
        h = 14 + r() ** 2 * (34 + 125 * Math.pow(Math.abs(x - 880) / 880, 4)),
        u = x + 23 * (r() - 0.5) + sin(t * 2 + i * 0.03) * h * 0.065;
      line(x, 466, u, 466 - h, i % 4 ? '#1b203b' : '#353456', 1 + r() * 3);
      if (i % 5 === 0) dot(u, 466 - h, 2, 5, '#393554');
    }
    for (let i = 0; i < 85; i++) {
      const x = r() * W,
        y = 385 + r() * 94,
        h = 0.5 + 0.5 * sin(2 * t + i * 8);
      glow(x + sin(t + i) * 9, y + cos(t + i) * 6, 6, '#ffd27433');
      dot(x + sin(t + i) * 9, y + cos(t + i) * 6, 0.45 + h, 0.45 + h, '#ffe6ab');
    }
  }, [f]);
  return <canvas ref={ref} width={2100} height={600} />;
};
const Root = () => (
  <Composition id="Seaside" component={Study} width={2100} height={600} durationInFrames={frames} fps={30} />
);
registerRoot(Root);
