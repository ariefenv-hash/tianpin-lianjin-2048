import { useEffect, useState, type CSSProperties } from 'react';
import { DESSERT_BY_ID } from '../game/recipes';
import type { Tile as TileModel } from '../game/logic';
import type { GlassMode, EngineSnapshot } from '../glass/contracts';
import type { GlassRuntime } from '../glass/runtime';
import type { FusionPhase } from '../glass/fusion';
import { compositeHex, onColor, sugarTint } from '../glass/hct';
import { alwaysFilter, dropAlwaysFilter } from '../glass/runtime';
import { DessertIcon } from '../icons/DessertIcon';

interface Props {
  tile: TileModel; r: number; c: number; cell: number; dpr: number;
  die: boolean; born: boolean; phase: FusionPhase;
  offsetX: number; offsetY: number; scale: number;
  mode: GlassMode; engine: EngineSnapshot; strength: number;
  active: boolean; runtime: GlassRuntime; reduced: boolean;
  hints: boolean; gain?: number; hero?: boolean;
}

export function Tile({ tile, r, c, cell, dpr, die, born, phase, offsetX, offsetY, scale,
  mode, engine, strength, active, runtime, reduced, hints, gain, hero = false }: Props) {
  const def = DESSERT_BY_ID[tile.id];
  const [filterUrl, setFilterUrl] = useState('');
  const [heroUrl, setHeroUrl] = useState('');

  // 仅移动/合体/按压中的棋子占用活跃重折射名额；静止立即归还
  useEffect(() => {
    const want = active && engine.engine === 'svg' && mode !== 'matte' && !reduced && cell > 0;
    if (!want) { runtime.release(tile.uid); setFilterUrl(''); return; }
    runtime.setStrength(strength);
    const url = runtime.acquire(tile.uid, { w: cell, h: cell, dpr });
    setFilterUrl(url);
    return () => { runtime.release(tile.uid); setFilterUrl(''); };
  }, [active, engine.engine, mode, strength, cell, dpr, reduced, tile.uid, runtime]);

  // 最高阶棋子的静止透视折射：独立 always 名额，不抢 activeLensCap
  useEffect(() => {
    const want = hero && !die && engine.engine === 'svg' && mode !== 'matte' && !reduced && cell > 0;
    if (!want) { setHeroUrl(''); return; }
    const opts = { w: cell, h: cell, dpr };
    const f = alwaysFilter(opts, strength);
    setHeroUrl(f.url);
    return () => { dropAlwaysFilter(opts, strength); setHeroUrl(''); };
  }, [hero, die, engine.engine, mode, reduced, cell, dpr, strength]);

  const url = filterUrl || heroUrl;
  const glassLayer = url && !die;
  const alpha = mode === 'dessert' ? 0.34 : mode === 'liquid' ? 0.12 : 0.82;
  const effectiveBg = compositeHex(def.color, alpha, '#EAF4FF');
  const ink = onColor(effectiveBg);
  const style: CSSProperties = {
    '--col': c, '--row': r,
    '--dx': `${offsetX}px`, '--dy': `${offsetY}px`, '--s': scale,
    '--tint': sugarTint(def.color, alpha, mode),
    '--ink': ink,
  } as CSSProperties;

  return (
    <div className="tlj-tile" style={style}
      data-die={die || undefined} data-born={born || undefined} data-phase={phase}
      data-purity={tile.purity > 1 ? tile.purity : undefined}>
      <div className="tlj-tile-face">
        {/* 玻璃层压内容之上：rim 中心幅值恒 0，文字与图标始终锐利 */}
        {glassLayer && (
          <div className="tlj-tile-glass" style={{
            backdropFilter: `blur(var(--tlj-pulse-blur, 0px)) saturate(calc(1 + var(--tlj-pulse-sat, 0))) ${url}`,
          }} />
        )}
        <div className="tlj-tile-content">
          <DessertIcon id={tile.id} color={ink} size={Math.max(24, Math.min(38, cell * 0.44))} />
          <span className="tlj-tile-name">{def.name}</span>
        </div>
        {tile.purity > 1 && <span className="tlj-purity" aria-label={`提纯 ${tile.purity} 级`}>×{tile.purity}</span>}
        {hints && gain !== undefined && gain > 0 && <span className="tlj-gain">+{gain}</span>}
      </div>
    </div>
  );
}
