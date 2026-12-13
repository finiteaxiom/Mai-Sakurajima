import React from 'react';
import {
  AbsoluteFill,
  Img,
  Composition,
  registerRoot,
  staticFile,
  useCurrentFrame,
  interpolate
} from 'remotion';
function Film() {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ background: 'radial-gradient(ellipse at 50% 38%, #796975,#201d34 76%)' }}>
      {['day', 'dusk', 'rain', 'night', 'sleep', 'day'].map((light, i) => (
        <Img
          key={i}
          src={staticFile('mai-living/house/' + light + '.png')}
          style={{
            position: 'absolute',
            width: '100%',
            opacity: i
              ? interpolate(f, [i * 72 - 42, i * 72 - 1], [0, 1], {
                  extrapolateLeft: 'clamp',
                  extrapolateRight: 'clamp'
                })
              : 1
          }}
        />
      ))}
      {Array.from({ length: 80 }, (_, i) => (
        <div
          key={i}
          style={{
            position: 'absolute',
            left: ((i * 73) % 101) + '%',
            top: ((i * 23 + 100 - (f * 5) / 18) % 100) + '%',
            background: '#ffe4ae',
            opacity: 0.16 + Math.sin((f * Math.PI) / 45 + i) * 0.15,
            borderRadius: 8,
            width: 3 + (i % 5),
            height: 3 + (i % 5)
          }}
        />
      ))}
    </AbsoluteFill>
  );
}
registerRoot(() => (
  <Composition id="SeasideRoom" component={Film} width={1920} height={1080} fps={24} durationInFrames={360} />
));
