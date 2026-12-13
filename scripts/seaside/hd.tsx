import React, { useRef, useLayoutEffect } from 'react';
import {
  Img,
  Composition,
  registerRoot,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
  AbsoluteFill
} from 'remotion';

const kinds = { tea: 15, desk: 18, night: 30, rain: 20, festival: 25 };
const Art = ({ kind }: { kind: string }) => {
  const f = useCurrentFrame(),
    { width: W, height: H, durationInFrames: n } = useVideoConfig();
  const canvas = useRef<HTMLCanvasElement>(null);
  const day = kind === 'tea' || kind === 'desk';
  useLayoutEffect(() => {
    const c = canvas.current!.getContext('2d')!,
      tau = Math.PI * 2,
      t = (tau * f) / n;
    const { sin, cos, pow } = Math;
    let s = 738;
    const rand = () => (s = (Math.imul(1664525, s) + 1013904223) >>> 0) / 4294967296;
    const light = (x: number, y: number, r: number, color: string) => {
      const g = c.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, color);
      g.addColorStop(1, color.slice(0, 7) + '00');
      c.fillStyle = g;
      c.fillRect(x - r, y - r, 2 * r, 2 * r);
    };
    c.clearRect(0, 0, W, H);
    if (day) {
      c.globalAlpha = 0.32 + 0.19 * sin(t * 2);
      light(W * 0.62, 30, 440, '#ffd884ac');
      for (let i = 0; i < 110; i++) {
        const x = W * rand() + 22 * sin(t + i),
          y = H * rand() + 37 * cos(t + i * 5);
        c.globalAlpha = 0.19 + 0.17 * sin(t * 3 + i);
        light(x, y, 1 + rand() * 4, '#fffbd3ff');
      }
      if (kind === 'tea') {
        for (let i = 0; i < 54; i++) {
          c.globalAlpha = Math.max(0, sin(t * 6 + i)) * 0.92;
          c.fillStyle = '#ffe9b2';
          c.fillRect(425 + rand() * 143, 150 + rand() * 58, 1 + rand() * 9, 1);
        }
        for (let j = 0; j < 6; j++) {
          let phase = ((f / n) * 3 + j / 6) % 1;
          for (let i = 0; i < 40; i++) {
            const p = i / 40,
              a = phase * 1.3 - p * 0.32;
            if (a < 0 || a > 1) continue;
            c.globalAlpha = 0.069 * sin(p * Math.PI) * sin(a * Math.PI);
            light(
              866 + j * 7 + sin(a * 7 + j * 0.5 + t * 2) * 12 - a * 22,
              145 - a * 142,
              10 + 17 * a,
              '#fffef9ff'
            );
          }
        }
      } else {
        c.globalAlpha = 0.12 + 0.065 * cos(t * 2);
        for (let i = 0; i < 20; i++) {
          c.beginPath();
          const x = 332 + rand() * 480 + 10 * sin(t * 4 + i),
            y = 180 + rand() * 120;
          c.ellipse(x, y, 24, 5, -0.38 + 0.25 * sin(t * 3 + i), 0, tau);
          c.fillStyle = '#5b3d62';
          c.fill();
        }
      }
    } else {
      c.globalAlpha = 0.36 + 0.08 * sin(t * 3);
      light(0.83 * W, 0.39 * H, 420, '#ffd387c1');
      for (let i = 0; i < 95; i++) {
        c.globalAlpha = 0.33 + 0.3 * sin(t * (2 + (i % 4)) + i);
        light(W * (0.19 + 0.54 * rand()), H * (0.055 + rand() * 0.35), 1 + rand() * 2.4, '#fff6ddff');
      }
      if (kind === 'rain') {
        c.fillStyle = '#272655';
        c.globalAlpha = 0.19;
        c.fillRect(0, 0, W, H);
        for (let i = 0; i < 470; i++) {
          const x = rand() * 0.69 * W + 0.115 * W,
            y = ((rand() + (f / n) * (9 + (i % 13))) % 1) * H * 0.76;
          c.globalAlpha = 0.23 * sin((y / H / 0.76) * Math.PI);
          c.strokeStyle = '#d5e7ff';
          c.lineWidth = 0.45 + rand() * 0.7;
          c.beginPath();
          c.moveTo(x, y);
          c.lineTo(x - 4, y + 10 + rand() * 15);
          c.stroke();
        }
        for (let i = 0; i < 115; i++) {
          const x = W * (0.17 + 0.59 * rand()),
            p = (rand() + (f / n) * (i % 4 === 0 ? 2 : 0)) % 1,
            y = H * (0.03 + 0.62 * pow(p, 1.65)),
            r = 1 + rand() * 3;
          c.globalAlpha = 0.6 * sin(p * Math.PI);
          c.beginPath();
          c.ellipse(x, y, r, r * 1.3, 0, 0, tau);
          c.fillStyle = '#1e234997';
          c.fill();
          c.strokeStyle = '#c9ddff88';
          c.lineWidth = 0.6;
          c.stroke();
          light(x, y + r * 0.6, r, '#f7fbffff');
        }
      }
      if (kind === 'festival') {
        for (let i = 0; i < 9; i++) {
          let a = ((f / n + 1 - i * 0.109) % 1) * 6;
          const x = W * (0.26 + 0.39 * rand()),
            y = H * (0.19 + 0.18 * rand()),
            R = 54 + rand() * 80;
          const k = ['#ffe398', '#ff9e9e', '#acf9ff', '#f1c1ff'][i % 4];
          if (a < 0.2) {
            c.globalAlpha = a * 5;
            light(x, H * 0.59 + (y - H * 0.59) * a * 5, 6, k + 'ff');
          }
          a = (a - 0.2) / 0.8;
          c.globalAlpha = a > 0 && a < 1 ? pow(1 - a, 2) : 0;
          if (c.globalAlpha) light(x, y, R * 1.6, k + 'b5');
          for (let j = 0; j < 134; j++) {
            const b = j * 2.4,
              rad = R * Math.sqrt(rand()),
              life = 0.62 + rand() * 0.38;
            if (a < 0 || a > life) continue;
            for (let h = 0; h < 5; h++) {
              const q = Math.max(0, a - 0.009 * h),
                d = (1 - pow(1 - q, 3)) * rad;
              c.globalAlpha = Math.min(1, (life - a) * 2.2) * (1 - h / 5);
              light(x + cos(b) * d, y + sin(b) * d + q * q * 61, 3.4 - h * 0.45, k + 'ff');
            }
          }
        }
      }
    }
    c.globalAlpha = 1;
  }, [W, H, f, kind, n, day]);
  return (
    <AbsoluteFill>
      <Img
        src={staticFile('mai-living/scene-' + (day ? kind : 'night') + '.png')}
        style={{ width: '100%', height: '100%', objectFit: 'cover' }}
      />
      <canvas width={W} height={H} ref={canvas} style={{ position: 'absolute' }} />
    </AbsoluteFill>
  );
};
const Root = () => (
  <>
    {Object.entries(kinds).map(([kind, seconds]) => (
      <Composition
        key={kind}
        id={kind}
        component={Art}
        defaultProps={{ kind }}
        durationInFrames={seconds * 24}
        fps={24}
        width={['tea', 'desk'].includes(kind) ? 2184 : 1980}
        height={['tea', 'desk'].includes(kind) ? 728 : 792}
      />
    ))}
  </>
);
registerRoot(Root);
