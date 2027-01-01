/**
 * 液态融合吸附态：硬 min 并集 + 局部细颈胶囊 + UnionPulse 材质软化脉冲。
 * 严格按 §34 结论：全局 smin 的末项会把每个成员背向侧也压出外扩（k/4），
 * 因此这里绝不做成员两两 smin；只在真实边缘间隙 < window 时生成克制细颈。
 */
export interface Pt { x: number; y: number }

export const NECK = { window: 12, radius: 2.5, joinK: 0 } as const;

/** 硬 min 并集：成员各自维持各的样式，周边凸起结构性为 0 */
export function hardMin(a: number, b: number): number { return Math.min(a, b); }
/** 点到线段距离 − 半径 = 细颈胶囊 SDF */
export function capsuleSdf(p: Pt, a: Pt, b: Pt, radius: number): number {
  const dx = b.x - a.x, dy = b.y - a.y;
  const len2 = dx * dx + dy * dy;
  const t = len2 > 0 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2)) : 0;
  const qx = a.x + t * dx, qy = a.y + t * dy;
  return Math.hypot(p.x - qx, p.y - qy) - radius;
}
/** C1 渐入，无开关跳变 */
export function smoothstepWindow(window: number, gap: number): number {
  if (window <= 0 || gap >= window) return 0;
  const t = 1 - Math.max(0, gap) / window;
  return t * t * (3 - 2 * t);
}
export interface NeckPlan {
  a: Pt; b: Pt; gap: number; weight: number; radius: number; active: boolean;
}
export function buildNeckPlan(a: Pt, b: Pt, radiusA: number, radiusB: number,
  window = NECK.window, radius = NECK.radius): NeckPlan {
  const gap = Math.max(0, Math.hypot(b.x - a.x, b.y - a.y) - radiusA - radiusB);
  const weight = smoothstepWindow(window, gap);
  return { a, b, gap, weight, radius: radius * weight, active: weight > 0 };
}

/** 细颈融合桥 SVG path：两颗甜品的色彩在颈部过渡由渐变描边承担（仅演出图形层） */
export function neckPath(plan: NeckPlan): string {
  const { a, b, radius } = plan;
  if (radius <= 0.05) return '';
  const dx = b.x - a.x, dy = b.y - a.y;
  const len = Math.max(1, Math.hypot(dx, dy));
  const nx = -dy / len * radius, ny = dx / len * radius;
  // 局部细颈胶囊：两端半圆 + 中间直带
  const ang = Math.atan2(dy, dx);
  const ex = Math.cos(ang + Math.PI / 2) * radius, ey = Math.sin(ang + Math.PI / 2) * radius;
  return [
    `M ${a.x + nx} ${a.y + ny}`,
    `A ${radius} ${radius} 0 0 0 ${a.x - nx} ${a.y - ny}`,
    `L ${b.x - ex} ${b.y - ey}`,
    `A ${radius} ${radius} 0 0 0 ${b.x + ex} ${b.y + ey}`,
    `L ${a.x + nx} ${a.y + ny}`, 'Z',
  ].join(' ');
}

/** 融合瞬间的材质软化脉冲：只驱动两个 CSS 变量，静止开销 0 */
export interface PulseState { blur: number; sat: number; settled: boolean }
export function unionPulse(nowMs: number, startMs: number, durationMs = 260): PulseState {
  const t = (nowMs - startMs) / durationMs;
  if (t >= 1 || t < 0) return { blur: 0, sat: 0, settled: true };
  // 快开慢收
  const k = t < 0.18 ? t / 0.18 : Math.pow(1 - (t - 0.18) / 0.82, 2);
  return { blur: 3.2 * k, sat: 0.14 * k, settled: false };
}

/** 4 拍阶段（总时长由 FUSION_TIMELINE 给出） */
export type FusionPhase = 'approach' | 'bridge' | 'collapse' | 'settle' | 'idle';
export function phaseAt(ms: number, timeline: Readonly<Record<Exclude<FusionPhase, 'idle'>, number>>): FusionPhase {
  if (ms < timeline.approach) return 'approach';
  if (ms < timeline.bridge) return 'bridge';
  if (ms < timeline.collapse) return 'collapse';
  if (ms < timeline.settle) return 'settle';
  return 'idle';
}
