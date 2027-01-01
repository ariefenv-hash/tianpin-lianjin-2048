/** ② 搭桥 / ③ 塌缩：克制细颈融合桥（硬 min 并集 + 局部细颈胶囊），非全局 smin。
 *  R3：几何改由 gridMetrics 驱动，与凹槽/棋子共用同一组真值，桥不再画歪。 */
import { DESSERT_BY_ID, type DessertId } from '../game/recipes';
import type { FusionSpec } from '../game/logic';
import { buildNeckPlan, neckPath, type FusionPhase } from '../glass/fusion';
import { cellLeft, cellTop, gridMetrics } from '../glass/metrics';

interface Props {
  fusions: FusionSpec[]; phase: FusionPhase; size: number; spacing: number;
  sources: { uid: number; id: DessertId }[];
}

export function FusionLayer({ fusions, phase, size, spacing, sources }: Props) {
  const show = phase === 'bridge' || phase === 'collapse';
  if (!show || !fusions.length || size <= 0) return null;
  const m = gridMetrics(size);
  const center = (p: readonly [number, number]) => ({
    x: cellLeft(m, p[1]) + m.cell / 2,
    y: cellTop(m, p[0]) + m.cell / 2,
  });
  const colorOf = (uid: number, fallback: string) =>
    DESSERT_BY_ID[sources.find((s) => s.uid === uid)?.id ?? 'milk'].color || fallback;
  return (
    <svg className="tlj-fusion" viewBox={`0 0 ${size} ${size}`} width="100%" height="100%" aria-hidden="true">
      <defs>
        {fusions.map((f, i) => (
          <linearGradient key={i} id={`tlj-neck-${i}`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor={colorOf(f.a, '#EAF4FF')} />
            <stop offset="50%" stopColor={DESSERT_BY_ID[f.result.id].color} />
            <stop offset="100%" stopColor={colorOf(f.b, '#EAF4FF')} />
          </linearGradient>
        ))}
      </defs>
      {fusions.map((f, i) => {
        const t = center(f.target);
        const axis = f.fromA[0] === f.fromB[0] ? 'x' : 'y';
        const a = axis === 'x' ? { x: t.x - spacing, y: t.y } : { x: t.x, y: t.y - spacing };
        const b = axis === 'x' ? { x: t.x + spacing, y: t.y } : { x: t.x, y: t.y + spacing };
        const plan = buildNeckPlan(a, b, m.cell * 0.3, m.cell * 0.3);
        const d = neckPath(plan);
        if (!d) return null;
        return (
          <g key={i} className="tlj-neck">
            <path d={d} fill={`url(#tlj-neck-${i})`} fillOpacity={0.78 * plan.weight} />
            <path d={d} fill="none" stroke="#FFFFFF" strokeWidth={0.9} strokeOpacity={0.62 * plan.weight} />
          </g>
        );
      })}
    </svg>
  );
}
