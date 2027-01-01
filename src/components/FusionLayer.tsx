/** ② 搭桥 / ③ 塌缩：克制细颈融合桥（硬 min 并集 + 局部细颈胶囊），非全局 smin。 */
import { DESSERT_BY_ID } from '../game/recipes';
import type { FusionSpec } from '../game/logic';
import { buildNeckPlan, neckPath, type FusionPhase } from '../glass/fusion';

interface Props { fusions: FusionSpec[]; phase: FusionPhase; size: number; spacing: number }

export function FusionLayer({ fusions, phase, size, spacing }: Props) {
  const show = phase === 'bridge' || phase === 'collapse';
  if (!show || !fusions.length || size <= 0) return null;
  const cell = size / 4;
  const center = (p: readonly [number, number]) => ({ x: (p[1] + 0.5) * cell, y: (p[0] + 0.5) * cell });
  return (
    <svg className="tlj-fusion" viewBox={`0 0 ${size} ${size}`} width="100%" height="100%" aria-hidden="true">
      <defs>
        {fusions.map((f, i) => (
          <linearGradient key={i} id={`tlj-neck-${i}`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor={DESSERT_BY_ID[DESSERT_BY_ID[f.result.id].formula?.[0] ?? 'milk'].color} />
            <stop offset="50%" stopColor={DESSERT_BY_ID[f.result.id].color} />
            <stop offset="100%" stopColor={DESSERT_BY_ID[DESSERT_BY_ID[f.result.id].formula?.[1] ?? 'tea'].color} />
          </linearGradient>
        ))}
      </defs>
      {fusions.map((f, i) => {
        // 两源在搭桥期停于目标格两侧 ±spacing，颈长随 C1 权重渐入
        const t = center(f.target);
        const axis = f.fromA[0] === f.fromB[0] ? 'x' : 'y';
        const a = axis === 'x' ? { x: t.x - spacing, y: t.y } : { x: t.x, y: t.y - spacing };
        const b = axis === 'x' ? { x: t.x + spacing, y: t.y } : { x: t.x, y: t.y + spacing };
        const plan = buildNeckPlan(a, b, cell * 0.3, cell * 0.3);
        const d = neckPath(plan);
        if (!d) return null;
        return (
          <g key={i} opacity={phase === 'collapse' ? 0.55 : 1}>
            <path d={d} fill={`url(#tlj-neck-${i})`} fillOpacity={0.72 * plan.weight} />
            <path d={d} fill="none" stroke="#FFF9F2" strokeWidth={0.7} strokeOpacity={0.5 * plan.weight} />
          </g>
        );
      })}
    </svg>
  );
}
