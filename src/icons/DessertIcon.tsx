/** 16 款甜品图标：统一 48×48 规整坐标矢量，几何清晰、风格一致。 */
import type { ReactNode } from 'react';
import type { DessertId } from '../game/recipes';

interface Props { id: DessertId; size?: number; color?: string; silhouette?: boolean; className?: string }

const G = ({ children }: { children: ReactNode }) => <>{children}</>;

/** 通用杯体 / 层线 / 杯口，保持同一套几何语言 */
const Cup = ({ x = 14, top = 30, bottom = 40, w = 20 }: { x?: number; top?: number; bottom?: number; w?: number }) => (
  <path d={`M ${x} ${top} L ${x + 2} ${bottom - 2} Q ${x + 3} ${bottom} ${x + 6} ${bottom} L ${x + w - 6} ${bottom} Q ${x + w - 3} ${bottom} ${x + w - 2} ${bottom - 2} L ${x + w} ${top} Z`} />
);

export function DessertIcon({ id, size = 36, color = '#6B4A36', silhouette = false, className }: Props) {
  const c = silhouette ? 'currentColor' : color;
  const common = { fill: 'none', stroke: c, strokeWidth: 2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  const soft = { fill: c, opacity: silhouette ? 0.5 : 0.22, stroke: 'none' };
  const art: Record<DessertId, ReactNode> = {
    milk: <G><path {...common} d="M18 12h12v6l4 5v17a2 2 0 0 1-2 2H16a2 2 0 0 1-2-2V23l4-5z" /><path {...common} d="M18 12l6 6 6-6M14 27h20" /><circle {...soft} cx={24} cy={33} r={4} /></G>,
    tea: <G><path {...common} d="M12 22h24v8a10 10 0 0 1-10 10h-4a10 10 0 0 1-10-10z" /><path {...common} d="M36 24h3a4 4 0 0 1 0 8h-3M18 17c0-3 3-4 3-7 3 2 4 5 2 7M14 40h22" /></G>,
    cocoa: <G><path {...common} d="M24 10c8 0 13 6 13 14S32 38 24 38 11 32 11 24s5-14 13-14z" /><path {...common} d="M24 10c-5 6-5 22 0 28M16 14c3 4 3 16 0 20M32 14c-3 4-3 16 0 20" /><path fill={c} opacity={0.24} d="M24 10c8 0 13 6 13 14S32 38 24 38c-3-8-3-20 0-28z" /></G>,
    berry: <G><circle {...common} cx={19} cy={28} r={8} /><circle {...common} cx={29} cy={28} r={8} /><path {...common} d="M24 14c0-4 3-6 7-6-1 4-3 6-7 6zM19 20l3-4M29 20l-2-4" /><circle {...soft} cx={24} cy={27} r={7} /></G>,
    milktea: <G><Cup /><path {...common} d="M13 16h22M26 16l4-8" /><circle cx={20} cy={35} r={2.2} fill={c} /><circle cx={26} cy={35} r={2.2} fill={c} /><circle cx={31} cy={34} r={1.8} fill={c} /></G>,
    hotchoc: <G><path {...common} d="M12 20h22v12a8 8 0 0 1-8 8h-6a8 8 0 0 1-8-8zM34 22h3a5 5 0 0 1 0 10h-3M10 42h26" /><path {...common} d="M19 14c0-3 3-4 2-7M27 14c0-3 3-4 2-7" /><path fill={c} opacity={silhouette ? 0.45 : 0.25} d="M14 26h18v6a6 6 0 0 1-6 6h-6a6 6 0 0 1-6-6z" /></G>,
    berrymilk: <G><Cup /><path {...common} d="M13 16h22" /><path fill={c} opacity={0.28} d="M15 28h18l-1 9a2 2 0 0 1-2 2H18a2 2 0 0 1-2-2z" /><circle {...common} cx={19} cy={13} r={3} /><circle {...common} cx={26} cy={12} r={3} /><path {...common} d="M22 8l2-3" /></G>,
    chocotea: <G><path {...common} d="M12 22h24v8a10 10 0 0 1-10 10h-4a10 10 0 0 1-10-10z" /><path {...common} d="M36 24h3a4 4 0 0 1 0 8h-3" /><rect x={19} y={13} width={10} height={9} rx={1.5} {...common} /><path {...common} d="M24 13v9M19 17.5h10" /></G>,
    fruittea: <G><path {...common} strokeWidth={2.6} d="M14 18h20l-2 18a3 3 0 0 1-3 3H19a3 3 0 0 1-3-3z" /><path {...common} strokeWidth={2.6} d="M12 18h24M27 18l4-8" /><path fill={c} opacity={0.30} d="M15 26h18l-1 10a2 2 0 0 1-2 2H18a2 2 0 0 1-2-2z" /><circle {...common} strokeWidth={2.4} cx={31} cy={31} r={4} /><path {...common} d="M31 27v8M27 31h8" /></G>,
    truffle: <G><circle {...common} cx={24} cy={27} r={13} /><path {...common} d="M13 22l7 4 4-6 5 5 6-3M14 32l6-3 5 4 5-4 4 2" /><circle {...soft} cx={24} cy={27} r={12} /></G>,
    parfait: <G><path {...common} d="M16 10h16l-2 30a3 3 0 0 1-3 3h-6a3 3 0 0 1-3-3zM16 10l2-4h12l2 4" /><path {...common} d="M17 20h14M18 28h12" /><path fill={c} opacity={0.25} d="M17 21h14l-1 7H18z" /><circle {...common} cx={21} cy={8} r={3} /><path {...common} d="M24 6l2-3" /></G>,
    mousse: <G><path {...common} d="M11 22h26v14a4 4 0 0 1-4 4H15a4 4 0 0 1-4-4zM11 22l4-9h18l4 9" /><path {...common} d="M11 30h26" /><path fill={c} opacity={0.25} d="M13 31h22v5a3 3 0 0 1-3 3H16a3 3 0 0 1-3-3z" /><circle {...common} cx={24} cy={10} r={3} /></G>,
    cheesetea: <G><Cup /><path {...common} d="M13 16h22M12 24h24" /><path fill={c} opacity={0.3} d="M14 17h20l-1 7H15z" /><path {...common} d="M17 12c3-3 11-3 14 0" /></G>,
    ganache: <G><rect x={10} y={17} width={28} height={20} rx={2} {...common} /><path {...common} d="M10 25h28M24 17v20M17 17v8M31 25v12" /><rect x={12} y={19} width={24} height={16} rx={1} fill={c} opacity={0.2} /></G>,
    sundae: <G><path {...common} d="M16 22h16l-2 16a4 4 0 0 1-4 3h-4a4 4 0 0 1-4-3zM14 22h20" /><path {...common} d="M17 20c-3-4-1-8 2-9 1-4 9-5 11 0 4 2 4 7 1 9" /><circle {...common} cx={24} cy={9} r={3} /><path fill={c} opacity={0.22} d="M18 24h12l-2 13a3 3 0 0 1-3 3h-2a3 3 0 0 1-3-3z" /></G>,
    opera: <G><path {...common} d="M10 19h28l-3 21a2 2 0 0 1-2 2H15a2 2 0 0 1-2-2z" /><path {...common} d="M11 26h26M12 33h24" /><path {...common} d="M10 19l4-7h20l4 7" /><path fill={c} opacity={0.26} d="M11 27h26v6H12z" /><path {...common} d="M20 12l2-4h4l2 4" /></G>,
  };
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" className={className}
      aria-hidden="true" focusable="false" fill="none" xmlns="http://www.w3.org/2000/svg">
      {art[id]}
    </svg>
  );
}
