import { useMemo } from 'react';
import { formatBalanceAmount, type MidLedgerChartPoint } from '@astro/shared/dailyAccountReport';

const CX = 160;
const CY = 92;
const RX = 118;
const RY = 62;
const DEPTH = 18;
/** A full 360° arc has identical endpoints and renders nothing in SVG. */
const MAX_SWEEP = 359.99;

const polar = (angle: number, radiusX = RX, radiusY = RY) => {
  const rad = ((angle - 90) * Math.PI) / 180;
  return { x: CX + radiusX * Math.cos(rad), y: CY + radiusY * Math.sin(rad) };
};

/** SVG pie with extruded side faces for a simple 3D look. */
export default function DarPie3D({ points }: { points: MidLedgerChartPoint[] }) {
  const slices = useMemo(() => {
    const active = points.filter((point) => point.amount > 0);
    const total = active.reduce((sum, point) => sum + point.amount, 0);
    if (!total) return [];
    let cursor = 0;
    return active.map((point) => {
      const portion = point.amount / total;
      const sweep = Math.min(Math.max(portion * 360, 0.01), MAX_SWEEP);
      const start = cursor;
      cursor += sweep;
      const large = sweep > 180 ? 1 : 0;
      const p0 = polar(start);
      const p1 = polar(cursor);
      return {
        ...point,
        portion,
        mid: polar(start + sweep / 2, RX * 0.62, RY * 0.62),
        path: `M ${CX} ${CY} L ${p0.x} ${p0.y} A ${RX} ${RY} 0 ${large} 1 ${p1.x} ${p1.y} Z`,
        sidePath: [
          `M ${p0.x} ${p0.y}`,
          `L ${p0.x} ${p0.y + DEPTH}`,
          `A ${RX} ${RY} 0 ${large} 1 ${p1.x} ${p1.y + DEPTH}`,
          `L ${p1.x} ${p1.y}`,
          `A ${RX} ${RY} 0 ${large} 0 ${p0.x} ${p0.y}`,
          'Z',
        ].join(' '),
      };
    });
  }, [points]);

  if (!slices.length) {
    return (
      <div className="dar-pie3d">
        <div className="dar-pie3d__empty">No amounts to chart</div>
      </div>
    );
  }

  return (
    <div className="dar-pie3d">
      <div className="dar-pie3d__visual">
        <svg viewBox="0 0 320 190" className="dar-pie3d__svg" role="img" aria-label="Day report pie">
          <ellipse
            className="dar-pie3d__shadow"
            cx={CX}
            cy={CY + DEPTH + 10}
            rx={RX * 0.92}
            ry={RY * 0.55}
          />
          {slices.map((slice) => (
            <path key={`side-${slice.key}`} d={slice.sidePath} fill={slice.color} opacity={0.55} />
          ))}
          {slices.map((slice) => (
            <g key={slice.key}>
              <path d={slice.path} fill={slice.color} stroke="#fff" strokeWidth={1.2} />
              {slice.portion >= 0.08 ? (
                <text
                  x={slice.mid.x}
                  y={slice.mid.y}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  className="dar-pie3d__slice-label"
                >
                  {Math.round(slice.portion * 100)}%
                </text>
              ) : null}
            </g>
          ))}
        </svg>
      </div>
      <div className="dar-pie3d__legend">
        {points.map((point) => (
          <div key={point.key} className="dar-pie3d__legend-item">
            <span className="dar-pie3d__swatch" style={{ background: point.color }} />
            <div>
              <strong>{point.label}</strong>
              <em>
                {formatBalanceAmount(point.amount)} · {point.count || 0} txn
              </em>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
