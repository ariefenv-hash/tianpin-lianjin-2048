/** pressOnly 瞬态玻璃 + 可选常驻色散折射：静止扁平，按压瞬间升起 rim 透镜与解析弹簧回弹。 */
import { useCallback, useEffect, useRef, useState } from 'react';
import type { EngineSnapshot, GlassMode } from '../glass/contracts';
import { FLEX_SPEC, springFrames } from '../glass/spring';
import { alwaysFilter, dropAlwaysFilter, GlassRuntime } from '../glass/runtime';

interface Opts {
  engine: EngineSnapshot; mode: GlassMode; runtime: GlassRuntime;
  size: number; dpr: number; reduced: boolean; chromatic?: boolean;
}

export function usePressGlass({ engine, mode, runtime, size, dpr, reduced, chromatic = false }: Opts) {
  const [url, setUrl] = useState('');
  const [chromaUrl, setChromaUrl] = useState('');
  const [pressed, setPressed] = useState(false);
  const el = useRef<HTMLElement | null>(null);
  const raf = useRef(0);
  const uid = useRef(Math.floor(Math.random() * 1e9));

  useEffect(() => () => { runtime.release(uid.current); cancelAnimationFrame(raf.current); }, [runtime]);

  // 部分按钮常驻贯穿色散：R/G/B 三通道棱镜，filter 覆盖按钮真实尺寸，不占交互名额
  useEffect(() => {
    if (!chromatic || engine.engine !== 'svg' || mode === 'matte' || reduced || !el.current) return;
    const r = el.current.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return;
    const opts = { w: Math.round(r.width), h: Math.round(r.height), dpr };
    setChromaUrl(alwaysFilter(opts, 1, 0.12).url);
    return () => { dropAlwaysFilter(opts, 1, 0.12); setChromaUrl(''); };
  }, [chromatic, engine.engine, mode, reduced, dpr, size]);

  const kick = useCallback((from: number, to: number, spec = FLEX_SPEC.tracking) => {
    cancelAnimationFrame(raf.current);
    if (reduced || !el.current) return;
    const frames = springFrames(from, to, spec, 180, 14);
    let i = 0;
    const step = () => {
      el.current?.style.setProperty('--press-s', String(frames[Math.min(i, frames.length - 1)]));
      i++;
      if (i < frames.length) raf.current = requestAnimationFrame(step);
    };
    raf.current = requestAnimationFrame(step);
  }, [reduced]);

  const press = useCallback(() => {
    if (pressed) return;
    setPressed(true);
    if (!chromaUrl && engine.engine === 'svg' && mode !== 'matte' && !reduced && size > 0) {
      runtime.setStrength(1);
      setUrl(runtime.acquire(uid.current, { w: size, h: size, dpr }));
    }
    kick(1, 1.18);
  }, [pressed, engine.engine, mode, reduced, size, dpr, runtime, kick, chromaUrl]);

  const release = useCallback(() => {
    if (!pressed) return;
    setPressed(false);
    if (!chromaUrl) { runtime.release(uid.current); setUrl(''); }
    kick(1.18, 1, FLEX_SPEC.release);
  }, [pressed, runtime, kick, chromaUrl]);

  return { url, chromaUrl, pressed, el, press, release };
}
