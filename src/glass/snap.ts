/**
 * 自由吸附拖拽物理（R4）
 * 复用真源 dragPhysics.rubberClamp2 的「界内 1:1 跟手 / 界外双曲阻尼」语义，
 * 位移严格有上限，避免偏移过度；沿拖拽主轴做克制 Q 弹拉伸 + 垂直压扁；
 * 面对面边缘间隙进入 spacing/2 窗口时按 C1 渐入细颈（§34/§59，无全局 smin）。
 */
import { rubberClamp2 } from '../lab/glass/dragPhysics';
import { smoothstepWindow, type NeckPlan } from './fusion';
import { cellLeft, cellTop, gridMetrics, BOARD_GAP, BOARD_PADDING } from './metrics';

export const SNAP = {
  /** 位移上限 = min(cell × 0.42, 34px)；超过只剩 6px 渐近余量 */
  dragFraction: 0.42,
  dragCapPx: 34,
  overshoot: 6,
  /** Q 弹小形变：主轴拉伸 / 副轴压扁，绝不放大到变形 */
  stretchGain: 0.10,
  squashGain: 0.06,
  /** 邻格接通窗口：静止间距 10px > 8 → 不动不吸附，靠近才 C1 渐入 */
  neckWindow: 8,
  neckRadius: 3.2,
  /** 控制栏按钮捕获窗口：覆盖棋盘底行到控制栏的间距，靠近才渐入 */
  buttonWindowPx: 240,
  buttonNeckMin: 1.8,
  buttonRange: 2.4,
} as const;

export interface DragPose { dx: number; dy: number; sx: number; sy: number; magnitude: number }

/** 限幅位移 + Q 弹形变；raw 为原始跟手向量 */
export function dragPose(rawX: number, rawY: number, cell: number): DragPose {
  const limit = Math.min(cell * SNAP.dragFraction, SNAP.dragCapPx);
  const { dx, dy } = rubberClamp2(rawX, rawY, limit, SNAP.overshoot);
  const magnitude = Math.hypot(dx, dy);
  const t = Math.min(1, magnitude / Math.max(1, limit));
  // 主轴跟随拖拽方向拉伸，副轴等量压扁；斜向按两轴分量分配
  const ax = Math.abs(dx) / Math.max(1, magnitude), ay = Math.abs(dy) / Math.max(1, magnitude);
  return {
    dx, dy,
    sx: 1 + SNAP.stretchGain * t * ax - SNAP.squashGain * t * ay,
    sy: 1 + SNAP.stretchGain * t * ay - SNAP.squashGain * t * ax,
    magnitude,
  };
}

export interface SnapTarget {
  /** 目标唯一键：格子 index 或按钮 aria-label */
  key: string;
  kind: 'cell' | 'button';
  /** 屏幕坐标中心 */
  cx: number; cy: number;
  /** 面对面边缘间隙 */
  edgeGap: number;
  weight: number;
  color: string;
  /** 细颈两端（屏幕坐标，面对面的边缘中点） */
  a: { x: number; y: number }; b: { x: number; y: number };
  plan: NeckPlan;
}

/** 由间隙算 C1 权重与细颈胶囊计划 */
export function makeNeck(a: { x: number; y: number }, b: { x: number; y: number }, edgeGap: number,
  window: number = SNAP.neckWindow): { weight: number; plan: NeckPlan } {
  const weight = smoothstepWindow(window, Math.max(0, edgeGap));
  return {
    weight,
    plan: { a, b, gap: edgeGap, weight, radius: SNAP.neckRadius * weight, active: weight > 0 },
  };
}

