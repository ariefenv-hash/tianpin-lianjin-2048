import { useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react';
import type { Dir, GameState, MoveAnim, Pos, Tile as TileModel } from '../game/logic';
import { FUSION_TIMELINE, type EngineSnapshot, type GlassMode } from '../glass/contracts';
import { unionPulse, type FusionPhase } from '../glass/fusion';
import { springFrames, type SpringSpec } from '../glass/spring';
import { alwaysFilter, dropAlwaysFilter, GlassRuntime } from '../glass/runtime';
import { Tile } from './Tile';
import { FusionLayer } from './FusionLayer';
import { gridMetrics, BOARD_GAP, BOARD_PADDING } from '../glass/metrics';
import { highestDessert } from '../game/logic';
import { DESSERT_BY_ID } from '../game/recipes';
import { buttonTargets, cellTargets, dragPose, SNAP, type DragPose } from '../glass/snap';
import { SnapLayer, type SnapHandle } from './SnapLayer';

interface View { tile: TileModel; from: Pos | null; to: Pos; die: boolean; born: boolean }
interface Props {
  state: GameState; anim: MoveAnim | null;
  mode: GlassMode; engine: EngineSnapshot; strength: number;
  reduced: boolean; hints: boolean; runtime: GlassRuntime;
  onMove: (d: Dir) => void; onAnimEnd: () => void;
}
const SPACING = BOARD_GAP;
/** 诞生专用弹簧：比真源 release 更快收敛，保证 settle 拍内落定到 1 */
const BIRTH_SPEC: SpringSpec = { response: 34, dampingRatio: 0.78 };
const SETTLE_MS = FUSION_TIMELINE.settle - FUSION_TIMELINE.collapse;

function viewsOf(state: GameState, anim: MoveAnim | null): View[] {
  if (anim) return anim.tiles.map((t) => ({ tile: t.tile, from: t.from, to: t.to, die: t.die, born: t.born }));
  const out: View[] = [];
  for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) {
    const t = state.board[r][c];
    if (t) out.push({ tile: t, from: null, to: [r, c] as Pos, die: false, born: false });
  }
  return out;
}

/** 演出变量一律写在容器上：rAF 不碰棋子 inline style，React 重渲不会覆盖，也不会残留到静止态 */
function resetVars(el: HTMLElement | null) {
  if (!el) return;
  for (const [k, v] of Object.entries({
    '--die-s': '1', '--die-o': '1', '--born-s': '1', '--neck': '0',
    '--sx': '1', '--sy': '1', '--tlj-pulse-blur': '0px', '--tlj-pulse-sat': '0',
    '--drag-x': '0px', '--drag-y': '0px', '--drag-sx': '1', '--drag-sy': '1',
  })) el.style.setProperty(k, v);
}

