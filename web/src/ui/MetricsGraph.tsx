import { useMemo, useRef, useState } from 'react';
import type { EcosystemDataPoint } from '../types';
import { indexFromRatio, indexForTime } from '../utils/graphScrub';

export interface GraphLine {
  key: keyof EcosystemDataPoint;
  className: string;
  label?: string;
}

export interface GraphMarker {
  t: number;
  type: string;
}

interface Props {
  history: EcosystemDataPoint[];
  lines: GraphLine[];
  markers?: GraphMarker[];
}

function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

function markerClass(type: string): string {
  switch (type) {
    case 'KILL':
    case 'EXTINCTION':
      return 'marker-danger';
    case 'WEATHER':
      return 'marker-weather';
    case 'MILESTONE':
      return 'marker-milestone';
    case 'PLAYER_TOOL':
      return 'marker-player';
    default:
      return 'marker-life';
  }
}

export function MetricsGraph({ history, lines, markers = [] }: Props) {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const { points, maxY, xStep } = useMemo(() => {
    let maxFound = 10;
    for (const h of history) {
      for (const line of lines) {
        maxFound = Math.max(maxFound, (h[line.key] as number) || 0);
      }
    }
    const maxY = Math.ceil(maxFound * 1.2);

    const width = 1000;
    const height = 500;
    const xStep = history.length > 1 ? width / (history.length - 1) : 0;

    const pointsObj: Record<string, string> = {};
    for (const line of lines) pointsObj[line.key] = '';

    history.forEach((h, i) => {
      const x = i * xStep;
      for (const line of lines) {
        const val = (h[line.key] as number) || 0;
        const y = height - (val / maxY) * height;
        pointsObj[line.key] += `${x.toFixed(1)},${y.toFixed(1)} `;
      }
    });

    return { points: pointsObj, maxY, xStep };
  }, [history, lines]);

  const times = useMemo(() => history.map((h) => h.time), [history]);

  if (history.length === 0) {
    return <div className="graph-empty">Collecting data...</div>;
  }

  const handlePointer = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0) return;
    setHoveredIndex(indexFromRatio((e.clientX - rect.left) / rect.width, history.length));
  };

  const hovered = hoveredIndex !== null && hoveredIndex >= 0 ? history[hoveredIndex] : null;
  const tooltipLeft = hoveredIndex !== null && history.length > 1
    ? Math.min(88, Math.max(12, (hoveredIndex / (history.length - 1)) * 100))
    : 50;

  const windowStart = times[0];
  const windowEnd = times[times.length - 1];

  return (
    <div
      className="population-graph-container"
      ref={containerRef}
      onPointerMove={handlePointer}
      onPointerDown={handlePointer}
      onPointerLeave={() => setHoveredIndex(null)}
    >
      <div className="graph-y-axis">
        <span>{maxY}</span>
        <span>{Math.floor(maxY / 2)}</span>
        <span>0</span>
      </div>
      <svg className="population-svg" viewBox="0 0 1000 500" preserveAspectRatio="none">
        {markers
          .filter((marker) => marker.t >= windowStart && marker.t <= windowEnd)
          .map((marker, i) => {
            const x = indexForTime(times, marker.t) * xStep;
            return (
              <rect
                key={`${marker.t}-${marker.type}-${i}`}
                x={Math.max(0, x - 2)}
                y={470}
                width={4}
                height={26}
                className={`graph-marker ${markerClass(marker.type)}`}
              />
            );
          })}
        {lines.map((line, i) => (
          <polyline key={i} points={points[line.key].trim()} className={line.className} />
        ))}
        {hoveredIndex !== null && (
          <line
            x1={hoveredIndex * xStep}
            x2={hoveredIndex * xStep}
            y1={0}
            y2={500}
            className="graph-crosshair"
          />
        )}
      </svg>
      {hovered && (
        <div className="graph-readout" style={{ left: `${tooltipLeft}%` }}>
          <div className="graph-readout-time">{formatTime(hovered.time)}</div>
          {lines.map((line) => (
            <div key={line.key} className="graph-readout-row">
              <span className={`graph-readout-dot ${line.className}`} />
              <span>{line.label ?? line.key}</span>
              <strong>{Math.round((hovered[line.key] as number) || 0)}</strong>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
