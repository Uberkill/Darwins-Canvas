import React, { useEffect, useState } from 'react';
import './Confetti.css';

interface ConfettiParticle {
  left: number;
  delay: number;
  duration: number;
}

export const Confetti: React.FC = () => {
  const [shouldRender, setShouldRender] = useState(false);
  // Random values are computed once per mount: generating them during render
  // would reshuffle the confetti on every re-render.
  const [particles] = useState<ConfettiParticle[]>(() =>
    Array.from({ length: 40 }, () => ({
      left: Math.random() * 100,
      delay: Math.random() * 0.2,
      duration: 0.8 + Math.random(),
    }))
  );

  useEffect(() => {
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion) return;

    setShouldRender(true);
    const timer = setTimeout(() => setShouldRender(false), 2000);
    return () => clearTimeout(timer);
  }, []);

  if (!shouldRender) return null;

  return (
    <div className="confetti-container" aria-hidden="true">
      {particles.map((p, i) => (
        <div 
          key={i} 
          className={`confetti-particle confetti-color-${i % 4}`}
          style={{
            left: `${p.left}%`,
            animationDelay: `${p.delay}s`,
            animationDuration: `${p.duration}s`
          }}
        />
      ))}
    </div>
  );
};
