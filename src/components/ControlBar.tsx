import { BookOpen, RotateCcw, Settings2, Undo2 } from '../icons/UiIcons';
import type { EngineSnapshot, GlassMode } from '../glass/contracts';
import type { GlassRuntime } from '../glass/runtime';
import { usePressGlass } from './usePressGlass';

interface Props {
  canUndo: boolean;
  engine: EngineSnapshot; mode: GlassMode; runtime: GlassRuntime; reduced: boolean;
  onUndo: () => void; onRestart: () => void; onCodex: () => void; onSettings: () => void;
}

const GlassButton = ({ label, Icon, disabled, onClick, engine, mode, runtime, reduced, chromatic }: {
  label: string; Icon: typeof Undo2; disabled?: boolean; onClick: () => void;
  engine: EngineSnapshot; mode: GlassMode; runtime: GlassRuntime; reduced: boolean; chromatic?: boolean;
}) => {
  const g = usePressGlass({ engine, mode, runtime, size: 48, dpr: Math.min(2.5, window.devicePixelRatio || 1), reduced, chromatic });
  return (
    <button ref={(n) => { g.el.current = n; }} className="tlj-ctrl" disabled={disabled}
      onClick={onClick} onPointerDown={g.press} onPointerUp={g.release}
      onPointerCancel={g.release} onPointerLeave={g.release}
      data-pressed={g.pressed || undefined} data-chromatic={chromatic || undefined} aria-label={label}>
      {g.chromaUrl && <span className="tlj-ctrl-glass" data-chromatic="1" style={{ backdropFilter: g.chromaUrl }} />}
      {g.url && <span className="tlj-ctrl-glass" style={{ backdropFilter: `blur(3px) ${g.url}` }} />}
      <Icon size={19} strokeWidth={1.9} />
      <span>{label}</span>
    </button>
  );
};

export function ControlBar(p: Props) {
  const share = { engine: p.engine, mode: p.mode, runtime: p.runtime, reduced: p.reduced };
  return (
    <nav className="tlj-controls" aria-label="游戏控制">
      <GlassButton label="撤回" Icon={Undo2} disabled={!p.canUndo} onClick={p.onUndo} {...share} />
      <GlassButton label="重开" Icon={RotateCcw} onClick={p.onRestart} {...share} />
      <GlassButton label="图鉴" Icon={BookOpen} onClick={p.onCodex} chromatic {...share} />
      <GlassButton label="设置" Icon={Settings2} onClick={p.onSettings} chromatic {...share} />
    </nav>
  );
}