/** 邻格 8 向吸附候选（棋盘局部坐标 → 屏幕坐标），任意方向细颈 */
export function cellTargets(size: number, boardRect: DOMRect, col: number, row: number,
  pose: DragPose, occupied: (r: number, c: number) => string | null): SnapTarget[] {
  const m = gridMetrics(size);
  const half = m.cell / 2;
  const centerX = cellLeft(m, col) + half + pose.dx;
  const centerY = cellTop(m, row) + half + pose.dy;
  const out: SnapTarget[] = [];
  for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [-1, 1], [1, -1], [1, 1]] as const) {
    const r = row + dr, c = col + dc;
    if (r < 0 || r > 3 || c < 0 || c > 3) continue;
    const tx = cellLeft(m, c) + half, ty = cellTop(m, r) + half;
    const ddx = tx - centerX, ddy = ty - centerY;
    const along = Math.max(Math.abs(ddx), Math.abs(ddy));
    const across = Math.min(Math.abs(ddx), Math.abs(ddy));
    if (across > m.cell * 1.02) continue;
    // 对角按主轴间距折算面对面间隙（真源 spacing 单一尺度，不自造第二长度量）
    const edgeGap = Math.max(0, along - m.cell - (dr !== 0 && dc !== 0 ? across * 0.4 : 0));
    if (edgeGap > SNAP.neckWindow) continue;
    const sx = boardRect.left + centerX, sy = boardRect.top + centerY;
    const bx = boardRect.left + tx, by = boardRect.top + ty;
    const len = Math.max(1, Math.hypot(ddx, ddy));
    const ux = ddx / len, uy = ddy / len;
    const a = { x: sx + ux * half, y: sy + uy * half };
    const b = { x: bx - ux * half, y: by - uy * half };
    const { weight, plan } = makeNeck(a, b, edgeGap);
    if (!plan.active) continue;
    out.push({ key: `cell:${r * 4 + c}`, kind: 'cell', cx: bx, cy: by, edgeGap, weight,
      color: occupied(r, c) ?? '#FFFFFF', a, b, plan });
  }
  return out;
}

/** 控制栏按钮吸附候选（跨容器，屏幕坐标）：面对面 + 水平重叠才渐入 */
export function buttonTargets(tileRect: DOMRect, pose: DragPose, cell: number): SnapTarget[] {
  const sx = tileRect.left + tileRect.width / 2 + pose.dx;
  const sy = tileRect.top + tileRect.height / 2 + pose.dy;
  const window = SNAP.buttonWindowPx;
  const out: SnapTarget[] = [];
  document.querySelectorAll<HTMLElement>('.tlj-ctrl').forEach((btn) => {
    const r = btn.getBoundingClientRect();
    const bx = r.left + r.width / 2, by = r.top + r.height / 2;
    const verticalGap = (by - r.height / 2) - (sy + tileRect.height / 2);
    if (verticalGap < -r.height * 0.35) return;
    // 水平错位折算进边缘间隙：任意方向靠近都按单一尺度 C1 渐入
    const horizontalGap = Math.max(0, Math.abs(bx - sx) - (tileRect.width + r.width) / 2);
    const ddx = bx - sx, ddy = by - sy;
    const dist = Math.hypot(ddx, ddy);
    if (dist > cell * SNAP.buttonRange + BOARD_PADDING) return;
    const edgeGap = Math.hypot(Math.max(0, verticalGap), horizontalGap);
    if (edgeGap > window) return;
    const weight = smoothstepWindow(window, edgeGap);
    if (weight <= 0.001) return;
    const ux = ddx / Math.max(1, dist), uy = ddy / Math.max(1, dist);
    const a = { x: sx + ux * tileRect.width / 2, y: sy + uy * tileRect.height / 2 };
    const b = { x: bx - ux * r.width / 2, y: by - uy * r.height / 2 };
    const { plan } = makeNeck(a, b, edgeGap, window);
    // 长距离张力丝给可见下限，避免半径随权重趋零而消失
    if (plan.radius < SNAP.buttonNeckMin) plan.radius = SNAP.buttonNeckMin * Math.max(0.4, weight);
    out.push({ key: `btn:${btn.getAttribute('aria-label') ?? ''}`, kind: 'button', cx: bx, cy: by,
      edgeGap, weight, color: '#FFFFFF', a, b, plan });
  });
  // 只保留最靠近的一颗按钮，避免四条长丝同时出现
  return out.sort((x, y) => y.weight - x.weight).slice(0, 1);
}

export { BOARD_GAP };
