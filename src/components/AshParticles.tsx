import React, { useMemo } from 'react';

interface AshParticlesProps {
  count?: number;
  emberRatio?: number;
}

export const AshParticles: React.FC<AshParticlesProps> = ({
  count = 28,
  emberRatio = 0.22,
}) => {
  const motes = useMemo(() => {
    return Array.from({ length: count }, (_, idx) => {
      const isEmber = (idx * 37) % 100 < emberRatio * 100;
      const size = isEmber ? 2 + (idx % 3) : 2 + (idx % 4);
      const left = (idx * 67.3 + 9) % 100;
      const duration = 9 + ((idx * 19) % 11);
      const delay = -((idx * 3.7) % duration);
      const dx = `${((idx % 2 === 0 ? -1 : 1) * (18 + (idx % 5) * 14))}px`;
      const opacity = isEmber ? 0.65 : 0.28 + (idx % 4) * 0.08;

      return { idx, isEmber, size, left, duration, delay, dx, opacity };
    });
  }, [count, emberRatio]);

  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      {motes.map((m) => (
        <span
          key={m.idx}
          className="ash-mote"
          style={
            {
              left: `${m.left}%`,
              width: `${m.size}px`,
              height: `${m.size}px`,
              animationDuration: `${m.duration}s`,
              animationDelay: `${m.delay}s`,
              '--ash-dx': m.dx,
              '--ash-opacity': String(m.opacity),
              backgroundColor: m.isEmber ? '#ff7b39' : '#d8d2c5',
              boxShadow: m.isEmber ? '0 0 8px rgba(255,123,57,0.85)' : 'none',
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  );
};
