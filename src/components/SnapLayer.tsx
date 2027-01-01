/** 自由吸附细颈层：fixed 覆盖整屏，统一表达「邻格」与「控制栏按钮」两类捕获，
 *  命令式 update() 在 rAF 内写 path/opacity，与拖拽位移同帧、零 React 重渲。 */
import { forwardRef, useImperativeHandle, useRef } from 'react';
import { neckPath } from '../glass/fusion';
import type { SnapTarget } from '../glass/snap';

const SLOTS = 8;
export interface SnapHandle {
  update(targets: SnapTarget[], sourceColor: string): void;
  clear(): void;
}

export const SnapLayer = forwardRef<SnapHandle>(function SnapLayer(_, ref) {
  const groups = useRef<(SVGGElement | null)[]>([]);
  const paths = useRef<(SVGPathElement | null)[]>([]);
  const strokes = useRef<(SVGPathElement | null)[]>([]);
  const glows = useRef<(SVGPathElement | null)[]>([]);
  const gA = useRef<(SVGStopElement | null)[]>([]);
  const gB = useRef<(SVGStopElement | null)[]>([]);
  const marked = useRef<HTMLElement[]>([]);

  const clear = () => {
    marked.current.forEach((el) => el.removeAttribute('data-snap'));
    marked.current = [];
    groups.current.forEach((g) => { if (g) { g.style.opacity = '0'; g.removeAttribute('data-snap-key'); } });
  };

  useImperativeHandle(ref, () => ({
    update(targets: SnapTarget[], sourceColor: string) {
      clear();
      for (let i = 0; i < SLOTS; i++) {
        const t = targets[i], g = groups.current[i];
        if (!g) continue;
        if (!t) { g.style.opacity = '0'; g.removeAttribute('data-snap-key'); continue; }
        const d = neckPath(t.plan);
        if (!d) { g.style.opacity = '0'; continue; }
        paths.current[i]?.setAttribute('d', d);
        strokes.current[i]?.setAttribute('d', d);
        glows.current[i]?.setAttribute('d', d);
        gA.current[i]?.setAttribute('stop-color', sourceColor);
        gB.current[i]?.setAttribute('stop-color', t.color);
        g.style.opacity = String(Math.min(1, t.weight));
        g.setAttribute('data-snap-key', t.key);
        g.setAttribute('data-snap-weight', t.weight.toFixed(3));
        g.setAttribute('data-snap-kind', t.kind);
      }
      // 目标高亮：格子按 data-cell，按钮按 aria-label
      for (const t of targets) {
        let el: HTMLElement | null = null;
        if (t.kind === 'cell') el = document.querySelector(`.tlj-cell[data-cell="${t.key.slice(5)}"]`);
        else el = document.querySelector(`.tlj-ctrl[aria-label="${t.key.slice(4)}"]`);
        if (el) { el.setAttribute('data-snap', t.weight.toFixed(3)); marked.current.push(el); }
      }
    },
    clear,
  }));

  return (
    <svg className="tlj-snap-layer" aria-hidden="true" width="100%" height="100%">
      <defs>
        {Array.from({ length: SLOTS }, (_, i) => (
          <linearGradient key={i} id={`tlj-snap-grad-${i}`} x1="0" y1="0" x2="1" y2="0">
            <stop ref={(n) => { gA.current[i] = n; }} offset="0%" stopColor="#FFFFFF" />
            <stop offset="50%" stopColor="rgba(255,255,255,0.86)" />
            <stop ref={(n) => { gB.current[i] = n; }} offset="100%" stopColor="#FFFFFF" />
          </linearGradient>
        ))}
      </defs>
      {Array.from({ length: SLOTS }, (_, i) => (
        <g key={i} ref={(n) => { groups.current[i] = n; }} className="tlj-snap-neck" style={{ opacity: 0 }}>
          <path ref={(n) => { glows.current[i] = n; }} fill="none" stroke="#FFFFFF" strokeWidth={7} strokeOpacity={0.30} />
          <path ref={(n) => { paths.current[i] = n; }} fill={`url(#tlj-snap-grad-${i})`} fillOpacity={0.92} />
          <path ref={(n) => { strokes.current[i] = n; }} fill="none" stroke="#FFFFFF" strokeWidth={1.4} strokeOpacity={0.88} />
        </g>
      ))}
    </svg>
  );
});
