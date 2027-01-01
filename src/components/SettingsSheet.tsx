import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { XIcon } from '../icons/UiIcons';
import { GLASS_MODES, GLASS_MODE_LABEL, type EngineSnapshot, type GlassMode } from '../glass/contracts';
import { alwaysFilter, dropAlwaysFilter } from '../glass/runtime';
import type { Texture } from './BackgroundCanvas';

export interface Settings {
  mode: GlassMode; refraction: number; density: number; texture: Texture;
  fineLines: boolean; hints: boolean; sound: boolean;
}
export const DEFAULT_SETTINGS: Settings = {
  mode: 'dessert', refraction: 1, density: 1, texture: 'arcs',
  fineLines: true, hints: true, sound: false,
};

interface Props {
  open: boolean; settings: Settings; onChange: (s: Settings) => void; onClose: () => void;
  engine: EngineSnapshot; reduced: boolean;
}

function GlassSlider({ label, value, min, max, step, onChange }: {
  label: string; value: number; min: number; max: number; step: number; onChange: (v: number) => void;
}) {
  const track = useRef<HTMLDivElement>(null);
  const pct = (value - min) / (max - min);
  const set = (e: ReactPointerEvent) => {
    const el = track.current; if (!el) return;
    const r = el.getBoundingClientRect();
    const raw = min + Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * (max - min);
    onChange(Math.round(raw / step) * step);
  };
  const down = (e: ReactPointerEvent) => { e.currentTarget.setPointerCapture(e.pointerId); set(e); };
  return (
    <div className="tlj-field">
      <div className="tlj-field-head"><span>{label}</span><b>{value.toFixed(2)}</b></div>
      <div ref={track} className="tlj-slider" role="slider" tabIndex={0}
        aria-label={label} aria-valuemin={min} aria-valuemax={max} aria-valuenow={value}
        onPointerDown={down} onPointerMove={(e) => { if (e.buttons) set(e); }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowRight' || e.key === 'ArrowUp') { e.stopPropagation(); onChange(Math.min(max, value + step)); }
          if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') { e.stopPropagation(); onChange(Math.max(min, value - step)); }
        }}>
        <span className="tlj-slider-track" />
        <span className="tlj-slider-active" style={{ width: `${pct * 100}%` }} />
        <span className="tlj-slider-thumb" style={{ left: `${pct * 100}%` }} />
      </div>
    </div>
  );
}

function Switch({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button className="tlj-switch-row" role="switch" aria-checked={checked} onClick={() => onChange(!checked)}>
      <span>{label}</span>
      <span className="tlj-switch" data-on={checked || undefined}><i /></span>
    </button>
  );
}

export function SettingsSheet({ open, settings, onChange, onClose, engine, reduced }: Props) {
  const panel = useRef<HTMLDivElement>(null);
  const [url, setUrl] = useState('');
  const [size, setSize] = useState({ w: 0, h: 0 });
  const set = <K extends keyof Settings>(k: K, v: Settings[K]) => onChange({ ...settings, [k]: v });

  useEffect(() => {
    const el = panel.current; if (!el) return;
    const ro = new ResizeObserver(([e]) => setSize({ w: e.contentRect.width, h: e.contentRect.height }));
    ro.observe(el);
    return () => ro.disconnect();
  }, [open]);

  // 唯一常驻 always 折射面板：面板自身挂滤镜，不占交互名额、祖先不挂 backdrop root
  useEffect(() => {
    if (!open || !size.w || engine.engine !== 'svg' || settings.mode === 'matte' || reduced) {
      setUrl(''); return;
    }
    const opts = { w: size.w, h: size.h, dpr: Math.min(2.5, window.devicePixelRatio || 1) };
    const f = alwaysFilter(opts, settings.refraction);
    setUrl(f.url);
    return () => { dropAlwaysFilter(opts, settings.refraction); setUrl(''); };
  }, [open, size, engine.engine, settings.mode, settings.refraction, reduced]);

  if (!open) return null;
  return (
    <div className="tlj-scrim" onPointerDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div ref={panel} className="tlj-panel" role="dialog" aria-modal="true" aria-label="设置"
        style={{ backdropFilter: url ? `blur(9px) saturate(1.18) ${url}` : undefined }}>
        <div className="tlj-panel-head">
          <div><strong>设置</strong><small>材质 · 光学 · 背景</small></div>
          <button className="tlj-icon-btn" onClick={onClose} aria-label="关闭设置"><XIcon size={18} /></button>
        </div>
        <div className="tlj-panel-body">
          <div className="tlj-field-head"><span>材质状态</span><small>一键 A/B 对照</small></div>
          <div className="tlj-segment" role="radiogroup" aria-label="材质状态">
            {GLASS_MODES.map((m) => (
              <button key={m} role="radio" aria-checked={settings.mode === m}
                data-on={settings.mode === m || undefined} onClick={() => set('mode', m)}>
                {GLASS_MODE_LABEL[m]}
              </button>
            ))}
          </div>
          <GlassSlider label="折射强度" value={settings.refraction} min={0.4} max={1.4} step={0.05} onChange={(v) => set('refraction', v)} />
          <GlassSlider label="背景纹理密度" value={settings.density} min={0.4} max={1.6} step={0.05} onChange={(v) => set('density', v)} />
          <div className="tlj-field-head"><span>背景细线纹理</span></div>
          <div className="tlj-chips" role="radiogroup" aria-label="背景细线纹理">
            {([['arcs', '同心弧线'], ['grid', '极简点阵'], ['contour', '等高波纹']] as const).map(([id, name]) => (
              <button key={id} role="radio" aria-checked={settings.texture === id}
                data-on={settings.texture === id || undefined} onClick={() => set('texture', id)}>{name}</button>
            ))}
          </div>
          <Switch label="显示背景细线" checked={settings.fineLines} onChange={(v) => set('fineLines', v)} />
          <Switch label="合成提示" checked={settings.hints} onChange={(v) => set('hints', v)} />
          <Switch label="轻柔音效" checked={settings.sound} onChange={(v) => set('sound', v)} />
          <p className="tlj-panel-note">
            {engine.engine === 'svg' ? '当前：SVG 单通道 rim 折射' : '当前：CSS 毛玻璃降级（本浏览器不支持 backdrop-filter 内 SVG）'}
            {reduced ? ' · 已按减少动态效果降级' : ''}
          </p>
        </div>
      </div>
    </div>
  );
}
