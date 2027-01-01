/**
 * 解析解二阶阻尼弹簧（§37 flex 语义的轻量等价）：欠阻尼 / 临界 / 过阻尼三分支，
 * 不用半隐式欧拉，避免 dt 截断积分漂移。按压与松手两套参数。
 */
export interface SpringSpec { response: number; dampingRatio: number }
export interface SpringState { value: number; velocity: number }

export const FLEX_SPEC: Record<'tracking' | 'release', SpringSpec> = {
  tracking: { response: 20, dampingRatio: 0.62 },
  release: { response: 16, dampingRatio: 0.9 },
};

/** 一步解析推进（秒）；返回新值与速度 */
export function stepInteractionChannel(s: SpringState, target: number, spec: SpringSpec, dt: number): SpringState {
  if (dt <= 0) return { ...s };
  const w = spec.response;
  const z = spec.dampingRatio;
  const x0 = s.value - target;
  const v0 = s.velocity;
  if (z < 1) {
    const wd = w * Math.sqrt(1 - z * z);
    const e = Math.exp(-z * w * dt);
    const c = Math.cos(wd * dt), si = Math.sin(wd * dt);
    const A = x0;
    const B = (v0 + z * w * x0) / wd;
    const value = target + e * (A * c + B * si);
    const velocity = e * (-z * w * (A * c + B * si) + (-A * wd * si + B * wd * c));
    return { value, velocity };
  }
  if (z === 1) {
    const e = Math.exp(-w * dt);
    const A = x0, B = v0 + w * A;
    return { value: target + (A + B * dt) * e, velocity: (B - w * (A + B * dt)) * e };
  }
  const k = w * Math.sqrt(z * z - 1);
  const r1 = -z * w + k, r2 = -z * w - k;
  const c2 = (v0 - r1 * x0) / (r2 - r1);
  const c1 = x0 - c2;
  return {
    value: target + c1 * Math.exp(r1 * dt) + c2 * Math.exp(r2 * dt),
    velocity: c1 * r1 * Math.exp(r1 * dt) + c2 * r2 * Math.exp(r2 * dt),
  };
}

/** 采样一条 settle 曲线（用于 WAAPI keyframes），零 React 重渲 */
export function springFrames(from: number, to: number, spec: SpringSpec, durationMs: number, steps = 20): number[] {
  let s: SpringState = { value: from, velocity: 0 };
  const dt = durationMs / 1000 / steps;
  const out: number[] = [from];
  for (let i = 0; i < steps; i++) {
    s = stepInteractionChannel(s, to, spec, dt);
    out.push(s.value);
  }
  return out;
}

/** 按压倍率按控件尺寸自适应派生（对齐 flexPressScale 语义） */
export function flexPressScale(shortPx: number): number {
  return 1 + 0.26 * Math.min(1.4, Math.max(0.6, shortPx / 64));
}

/** 高速滑动时克制的惯性拉伸（界内 1:1，界外双曲阻尼，§34 rubberClamp 语义） */
export function rubberClamp(delta: number, limit: number, overshoot = 12): number {
  const d = Math.abs(delta);
  if (d <= limit) return delta;
  const extra = d - limit;
  const eased = overshoot * (1 - Math.exp(-extra / overshoot));
  return Math.sign(delta) * (limit + eased);
}
