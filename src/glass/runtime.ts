/** 玻璃运行时：活跃名额 + 文档级 filter 引用计数，静止棋盘不挂满重滤镜。 */
import { LensBudget, EDGE_REFRACTION } from './contracts';
import { acquireRimFilter, edgeOptics, releaseRimFilter, type EdgeOpts, type EdgeParams } from './edgeOptics';

interface Held { opts: EdgeOpts; p: EdgeParams; url: string }

export class GlassRuntime {
  readonly budget = new LensBudget(EDGE_REFRACTION.activeLensCap);
  private held = new Map<number, Held>();
  strength = 1;
  setStrength(s: number): void { this.strength = Math.max(0, Math.min(1.4, s)); }

  /** 只有移动/合体中的棋子调用；名额满返回 ''，由调用方退回 CSS 轻轮廓 */
  acquire(uid: number, opts: EdgeOpts): string {
    const p = edgeOptics(Math.min(opts.w, opts.h), this.strength);
    if (this.held.has(uid)) return this.held.get(uid)!.url;
    if (!this.budget.acquire(uid)) return '';
    const url = acquireRimFilter(opts, p);
    if (!url) { this.budget.release(uid); return ''; }
    this.held.set(uid, { opts, p, url });
    return url;
  }
  release(uid: number): void {
    const h = this.held.get(uid);
    if (!h) return;
    releaseRimFilter(h.opts, h.p);
    this.held.delete(uid);
    this.budget.release(uid);
  }
  clear(): void { for (const uid of [...this.held.keys()]) this.release(uid); }
  get size(): number { return this.held.size; }
}

/** always 面板：常驻折射但不占交互名额（§19 语义：不抢 cap） */
export function alwaysFilter(opts: EdgeOpts, strength = 1): { url: string; p: EdgeParams } {
  const p = edgeOptics(Math.min(opts.w, opts.h), strength);
  return { url: acquireRimFilter(opts, p), p };
}
export function dropAlwaysFilter(opts: EdgeOpts, strength = 1): void {
  releaseRimFilter(opts, edgeOptics(Math.min(opts.w, opts.h), strength));
}