export function Board({ state, anim, mode, engine, strength, reduced, hints, runtime, onMove, onAnimEnd }: Props) {
  const boardRef = useRef<HTMLDivElement>(null);
  const pointer = useRef<{ x: number; y: number; id: number } | null>(null);
  const [size, setSize] = useState(0);
  const [phase, setPhase] = useState<FusionPhase>('idle');
  const [slid, setSlid] = useState(false);
  const snapRef = useRef<SnapHandle>(null);
  const dragRef = useRef<{
    uid: number; col: number; row: number; x: number; y: number; id: number;
    rect: DOMRect; color: string; pose: DragPose;
  } | null>(null);
  const reboundRaf = useRef(0);
  const dpr = typeof window === 'undefined' ? 1 : Math.min(2.5, window.devicePixelRatio || 1);
  const metrics = gridMetrics(size);
  const cell = metrics.cell > 0 ? metrics.cell : 72;

  useEffect(() => {
    const el = boardRef.current; if (!el) return;
    const ro = new ResizeObserver(([e]) => setSize(e.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // 4 拍演出（总 380ms）：① 滑近 ② 搭桥 ③ 塌缩 + 软化脉冲 ④ 回弹定型
  useEffect(() => {
    const board = boardRef.current;
    if (!anim) { setPhase('idle'); setSlid(false); resetVars(board); return; }
    if (reduced) { resetVars(board); onAnimEnd(); return; }
    resetVars(board);
    setPhase('approach'); setSlid(false);
    const timers: number[] = [];
    let springRaf = 0, pulseRaf = 0, collapseRaf = 0, neckRaf = 0;
    const at = (ms: number, fn: () => void) => timers.push(window.setTimeout(fn, ms));
    const horizontal = anim.dir === 'left' || anim.dir === 'right';

    // ① 滑近：left/top 与 transform 同曲线过渡；沿运动轴给一次克制的惯性拉伸
    at(16, () => {
      board?.style.setProperty(horizontal ? '--sx' : '--sy', '1.05');
      setSlid(true);
    });
    at(FUSION_TIMELINE.approach, () => {
      board?.style.setProperty('--sx', '1'); board?.style.setProperty('--sy', '1');
      setPhase('bridge');
      // ② 搭桥：细颈权重按 C1 渐入（0→1），无开关跳变
      const start = performance.now(), dur = FUSION_TIMELINE.bridge - FUSION_TIMELINE.approach;
      const tick = (now: number) => {
        const t = Math.max(0, Math.min(1, (now - start) / dur));
        board?.style.setProperty('--neck', String(t * t * (3 - 2 * t)));
        if (t < 1) neckRaf = requestAnimationFrame(tick);
      };
      neckRaf = requestAnimationFrame(tick);
    });
    at(FUSION_TIMELINE.bridge, () => {
      setPhase('collapse');
      // ③ 塌缩：双核向目标格收拢并淡出，与软化脉冲同拍
      const start = performance.now(), dur = FUSION_TIMELINE.collapse - FUSION_TIMELINE.bridge;
      const tick = (now: number) => {
        const t = Math.max(0, Math.min(1, (now - start) / dur));
        const k = t * t * (3 - 2 * t);
        board?.style.setProperty('--die-s', String(1 - 0.34 * k));
        board?.style.setProperty('--die-o', String(1 - k));
        board?.style.setProperty('--neck', String(1 - 0.72 * k));
        if (t < 1) collapseRaf = requestAnimationFrame(tick);
      };
      collapseRaf = requestAnimationFrame(tick);
      const p0 = performance.now();
      const pulse = (now: number) => {
        const p = unionPulse(now, p0, 150);
        board?.style.setProperty('--tlj-pulse-blur', `${p.blur}px`);
        board?.style.setProperty('--tlj-pulse-sat', `${p.sat}`);
        if (!p.settled) pulseRaf = requestAnimationFrame(pulse);
      };
      pulseRaf = requestAnimationFrame(pulse);
    });
    at(FUSION_TIMELINE.collapse, () => {
      setPhase('settle');
      board?.style.setProperty('--die-o', '0');
      board?.style.setProperty('--neck', '0');
      // ④ 解析解二阶阻尼弹簧写容器变量，收敛即停并强制落定 1
      const frames = springFrames(0.82, 1, BIRTH_SPEC, SETTLE_MS, 12);
      let i = 0;
      const step = () => {
        board?.style.setProperty('--born-s', String(frames[Math.min(i, frames.length - 1)]));
        i++;
        if (i < frames.length) springRaf = requestAnimationFrame(step);
        else board?.style.setProperty('--born-s', '1');
      };
      springRaf = requestAnimationFrame(step);
    });
    at(FUSION_TIMELINE.settle, () => {
      setPhase('idle'); setSlid(false);
      resetVars(board);              // 静止零开销，绝不残留缩放/模糊
      runtime.clear();               // 立即归还活跃重折射名额
      onAnimEnd();
    });
    return () => {
      timers.forEach(clearTimeout);
      [springRaf, pulseRaf, collapseRaf, neckRaf].forEach(cancelAnimationFrame);
      resetVars(board);
    };
  }, [anim, reduced, runtime, onAnimEnd]);

  // idle 帧可能早于父组件清空 anim 一帧：直接用最终棋盘，杜绝 die/born 同格叠加
  // 所有底板共用的贯穿折射 url 写在容器上：DOM 挂载当帧即生效，无逐棋子 effect 时序差
  const canGlass = engine.engine === 'svg' && mode !== 'matte' && !reduced && cell > 0;
  useEffect(() => {
    const b = boardRef.current;
    if (!b || !canGlass) return;
    const opts = { w: cell, h: cell, dpr };
    const plate = alwaysFilter(opts, strength, 0);
    const heroF = alwaysFilter(opts, strength, 0.06);
    b.style.setProperty('--plate-url', plate.url);
    b.style.setProperty('--hero-url', heroF.url);
    return () => {
      dropAlwaysFilter(opts, strength, 0);
      dropAlwaysFilter(opts, strength, 0.06);
      b.style.removeProperty('--plate-url'); b.style.removeProperty('--hero-url');
    };
  }, [canGlass, cell, dpr, strength]);

  const views = useMemo(() => viewsOf(state, phase === 'idle' ? null : anim), [state, anim, phase]);
  const heroUid = useMemo(() => {
    const hid = highestDessert(state.board);
    let uid = -1;
    for (const v of views) if (v.tile.id === hid && !v.die) uid = v.tile.uid;
    return uid;
  }, [state.board, views]);
  const gains = useMemo(() => {
    const m = new Map<number, number>();
    anim?.fusions.forEach((f) => m.set(f.result.uid, f.gained));
    return m;
  }, [anim]);
  const sides = useMemo(() => {
    const m = new Map<number, { axis: 'x' | 'y'; side: number }>();
    anim?.fusions.forEach((f) => {
      const axis: 'x' | 'y' = f.fromA[0] === f.fromB[0] ? 'x' : 'y';
      m.set(f.a, { axis, side: -1 }); m.set(f.b, { axis, side: 1 });
    });
    return m;
  }, [anim]);
  const activeSet = useMemo(() => {
    const s = new Set<number>();
    if (anim) for (const v of views) {
      const moving = v.from && (v.from[0] !== v.to[0] || v.from[1] !== v.to[1]);
      if ((v.die && phase !== 'settle') || moving || (v.born && phase === 'settle')) s.add(v.tile.uid);
    }
    return s;
  }, [anim, views, phase]);
  const sources = useMemo(() => views.map((v) => ({ uid: v.tile.uid, id: v.tile.id })), [views]);

  /** 自由吸附拖拽：按住不松手，各方向限幅位移 + Q 弹拉伸，靠近邻格/按钮时 C1 渐入细颈 */
  const DRAG_SPRING: SpringSpec = { response: 22, dampingRatio: 0.62 };
  const writePose = (pose: DragPose) => {
    const b = boardRef.current; if (!b) return;
    b.style.setProperty('--drag-x', `${pose.dx.toFixed(2)}px`);
    b.style.setProperty('--drag-y', `${pose.dy.toFixed(2)}px`);
    b.style.setProperty('--drag-sx', pose.sx.toFixed(4));
    b.style.setProperty('--drag-sy', pose.sy.toFixed(4));
  };
  const clearDrag = () => {
    cancelAnimationFrame(reboundRaf.current);
    dragRef.current = null;
    document.querySelectorAll('.tlj-tile[data-drag]').forEach((n) => n.removeAttribute('data-drag'));
    snapRef.current?.clear();
    boardRef.current?.setAttribute('data-snap-count', '0');
    const b = boardRef.current;
    if (b) { for (const k of ['--drag-x', '--drag-y']) b.style.setProperty(k, '0px');
      b.style.setProperty('--drag-sx', '1'); b.style.setProperty('--drag-sy', '1'); }
  };
  const rebound = (pose: DragPose) => {
    // 解析解欠阻尼弹簧：Q 弹回原位，收敛即停并强制归零（静止零残留）
    const frames = springFrames(1, 0, DRAG_SPRING, 300, 18);
    let i = 0;
    const step = () => {
      const k = frames[Math.min(i, frames.length - 1)];
      writePose({ dx: pose.dx * k, dy: pose.dy * k,
        sx: 1 + (pose.sx - 1) * k, sy: 1 + (pose.sy - 1) * k, magnitude: pose.magnitude * k });
      i++;
      if (i < frames.length) reboundRaf.current = requestAnimationFrame(step);
      else { const b = boardRef.current;
        if (b) { for (const key of ['--drag-x', '--drag-y']) b.style.setProperty(key, '0px');
          b.style.setProperty('--drag-sx', '1'); b.style.setProperty('--drag-sy', '1'); } }
    };
    reboundRaf.current = requestAnimationFrame(step);
  };

  // 输入：键盘 / 按住吸附拖拽（window 原生指针监听，避免 capture 被浏览器取消）
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const map: Record<string, Dir> = {
        ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down',
        a: 'left', d: 'right', w: 'up', s: 'down', A: 'left', D: 'right', W: 'up', S: 'down',
      };
      const d = map[e.key];
      if (d) { e.preventDefault(); onMove(d); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onMove]);

  const down = (e: ReactPointerEvent) => {
    pointer.current = { x: e.clientX, y: e.clientY, id: e.pointerId };
    const node = (e.target as HTMLElement).closest?.('.tlj-tile') as HTMLElement | null;
    if (!node || phase !== 'idle' || reduced || mode === 'matte') return;
    const col = Number(getComputedStyle(node).getPropertyValue('--col'));
    const row = Number(getComputedStyle(node).getPropertyValue('--row'));
    const uid = Number(node.dataset.uid);
    if (!Number.isFinite(uid) || !Number.isFinite(col) || !Number.isFinite(row)) return;
    dragRef.current = {
      uid, col, row, x: e.clientX, y: e.clientY, id: e.pointerId,
      rect: node.getBoundingClientRect(), color: node.dataset.color || '#FFFFFF',
      pose: { dx: 0, dy: 0, sx: 1, sy: 1, magnitude: 0 },
    };
    node.setAttribute('data-drag', '');
  };
  const move = (e: PointerEvent) => {
    const d = dragRef.current;
    if (!d || d.id !== e.pointerId) { boardRef.current?.setAttribute('data-snap-count', '0'); return; }
    const pose = dragPose(e.clientX - d.x, e.clientY - d.y, cell);
    d.pose = pose;
    writePose(pose);
    const board = boardRef.current;
    if (!board) return;
    const rect = board.getBoundingClientRect();
    const targets = [
      ...cellTargets(size, rect, d.col, d.row, pose, (r, c) => {
        const t = state.board[r]?.[c]; return t ? DESSERT_BY_ID[t.id].color : null;
      }),
      ...buttonTargets(d.rect, pose, cell),
    ].sort((a, b) => b.weight - a.weight).slice(0, 8);
    snapRef.current?.update(targets, d.color);
    board.setAttribute('data-snap-count', String(targets.length));
  };
  const up = (e: PointerEvent, cancelled = false) => {
    const p = pointer.current; pointer.current = null;
    const d = dragRef.current;
    const dx = p && p.id === e.pointerId ? e.clientX - p.x : 0;
    const dy = p && p.id === e.pointerId ? e.clientY - p.y : 0;
    if (d && d.id === e.pointerId) {
      const pose = d.pose;
      snapRef.current?.clear();
      boardRef.current?.setAttribute('data-snap-count', '0');
      document.querySelectorAll('.tlj-tile[data-drag]').forEach((n) => n.removeAttribute('data-drag'));
      dragRef.current = null;
      cancelAnimationFrame(reboundRaf.current);
      const commit = !cancelled && Math.max(Math.abs(dx), Math.abs(dy)) >= 24;
      if (!commit) rebound(pose);
      else {
        const b = boardRef.current;
        if (b) { for (const k of ['--drag-x', '--drag-y']) b.style.setProperty(k, '0px');
          b.style.setProperty('--drag-sx', '1'); b.style.setProperty('--drag-sy', '1'); }
      }
    }
    if (cancelled || !p || p.id !== e.pointerId) return;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
    onMove(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'));
  };
  const handlers = useRef({ move, up });
  handlers.current = { move, up };
  useEffect(() => {
    const mm = (e: PointerEvent) => handlers.current.move(e);
    const mu = (e: PointerEvent) => handlers.current.up(e);
    const mc = (e: PointerEvent) => handlers.current.up(e, true);
    window.addEventListener('pointermove', mm);
    window.addEventListener('pointerup', mu);
    window.addEventListener('pointercancel', mc);
    return () => {
      window.removeEventListener('pointermove', mm);
      window.removeEventListener('pointerup', mu);
      window.removeEventListener('pointercancel', mc);
    };
  }, []);

  return (
    <div className="tlj-board-wrap">
      <div ref={boardRef} className="tlj-board" onPointerDown={down}
        data-phase={phase} aria-label="甜品炼金 4×4 棋盘" role="application"
        style={{ '--pad': `${BOARD_PADDING}px`, '--gap': `${BOARD_GAP}px`, '--cell': `${cell}px` } as CSSProperties}>
        <div className="tlj-grid" aria-hidden="true">
          {Array.from({ length: 16 }, (_, i) => (
            <div className="tlj-cell" key={i} data-cell={i}
              style={{ '--col': i % 4, '--row': Math.floor(i / 4) } as CSSProperties} />
          ))}
        </div>
        <div className="tlj-tiles">
          {views.map((v) => {
            const pos = !slid && v.from ? v.from : v.to;
            const side = v.die ? sides.get(v.tile.uid) : undefined;
            const bridge = side && (phase === 'bridge' || phase === 'collapse');
            let ox = 0, oy = 0;
            if (bridge) {
              if (side.axis === 'x') ox = side.side * SPACING; else oy = side.side * SPACING;
            }
            return (
              <Tile key={v.tile.uid} tile={v.tile} r={pos[0]} c={pos[1]} cell={cell} dpr={dpr}
                die={v.die} born={v.born} phase={phase} offsetX={ox} offsetY={oy}
                mode={mode} engine={engine} strength={strength} active={activeSet.has(v.tile.uid)}
                runtime={runtime} reduced={reduced} hints={hints} gain={gains.get(v.tile.uid)}
                hero={v.tile.uid === heroUid} />
            );
          })}
        </div>
        <FusionLayer fusions={anim?.fusions ?? []} phase={phase} size={size} spacing={SPACING} sources={sources} />
        <SnapLayer ref={snapRef} />
        {state.over && !anim && (
          <div className="tlj-over"><strong>炼金台满了</strong><span>撤回一步，或重开一局</span></div>
        )}
      </div>
    </div>
  );
}
