/**
 * 轻量 HCT 动态取色（色相 / 彩度 / 色调三轴 + 对比度护栏）。
 * 抽取思路自 glass-lab 的 drop-in/aosp/dynamicColor.ts（HCT、QuantizerWsmeans + Score、
 * M3ThemeTokens），此处仅保留独立小作品需要的等价接口：糖色派生、主色平滑过渡、
 * 文字对比度护栏。不引入 53KB 内核与 Quantizer 全量管线，接口可替换。
 */
export interface Sugar { r: number; g: number; b: number }
export interface HctLike { h: number; c: number; t: number }

export function hexToRgb(hex: string): Sugar {
  const h = hex.replace('#', '');
  const v = h.length === 3 ? h.split('').map((x) => x + x).join('') : h;
  return { r: parseInt(v.slice(0, 2), 16), g: parseInt(v.slice(2, 4), 16), b: parseInt(v.slice(4, 6), 16) };
}
export function rgbToHex(c: Sugar): string {
  const f = (x: number) => Math.max(0, Math.min(255, Math.round(x))).toString(16).padStart(2, '0');
  return `#${f(c.r)}${f(c.g)}${f(c.b)}`;
}
export function toHct(hex: string): HctLike {
  const { r, g, b } = hexToRgb(hex);
  const R = r / 255, G = g / 255, B = b / 255;
  const max = Math.max(R, G, B), min = Math.min(R, G, B), d = max - min;
  let h = 0;
  if (d > 0) {
    if (max === R) h = ((G - B) / d) % 6;
    else if (max === G) h = (B - R) / d + 2;
    else h = (R - G) / d + 4;
    h = (h * 60 + 360) % 360;
  }
  const l = (max + min) / 2;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  return { h, c: s, t: l };
}
export function hctToHex(x: HctLike): string {
  const { h, c, t } = x;
  const a = c * Math.min(t, 1 - t);
  const hp = h / 60;
  const f = (n: number) => {
    const k = (n + hp) % 12;
    return t - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
  };
  return rgbToHex({ r: f(0) * 255, g: f(8) * 255, b: f(4) * 255 });
}
/** 主色平滑过渡：色相走最短弧，彩度/色调线性插值 */
export function lerpHct(a: string, b: string, t: number): string {
  const A = toHct(a), B = toHct(b);
  let dh = ((B.h - A.h + 540) % 360) - 180;
  const k = Math.max(0, Math.min(1, t));
  return hctToHex({ h: (A.h + dh * k + 360) % 360, c: A.c + (B.c - A.c) * k, t: A.t + (B.t - A.t) * k });
}
/** 背景色场：高色调、低彩度，避免刺眼脏色 */
export function ambientColor(hex: string, toneLift = 0.28): string {
  // 清爽青蓝基底：最高阶糖色只作暖调克制点缀，绝不落成灰褐泥巴色
  const x = toHct(hex);
  const base = 208;
  const dh = ((x.h - base + 540) % 360) - 180;
  return hctToHex({ h: (base + dh * 0.20 + 360) % 360,
    c: Math.min(0.18, x.c * 0.26), t: Math.min(0.925, 0.865 + toneLift * 0.10) });
}
/** 甜品玻璃糖色：纯色 + alpha，绝不写渐变 */
export function sugarTint(hex: string, alpha: number, mode: 'dessert' | 'liquid' | 'matte'): string {
  if (mode === 'matte') return `rgba(246, 240, 231, ${Math.max(0.82, alpha)})`;
  if (mode === 'liquid') return `rgba(255, 255, 255, ${Math.min(0.22, alpha * 0.5)})`;
  const { r, g, b } = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}
export function relativeLuminance(hex: string): number {
  const { r, g, b } = hexToRgb(hex);
  const f = (v: number) => { const x = v / 255; return x <= 0.04045 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}
/** 棋子实际底色基底（与 :root --tlj-base 单一真值；验收脚本读同一变量） */
export const TILE_BASE = '#DCEEFB';
/** 文字对比度护栏：按 WCAG 在深墨 / 近白之间择高，不用固定亮度阈值（中等底色会误判白字） */
export function onColor(hex: string): string {
  const dark = '#3B2E28', light = '#FFF9F2';
  const L = relativeLuminance(hex);
  const cDark = (L + 0.05) / (relativeLuminance(dark) + 0.05);
  const cLight = (relativeLuminance(light) + 0.05) / (L + 0.05);
  return cDark >= cLight ? dark : light;
}
export function contrastRatio(a: string, b: string): number {
  const la = relativeLuminance(a), lb = relativeLuminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/** 实际底板亮度：把半透明糖色 alpha 合成到棋盘底色，再据此择黑/白前景 */
export function compositeHex(hex: string, alpha: number, baseHex: string): string {
  const a = Math.max(0, Math.min(1, alpha));
  const c = hexToRgb(hex), b = hexToRgb(baseHex);
  return rgbToHex({ r: c.r * a + b.r * (1 - a), g: c.g * a + b.g * (1 - a), b: c.b * a + b.b * (1 - a) });
}
