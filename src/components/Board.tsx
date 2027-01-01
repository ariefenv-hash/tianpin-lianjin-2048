import { useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react';
import type { Dir, GameState, MoveAnim, Pos, Tile as TileModel } from '../game/logic';
import { FUSION_TIMELINE, type EngineSnapshot, type GlassMode } from '../glass/contracts';
import { unionPulse, type FusionPhase } from '../glass/fusion';
import { FLEX_SPEC, springFrames } from '../glass/spring';
import { GlassRuntime } from '../glass/runtime';
import { Tile } from './Tile';
import { FusionLayer } from './FusionLayer';
import { gridMetrics, BOARD_GAP, BOARD_PADDING } from '../glass/metrics';
import { highestDessert } from '../game/logic';

interface View { tile: TileModel; from: Pos | null; to: Pos; die: boolean; born: boolean }
interface Props {
  state: GameState; anim: MoveAnim | null;
  mode: GlassMode; engine: EngineSnapshot; strength: number;
  reduced: boolean; hints: boolean; runtime: GlassRuntime;
  onMove: (d: Dir) => void; onAnimEnd: () => void;
}
const SPACING = BOARD_GAP;

function viewsOf(state: GameState, anim: MoveAnim | null): View[] {
  if (anim) return anim.tiles.map((t) => ({ tile: t.tile, from: t.from, to: t.to, die: t.die, born: t.born }));
  const out: View[] = [];
  for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) {
    const t = state.board[r][c];
    if (t) out.push({ tile: t, from: null, to: [r, c] as Pos, die: false, born: false });
  }
  return out;
}

export function Board({ state, anim, mode, engine, strength, reduced, hints, runtime, onMove, onAnimEnd }: Props) {
  const boardRef = useRef<HTMLDivElement>(null);
  const pointer = useRef<{ x: number; y: number; id: number } | null>(null);
  const [size, setSize] = useState(0);
  const [phase, setPhase] = useState<FusionPhase>('idle');
  const [slid, setSlid] = useState(false);
  const dpr = typeof window === 'undefined' ? 1 : Math.min(2.5, window.devicePixelRatio || 1);
  const metrics = gridMetrics(size);
  const cell = metrics.cell > 0 ? metrics.cell : 72;

  useEffect(() => {
    const el = boardRef.current; if (!el) return;
    const ro = new ResizeObserver(([e]) => setSize(e.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // 4 拍演出时间线（总 300ms）：滑近 → 搭桥 → 塌缩+软化脉冲 → 回弹定型
  useEffect(() => {
    if (!anim) { setPhase('idle'); setSlid(false); return; }
    if (reduced) { onAnimEnd(); return; }
    setPhase('approach'); setSlid(false);
    const timers: number[] = [];
    let raf = 0, pulseRaf = 0;
    const at = (ms: number, fn: () => void) => timers.push(window.setTimeout(fn, ms));
    at(16, () => setSlid(true)); // 触发 CSS transform 过渡（Approach）
    at(FUSION_TIMELINE.approach, () => setPhase('bridge'));
    at(FUSION_TIMELINE.bridge, () => {
      setPhase('collapse');
      // ③ UnionPulse：只写两个 CSS 变量，零 React 重渲
      const start = performance.now();
      const tick = (now: number) => {
        const p = unionPulse(now, start, 120);
        boardRef.current?.style.setProperty('--tlj-pulse-blur', `${p.blur}px`);
        boardRef.current?.style.setProperty('--tlj-pulse-sat', `${p.sat}`);
        if (!p.settled) pulseRaf = requestAnimationFrame(tick);
      };
      pulseRaf = requestAnimationFrame(tick);
    });
    at(FUSION_TIMELINE.collapse, () => {
      setPhase('settle');
      // ④ 解析解二阶阻尼弹簧：rAF 只写 --s，收敛即停
      const frames = springFrames(0.82, 1, FLEX_SPEC.release, 110, 14);
      let i = 0;
      const step = () => {
        const v = frames[Math.min(i, frames.length - 1)];
        boardRef.current?.querySelectorAll<HTMLElement>('.tlj-tile[data-born]').forEach((el) => el.style.setProperty('--s', String(v)));
        i++;
        if (i < frames.length) raf = requestAnimationFrame(step);
      };
      raf = requestAnimationFrame(step);
    });
    at(FUSION_TIMELINE.settle, () => {
      setPhase('idle'); setSlid(false);
      runtime.clear(); // 静止后立即归还活跃重折射名额
      onAnimEnd();
    });
    return () => {
      timers.forEach(clearTimeout); cancelAnimationFrame(raf); cancelAnimationFrame(pulseRaf);
      // 静止零开销：脉冲变量必须归零，不残留模糊 / 饱和补偿
      boardRef.current?.style.setProperty('--tlj-pulse-blur', '0px');
      boardRef.current?.style.setProperty('--tlj-pulse-sat', '0');
    };
  }, [anim, reduced, runtime, onAnimEnd]);

  const views = useMemo(() => viewsOf(state, anim), [state, anim]);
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
      if (v.die || moving || (v.born && phase === 'settle')) s.add(v.tile.uid);
    }
    return s;
  }, [anim, views, phase]);

  // 输入：触摸 / 鼠标拖拽 / 键盘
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
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
  };
  const up = (e: ReactPointerEvent) => {
    const p = pointer.current; pointer.current = null;
    if (!p || p.id !== e.pointerId) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
    onMove(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'));
  };

  return (
    <div className="tlj-board-wrap">
      <div ref={boardRef} className="tlj-board" onPointerDown={down} onPointerUp={up} onPointerCancel={() => { pointer.current = null; }}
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
            let ox = 0, oy = 0, scale = 1;
            if (bridge) {
              if (side.axis === 'x') ox = side.side * SPACING; else oy = side.side * SPACING;
            }
            if (v.die && (phase === 'collapse' || phase === 'settle')) scale = 0.62;
            if (v.born && (phase === 'approach' || phase === 'bridge' || phase === 'collapse')) scale = 0.01;
            return (
              <Tile key={v.tile.uid} tile={v.tile} r={pos[0]} c={pos[1]} cell={cell} dpr={dpr}
                die={v.die} born={v.born} phase={phase} offsetX={ox} offsetY={oy} scale={scale}
                mode={mode} engine={engine} strength={strength} active={activeSet.has(v.tile.uid)}
                runtime={runtime} reduced={reduced} hints={hints} gain={gains.get(v.tile.uid)}
                hero={v.tile.uid === heroUid} />
            );
          })}
        </div>
        <FusionLayer fusions={anim?.fusions ?? []} phase={phase} size={size} spacing={SPACING} />
        {state.over && !anim && (
          <div className="tlj-over"><strong>炼金台满了</strong><span>撤回一步，或重开一局</span></div>
        )}
      </div>
    </div>
  );
}

