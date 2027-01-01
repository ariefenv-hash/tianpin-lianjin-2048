/**
 * 液态玻璃契约层。
 * 抽取/等价重写自 ariefenv-hash/md3e-try @ glass-lab/38a933ef0 的
 *   - scripts/unified-lab/src/glass/edgeRefraction.ts（§63 EDGE_REFRACTION）
 *   - scripts/unified-lab/src/glass/refractionLayering.ts（§62 REFRACTION_LAYER_POLICY）
 *   - scripts/unified-lab/src/glass/fusionStandards.ts、engineCapabilities.ts
 * 只搬契约与数学，不搬 unified-lab / controlBridge 等展厅演示实现。
 * 接口保持清晰，可直接替换为 drop-in/glass 版本。
 */
export type GlassMode = 'matte' | 'liquid' | 'dessert';
export const GLASS_MODES: readonly GlassMode[] = ['matte', 'liquid', 'dessert'];
export const GLASS_MODE_LABEL: Record<GlassMode, string> = {
  matte: '哑光', liquid: '清玻璃', dessert: '甜品',
};

/** §63 统一边缘折射契约：防「整字拉伸」 */
export const EDGE_REFRACTION = {
  profile: 'rim',            // mag=(1-t)²，中心幅值恒 0
  bezelFraction: 0.28,       // 单侧边缘带宽 / 短边
  scaleFraction: 0.40,       // 位移 scale / 短边
  maxScaleFraction: 0.5,     // scale 恒 ≤ 本地半径
  dispersion: 0,             // 单通道：禁止三通道色散叠影
  channels: 1,
  centerRatioLimit: 0.10,
  activeFracLimit: 0.80,
  pressOnly: true,
  activeLensCap: 3,          // 移动/合体中的棋子优先占用名额
} as const;

/** §62 折射层级裁决：祖先不触发 Backdrop Root 截断 */
export const REFRACTION_LAYER_POLICY = {
  pressOnly: true,
  glassAboveContent: true,
  forbidAncestorBackdropRoot: true,
  bakeInLocalBox: true,
  restingCost: 0,
  trackReadabilityException: 'saturate(1.18)',
} as const;

/** 融合演出 4 拍时长（ms）：每拍 ≥70ms，真机上肉眼可辨，总 380ms */
export const FUSION_TIMELINE = {
  approach: 140, bridge: 230, collapse: 300, settle: 380,
} as const;

export type GlassEngine = 'svg' | 'css';
export interface EngineSnapshot { engine: GlassEngine; svgBackdropFilter: boolean; reason: string }

/** 只读能力探测：Chromium 系走 feDisplacementMap，其余优雅降级为 CSS 毛玻璃 */
export function detectEngine(): EngineSnapshot {
  if (typeof window === 'undefined' || typeof CSS === 'undefined' || typeof CSS.supports !== 'function') {
    return { engine: 'css', svgBackdropFilter: false, reason: 'no CSS.supports' };
  }
  const svg = CSS.supports('backdrop-filter', 'url("#tlj-rim")') || CSS.supports('-webkit-backdrop-filter', 'url("#tlj-rim")');
  const ua = navigator.userAgent;
  const chromium = /Chrom(e|ium)|Edg|OPR/.test(ua);
  const ok = svg && chromium;
  return { engine: ok ? 'svg' : 'css', svgBackdropFilter: svg,
    reason: ok ? 'SVG-in-backdrop-filter' : 'CSS frosted fallback' };
}

export function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;
}
export function prefersReducedTransparency(): boolean {
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-transparency: reduce)').matches === true;
}

/** 活跃重折射名额：静止棋盘不挂满 16 颗重滤镜 */
export class LensBudget {
  private held = new Set<number>();
  constructor(private readonly cap: number = EDGE_REFRACTION.activeLensCap) {}
  acquire(uid: number): boolean {
    if (this.held.has(uid)) return true;
    if (this.held.size >= this.cap) return false;
    this.held.add(uid);
    return true;
  }
  release(uid: number): void { this.held.delete(uid); }
  clear(): void { this.held.clear(); }
  get size(): number { return this.held.size; }
}
