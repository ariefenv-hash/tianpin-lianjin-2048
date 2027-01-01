/** 设置浮层：全量消费 glass-lab 真源组件（AospExpressiveSlider / AospExpressiveSwitch /
 *  FluidSegmentedLensPill / GlassSurface），不再使用任何自造表单控件。 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { X as CloseIcon, Layers, Droplets, Candy, Grid2X2, Waves, CircleDot } from 'lucide-react';
import { GLASS_MODE_LABEL, type EngineSnapshot, type GlassMode } from '../glass/contracts';
import type { Texture } from './BackgroundCanvas';
import { AospExpressiveSlider } from '../lab/components/AospExpressiveSlider';
import { AospExpressiveSwitch } from '../lab/components/AospExpressiveSwitch';
import { FluidSegmentedLensPill } from '../lab/components/FluidSegmentedLensPill';
import { GlassSurface } from '../lab/glass/GlassSurface';
import { LAB_DESSERT, LAB_SLIDER, LAB_SWITCH, LAB_THEME } from '../lab/adapter';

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

const SEGMENTS = [
  { id: 'matte', label: '哑光', caption: '清爽扁平', icon: <Layers className="h-3.5 w-3.5" /> },
  { id: 'liquid', label: '清玻璃', caption: '边缘折射', icon: <Droplets className="h-3.5 w-3.5" /> },
  { id: 'dessert', label: '甜品', caption: '糖色玻璃', icon: <Candy className="h-3.5 w-3.5" /> },
];

export function SettingsSheet({ open, settings, onChange, onClose, engine, reduced }: Props) {
  const set = <K extends keyof Settings>(k: K, v: Settings[K]) => onChange({ ...settings, [k]: v });
  const material = settings.mode;
  const dessert = useMemo(() => ({ ...LAB_DESSERT, thickness: settings.refraction }), [settings.refraction]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="tlj-scrim" onPointerDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <GlassSurface tier="panel" material={material} theme={LAB_THEME}
        dessert={dessert} profile="rim" refraction="always" radius={22}
        className="tlj-panel tlj-panel-glass" contentClassName="tlj-panel-inner"
        role="dialog" aria-modal="true" aria-label="设置">
        <div className="tlj-panel-head">
          <div><strong>设置</strong><small>材质 · 光学 · 背景</small></div>
          <button className="tlj-icon-btn" onClick={onClose} aria-label="关闭设置"><CloseIcon size={18} /></button>
        </div>
        <div className="tlj-panel-body" data-md3e-skip-taffy="1">
          <div className="tlj-field-head"><span>材质状态</span><small>一键 A/B 对照</small></div>
          <FluidSegmentedLensPill theme={LAB_THEME} material={material} dessert={dessert}
            segments={SEGMENTS} value={settings.mode} onChange={(id) => set('mode', id as GlassMode)} />
          <AospExpressiveSlider label="折射强度" value={settings.refraction} min={0.4} max={1.4} step={0.05}
            unit="" formatValue={(v) => v.toFixed(2)}
            onChange={(v) => set('refraction', v)} {...LAB_SLIDER} />
          <AospExpressiveSlider label="背景纹理密度" value={settings.density} min={0.4} max={1.6} step={0.05}
            unit="" formatValue={(v) => v.toFixed(2)}
            onChange={(v) => set('density', v)} {...LAB_SLIDER} />
          <div className="tlj-field-head"><span>背景细线纹理</span></div>
          <div className="tlj-chips" role="radiogroup" aria-label="背景细线纹理">
            {([['arcs', '同心弧线', CircleDot], ['grid', '极简点阵', Grid2X2], ['contour', '等高波纹', Waves]] as const).map(([id, name, Ico]) => (
              <button key={id} role="radio" aria-checked={settings.texture === id}
                data-on={settings.texture === id || undefined} onClick={() => set('texture', id)}>
                <Ico size={13} /> {name}
              </button>
            ))}
          </div>
          <LabSwitch label="显示背景细线" checked={settings.fineLines} onChange={(v) => set('fineLines', v)} />
          <LabSwitch label="合成提示" checked={settings.hints} onChange={(v) => set('hints', v)} />
          <LabSwitch label="轻柔音效" checked={settings.sound} onChange={(v) => set('sound', v)} />
          <p className="tlj-panel-note">
            {engine.engine === 'svg' ? '当前：SVG 单通道 rim 折射' : '当前：CSS 毛玻璃降级'}
            {reduced ? ' · 已按减少动态效果降级' : ''} · {GLASS_MODE_LABEL[settings.mode]}
          </p>
        </div>
      </GlassSurface>
    </div>
  );
}

/** 真源 Expressive Switch：带 ✓/✕ 图标、52×32 轨道、24/28dp 小球 */
function LabSwitch({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="tlj-switch-row">
      <span>{label}</span>
      <AospExpressiveSwitch checked={checked} onChange={onChange} ariaLabel={label}
        showIcons {...LAB_SWITCH} />
    </div>
  );
}
