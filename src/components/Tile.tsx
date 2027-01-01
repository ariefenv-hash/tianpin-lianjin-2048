import { useEffect, useState, type CSSProperties } from 'react';
import { DESSERT_BY_ID } from '../game/recipes';
import type { Tile as TileModel } from '../game/logic';
import type { GlassMode, EngineSnapshot } from '../glass/contracts';
import type { GlassRuntime } from '../glass/runtime';
import type { FusionPhase } from '../glass/fusion';
import { compositeHex, onColor, sugarTint, TILE_BASE } from '../glass/hct';
import { DessertIcon } from '../icons/DessertIcon';

interface Props {
  tile: TileModel; r: number; c: number; cell: number; dpr: number;
  die: boolean; born: boolean; phase: FusionPhase;
  offsetX: number; offsetY: number;
  mode: GlassMode; engine: EngineSnapshot; strength: number;
  active: boolean; runtime: GlassRuntime; reduced: boolean;
  hints: boolean; gain?: number; hero?: boolean; drag?: boolean;
}

export function Tile({ tile, r, c, cell, dpr, die, born, phase, offsetX, offsetY,
  mode, engine, strength, active, runtime, reduced, hints, gain, hero = false, drag = false }: Props) {
  const def = DESSERT_BY_ID[tile.id];
  const [filterUrl, setFilterUrl] = useState('');

  // 演出期活跃棋子：占 activeLensCap 名额，静止立即归还
  useEffect(() => {
    const want = active && engine.engine === 'svg' && mode !== 'matte' && !reduced && cell > 0;
    if (!want) { runtime.release(tile.uid); setFilterUrl(''); return; }
    runtime.setStrength(strength);
    const url = runtime.acquire(tile.uid, { w: cell, h: cell, dpr });
    setFilterUrl(url);
    return () => { runtime.release(tile.uid); setFilterUrl(''); };
  }, [active, engine.engine, mode, strength, cell, dpr, reduced, tile.uid, runtime]);

  const canGlass = engine.engine === 'svg' && mode !== 'matte' && !reduced && cell > 0;
  const glassLayer = canGlass && !die;
  const alpha = mode === 'dessert' ? 0.40 : mode === 'liquid' ? 0.16 : 0.82;
  const effectiveBg = compositeHex(def.color, alpha, TILE_BASE);
  const ink = onColor(effectiveBg);
  // 演出缩放一律由容器变量驱动，绝不写棋子 inline 尺寸（避免卸载后残留到静止态）
  const style: CSSProperties = {
    '--col': c, '--row': r,
    '--dx': `${offsetX}px`, '--dy': `${offsetY}px`,
    '--tint': sugarTint(def.color, alpha, mode),
    '--ink': ink,
  } as CSSProperties;

  return (
    <div className="tlj-tile" style={style}
      data-uid={tile.uid} data-color={def.color} data-die={die || undefined} data-born={born || undefined}
      data-phase={phase} data-drag={drag || undefined} data-hero={hero || undefined}
      data-purity={tile.purity > 1 ? tile.purity : undefined}>
      <div className="tlj-tile-face">
        {/* 贯穿整块底板的折射层：backdrop 只采样棋盘/背景细线，位移图弯折它们；
            随棋子 transform 一起拉伸，中心幅值恒 0，文字与图标始终锐利 */}
        {glassLayer && (
          <div className="tlj-tile-glass" data-refract={filterUrl ? 'active' : hero ? 'hero' : 'plate'}
            style={filterUrl ? {
              backdropFilter: `blur(var(--tlj-pulse-blur, 0px)) saturate(calc(1 + var(--tlj-pulse-sat, 0))) ${filterUrl}`,
            } : undefined} />
        )}
        <div className="tlj-tile-tint" aria-hidden="true" />
        <div className="tlj-tile-content">
          <DessertIcon id={tile.id} color={ink} size={Math.max(22, Math.min(36, cell * 0.42))} />
          <span className="tlj-tile-name">{def.name}</span>
        </div>
        {tile.purity > 1 && <span className="tlj-purity" aria-label={`提纯 ${tile.purity} 级`}>×{tile.purity}</span>}
        {hints && gain !== undefined && gain > 0 && <span className="tlj-gain">+{gain}</span>}
        {born && phase === 'settle' && <span className="tlj-birth-ring" aria-hidden="true" />}
      </div>
    </div>
  );
}
