/** pressOnly 瞬态玻璃：静止扁平，按压瞬间才升起 rim 透镜与解析弹簧回弹。 */
import { useCallback, useEffect, useRef, useState } from 'react';
import type { EngineSnapshot, GlassMode } from '../glass/contracts';
import { FLEX_SPEC, springFrames } from '../glass/spring';
import { GlassRuntime } from '../glass/runtime';

interface Opts { engine: EngineSnapshot; mode: GlassMode; runtime: GlassRuntime; size: number; dpr: number; reduced: boolean }

export function usePressGlass({ engine, mode, runtime, size, dpr, reduced }: Opts) {
  const [url, setUrl] = useState('');
  const [pressed, setPressed] = useState(false);
  const el = useRef<HTMLElement | null>(null);
  const raf = useRef(0);
  const uid = useRef(Math.floor(Math.random() * 1e9));

  useEffect(() => () => { runtime.release(uid.current); cancelAnimationFrame(raf.current); }, [runtime]);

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
    if (engine.engine === 'svg' && mode !== 'matte' && !reduced && size > 0) {
      runtime.setStrength(1);
      setUrl(runtime.acquire(uid.current, { w: size, h: size, dpr }));
    }
    kick(1, 1.18);
  }, [pressed, engine.engine, mode, reduced, size, dpr, runtime, kick]);

  const release = useCallback(() => {
    if (!pressed) return;
    setPressed(false);
    runtime.release(uid.current);
    setUrl('');
    kick(1.18, 1, FLEX_SPEC.release);
  }, [pressed, runtime, kick]);

  return { url, pressed, el, press, release };
}
