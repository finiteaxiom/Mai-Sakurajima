import React, { useLayoutEffect, useRef } from 'react';
import { Composition, registerRoot, useCurrentFrame } from 'remotion';
const W = 1920,
  H = 1080;
function Scene({ train }: { train: boolean }) {
  const frame = useCurrentFrame(),
    ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const c = ref.current!.getContext('2d')!,
      t = frame / 480,
      p = t * 2 * Math.PI,
      { cos, sin } = Math;
    let seed = 991;
    const r = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
    const box = (x: number, y: number, w: number, h: number, k: any) => {
      c.fillStyle = k;
      c.fillRect(x, y, w, h);
    };
    const oval = (x: number, y: number, w: number, h: number, k: any) => {
      c.fillStyle = k;
      c.beginPath();
      c.ellipse(x, y, w, h, 0, 0, 7);
      c.fill();
    };
    const grad = (...a: string[]) => {
      const g = c.createLinearGradient(0, 0, 0, H);
      a.forEach((v, i) => g.addColorStop(i / (a.length - 1), v));
      return g;
    };
    const glow = (x: number, y: number, w: number, k: string) => {
      const g = c.createRadialGradient(x, y, 0, x, y, w);
      g.addColorStop(0, k);
      g.addColorStop(1, k.slice(0, 7) + '00');
      box(x - w, y - w, w * 2, w * 2, g);
    };
    const path = (v: string, k: string) => {
      c.fillStyle = k;
      c.fill(new Path2D(v));
    };
    if (train) {
      box(0, 0, W, H, grad('#0a163b', '#474678', '#ef8b90', '#302956', '#111529'));
      for (let i = 0; i < 230; i++) oval(r() * W, r() * 490, r() * 2, 1.3, '#ffe5cba0');
      glow(1290, 286, 202, '#ffcc9678');
      oval(1290, 286, 49, 49, '#fff3d7');
      for (let j = 0; j < 3; j++) {
        const n = 45 - j * 11;
        for (let i = 0; i < n; i++) {
          const x = ((i * W) / n + 2 * W - W * t * (j + 1)) % W,
            w = W / n - 2,
            y = 590 - j * 27 - r() * 208;
          for (const u of [x, x - W]) {
            box(u, y, w, 850 - y, ['#514877', '#342f57', '#171b38'][j]);
            box(u + 7, y - 12, w * 0.43, 13, '#262643');
            if (i % 5 === 0) {
              box(u + 16, y - 74, 2, 74, '#29234a');
              glow(u + 17, y - 74, 10, '#ff573cce');
            }
            for (let l = 7; l < w - 6; l += 13)
              for (let v = y + 10; v < 780; v += 18) {
                const a = r();
                box(u + l, v, 7, 9, a > 0.76 ? '#ffca87' : a > 0.56 ? '#81a1c4' : '#16193170');
              }
          }
        }
      }
      for (let i = 0; i < 7; i++) {
        let x = ((i * W) / 7 + W * 7 - W * t * 7) % W;
        box(x, 760, 14, 110, '#0d1026');
        box(x - 340, 776, 350, 9, '#111328');
      }
      for (let i = 0; i < 3; i++) {
        let x = (i * 640 + W * 5 - W * t * 5) % W;
        box(x, 0, 29, 810, '#0c1024');
        box(x - 60, 205, 151, 14, '#111229');
      }
      box(0, 0, W, H, 'rgba(9,7,22,' + 0.96 * Math.pow(Math.max(0, -cos(p)), 6) + ')');
      // reflected light strips on the glass
      for (let x of [180, 1270]) {
        box(x, 165, 422, 18, '#ffecba40');
        box(x + 20, 192, 375, 5, '#ffecba20');
      }
      for (let i = 0; i < 430; i++) {
        let x = r() * W,
          y = r() * 765;
        oval(x, y, 2, 3, '#ffffff38');
        box(x, y, 1, r() * 14, '#ffffff20');
      }
      for (let x of [120, 978, 1836]) {
        box(x - 32, 0, 57, 870, '#10162a');
        box(x - 31, 0, 8, 870, '#706274');
        box(x - 18, 0, 9, 870, '#323047');
      }
      box(0, 0, W, 118, '#201e33');
      box(0, 97, W, 13, '#eda479');
      box(0, 117, W, 19, '#131426');
      box(0, 810, W, 280, grad('#886364', '#50354b', '#171526'));
      box(0, 805, W, 10, '#be8677');
      box(0, 819, W, 16, '#332439');
      for (let x of [0, 1510]) {
        box(x, 675, 410, 430, '#161b36');
        for (let i = 0; i < 8; i++) box(x + i * 51, 701, 48, 360, '#282748');
        box(x, 675, 410, 18, '#a85955');
        box(x + 90, 696, 220, 90, '#a7a1ae');
      }
      for (let x of [470, 1440]) {
        box(x, 0, 24, 184, '#877481');
        c.strokeStyle = '#d5b793';
        c.lineWidth = 18;
        c.lineJoin = 'round';
        c.stroke(new Path2D('M' + (x + 12) + ' 174 l-54 87 h108 Z'));
      }
      glow(860, 133, 750, '#ffc9911e');
    } else {
      box(0, 0, W, H, grad('#39b5c3', '#086998', '#103364', '#061734', '#030e21'));
      for (let i = 0; i < 42; i++) {
        let x = r() * W + 70 * sin(p + i);
        c.fillStyle = '#7cfff909';
        c.beginPath();
        c.moveTo(x, 0);
        c.lineTo(x + r() * 160, 0);
        c.lineTo(x - 500, 860);
        c.lineTo(x - 620, 860);
        c.fill();
      }
      for (let i = 0; i < 750; i++) {
        let x = r() * W,
          y = r() * 100;
        oval(x, y + sin(p * 3 + i) * 7, r() * 47, 1 + r() * 3, '#a2fff82e');
      }
      for (let i = 0; i < 4; i++) glow(230 + 480 * i, 10, 405, '#a7fff955');
      for (let i = 0; i < 91; i++) {
        const x = (r() * W + t * W) % W,
          y = 240 + r() * 485 + 30 * sin(p * 2 + i),
          z = 0.26 + r() * 0.66;
        c.save();
        c.translate(x, y);
        c.scale(z, z);
        oval(0, 0, 31, 10, '#165581');
        oval(1, -3, 25, 3, '#75cecd');
        path('M-24 0 L-46 -12 L-44 12 Z', '#0e385f');
        c.restore();
      }
      // whale shark with articulated caudal fin
      c.save();
      c.translate(940 + 325 * sin(p), 323 + 57 * cos(p));
      c.rotate(0.08 * sin(p * 2));
      path(
        'M-340 -26 Q-306 -94 -81 -64 L4 -148 L39 -57 Q143 -50 330 -8 L330 12 Q145 20 34 65 L-42 134 L-58 65 Q-330 93 -340 -26',
        '#0b365c'
      );
      path(
        'M-338 -8 Q-291 39 -78 42 L-42 107 L34 47 Q174 8 317 9 Q152 24 40 65 L-42 134 L-58 65 Q-320 94 -338 -8',
        '#6795af'
      );
      c.save();
      c.translate(317, 0);
      c.scale(0.83 + 0.21 * sin(p * 6), 1);
      path('M-15 0 Q40 -13 119 -127 Q101 -33 64 2 L97 78 Q56 22 -15 9', '#103957');
      c.restore();
      for (let i = 0; i < 148; i++) {
        const x = r() * 510 - 271;
        oval(x, (r() - 0.5) * (86 - (x + 271) * 0.135), 2 + r() * 3, 2, '#76b2c4a0');
      }
      oval(-292, 1, 6, 5, '#020f24');
      oval(-293, -1, 2, 2, '#e7ffff');
      c.restore();
      for (let i = 0; i < 8; i++) {
        let x = 170 + i * 232 + 43 * sin(p + i),
          y = 560 + 135 * sin(p * 2 + i);
        glow(x, y, 97, '#9af7ff55');
        oval(x, y, 32 + 4 * sin(p * 5 + i), 21, '#c7fffd90');
        for (let j = -3; j <= 3; j++) {
          c.beginPath();
          c.moveTo(x + j * 6, y);
          c.bezierCurveTo(
            x + 32 * sin(p * 4) + j * 7,
            y + 33,
            x - 19 + j * 9,
            y + 66,
            x + 18 * cos(p * 3) + j * 6,
            y + 107
          );
          c.strokeStyle = '#b5ffff70';
          c.lineWidth = 1.5;
          c.stroke();
        }
      }
      for (let i = 0; i < 400; i++) {
        let x = r() * W + 9 * sin(p * 3 + i),
          y = (r() * H + H * (1 - t)) % H;
        oval(x, y, 1 + r() * 3, 2, '#afffff80');
      }
      for (let i = 0; i < 150; i++) oval(r() * W, 940, 94, 43 + r() * 118, '#04142a');
      box(0, 886, W, 210, '#07152a');
      for (let i = 0; i < 520; i++)
        oval(r() * W, 890 + r() * 190, 15 + 44 * sin(i + p) ** 2, 1.8, '#4085a72b');
      for (let x of [62, 1858]) box(x, 0, 43, 895, '#091931');
      box(0, 828, W, 9, '#010c1e');
      for (let x = 0; x < W; x += 280) box(x, 830, 9, 96, '#010c1e');
    }
  }, [frame, train]);
  return <canvas width={W} height={H} ref={ref} />;
}
registerRoot(() => (
  <>
    {['train', 'aquarium'].map((id) => (
      <Composition
        key={id}
        id={id}
        component={Scene}
        defaultProps={{ train: id === 'train' }}
        width={W}
        height={H}
        fps={24}
        durationInFrames={480}
      />
    ))}
  </>
));
