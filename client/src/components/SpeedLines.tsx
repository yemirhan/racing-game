import React, { useMemo } from 'react';

interface SpeedLinesProps {
  speed: number;
  maxSpeed: number;
}

const LINE_COUNT = 20;

function SpeedLines({ speed, maxSpeed }: SpeedLinesProps) {
  const threshold = maxSpeed * 0.7;
  const intensity = Math.max(0, (speed - threshold) / (maxSpeed - threshold));

  const lines = useMemo(() => {
    return Array.from({ length: LINE_COUNT }, (_, i) => {
      const angle = (i / LINE_COUNT) * 360 + (Math.random() - 0.5) * 15;
      const distance = 30 + Math.random() * 20;
      const length = 80 + Math.random() * 120;
      const thickness = 1 + Math.random() * 1.5;
      const animDuration = 0.4 + Math.random() * 0.4;
      const animDelay = Math.random() * 0.5;

      return { angle, distance, length, thickness, animDuration, animDelay };
    });
  }, []);

  if (intensity <= 0) return null;

  return (
    <div
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        width: '100vw',
        height: '100vh',
        pointerEvents: 'none',
        zIndex: 1000,
        overflow: 'hidden',
        opacity: intensity,
      }}
    >
      <style>{`
        @keyframes speedline-fly {
          0% {
            transform: translateX(0) scaleX(0.3);
            opacity: 0;
          }
          20% {
            opacity: 1;
          }
          100% {
            transform: translateX(100px) scaleX(1);
            opacity: 0;
          }
        }
      `}</style>
      {lines.map((line, i) => (
        <div
          key={i}
          style={{
            position: 'absolute',
            top: '50%',
            left: '50%',
            width: `${line.length}px`,
            height: `${line.thickness}px`,
            background: `linear-gradient(90deg, transparent, rgba(255,255,255,0.8), transparent)`,
            transformOrigin: '0% 50%',
            transform: `rotate(${line.angle}deg) translateX(${line.distance}%)`,
            animation: `speedline-fly ${line.animDuration}s ${line.animDelay}s linear infinite`,
            borderRadius: '1px',
          }}
        />
      ))}
    </div>
  );
}

export default React.memo(SpeedLines);
