/** 独立全屏 canvas：柔和色场 + 清晰几何细线，专为 rim 边缘折射提供可见参照。 */
import { useEffect, useRef } from 'react';
import { ambientColor, hexToRgb, lerpHct } from '../glass/hct';

export type Texture = 'arcs' | 'grid' | 'contour';
interface Props {
  color: string;            // 当前最高阶甜品糖色
  texture: Texture;
  density: number;          // 0.4 ~ 1.6
  fineLines: boolean;
  reduced: boolean;
}

interface Blob { x: number; y: number; r: number; a: number; dx: number; dy: number }

export function BackgroundCanvas({ color, texture, density, fineLines, reduced }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  const redraw = useRef<((now: number) => void) | null>(null);
  const target = useRef(color);
  const cfg = useRef({ texture, density, fineLines, reduced });
  target.current = color;
  cfg.current = { texture, density, fineLines, reduced };

  useEffect(() => {
    const cv = ref.current; if (!cv) return;
    const ctx = cv.getContext('2d', { alpha: false }); if (!ctx) return;
    let W = 0, H = 0, dpr = 1, raf = 0, last = 0;
    let shown = ambientColor(target.current);
    const blobs: Blob[] = [
      { x: 0.22, y: 0.24, r: 0.62, a: 0.55, dx: 0.000017, dy: 0.000011 },
      { x: 0.78, y: 0.36, r: 0.54, a: 0.42, dx: -0.000013, dy: 0.000016 },
      { x: 0.42, y: 0.82, r: 0.66, a: 0.46, dx: 0.000011, dy: -0.000014 },
      { x: 0.84, y: 0.86, r: 0.42, a: 0.30, dx: -0.000019, dy: -0.000009 },
    ];
    const resize = () => {
      dpr = Math.min(2.5, window.devicePixelRatio || 1);
      W = window.innerWidth; H = window.innerHeight;
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      cv.style.width = `${W}px`; cv.style.height = `${H}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const draw = (now: number) => {
      const { texture: tex, density: den, fineLines: fine, reduced: red } = cfg.current;
      const dt = Math.min(60, now - last || 16); last = now;
      shown = lerpHct(shown, ambientColor(target.current), red ? 1 : Math.min(1, dt / 900));
      const base = hexToRgb(shown);
      ctx.fillStyle = `rgb(${base.r},${base.g},${base.b})`;
      ctx.fillRect(0, 0, W, H);
      // 2~4 团缓慢漂移的低对比度柔和光晕（canvas 径向渐变只属于背景，不是玻璃材质层）
      const step = red ? 0 : dt;
      for (let i = 0; i < 3; i++) {
        const b = blobs[i];
        b.x += b.dx * step; b.y += b.dy * step;
        if (b.x < 0.1 || b.x > 0.9) b.dx *= -1;
        if (b.y < 0.1 || b.y > 0.9) b.dy *= -1;
        const g = ctx.createRadialGradient(b.x * W, b.y * H, 0, b.x * W, b.y * H, b.r * Math.max(W, H) * 0.6);
        const halo = ['#DCD9FF', '#BFE9FF', '#FFD9EC'][i];
        const tint = hexToRgb(halo);
        g.addColorStop(0, `rgba(${tint.r},${tint.g},${tint.b},${b.a * 0.52})`);
        g.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      }
      // 表层清晰几何细线：极细、克制、低透明度
      if (fine) {
        ctx.save();
        ctx.lineWidth = 1.15;
        ctx.strokeStyle = 'rgba(255,255,255,0.72)';
        const cx = W / 2, cy = H / 2;
        const t = red ? 0 : now * 0.00004;
        if (tex === 'arcs') {
          const count = Math.round(11 * den);
          for (let i = 1; i <= count; i++) {
            ctx.beginPath();
            const r = (i / count) * Math.max(W, H) * 0.72;
            ctx.arc(cx, cy, r, t + i * 0.05, t + i * 0.05 + Math.PI * 1.55);
            ctx.stroke();
          }
        } else if (tex === 'grid') {
          const gap = Math.max(24, 52 / den);
          ctx.beginPath();
          for (let x = gap / 2; x < W; x += gap) { ctx.moveTo(x, 0); ctx.lineTo(x, H); }
          for (let y = gap / 2; y < H; y += gap) { ctx.moveTo(0, y); ctx.lineTo(W, y); }
          ctx.stroke();
          for (let y = gap / 2; y < H; y += gap) for (let x = gap / 2; x < W; x += gap) {
            ctx.beginPath(); ctx.arc(x, y, 2.2, 0, Math.PI * 2); ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.fill();
          }
        } else {
          const count = Math.round(14 * den);
          for (let i = 0; i < count; i++) {
            ctx.beginPath();
            for (let x = 0; x <= W; x += 8) {
              const y = cy + (i - count / 2) * 26 / Math.max(0.6, den)
                + Math.sin(x * 0.008 + t * 12 + i * 0.35) * (9 + i * 0.25);
              if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
            }
            ctx.stroke();
          }
        }
        ctx.restore();
      }
      // 低功耗：约 30fps；reduced-motion 只画一帧
      if (!red) raf = requestAnimationFrame(draw);
    };
    redraw.current = (now: number) => { last = now; draw(now); };
    raf = requestAnimationFrame(draw);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', resize); redraw.current = null; };
  }, []);

  // 配置/颜色变化时重画一帧（reduced-motion 静态场景）
  useEffect(() => {
    if (reduced) redraw.current?.(performance.now());
  }, [texture, density, fineLines, reduced, color]);

  return <canvas ref={ref} className="tlj-bg" aria-hidden="true" />;
}
