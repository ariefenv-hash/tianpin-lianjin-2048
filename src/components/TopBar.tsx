import { BookOpen, Sparkles } from '../icons/UiIcons';
import { DESSERT_BY_ID, type DessertId } from '../game/recipes';
import type { GameState } from '../game/logic';
import { DessertIcon } from '../icons/DessertIcon';

interface Props { state: GameState; highest: DessertId; onCodex: () => void }

export function TopBar({ state, highest, onCodex }: Props) {
  const def = DESSERT_BY_ID[highest];
  return (
    <header className="tlj-topbar">
      <div className="tlj-brand">
        <span className="tlj-brand-mark"><Sparkles size={17} strokeWidth={1.8} /></span>
        <div className="tlj-brand-text">
          <strong>甜品炼金</strong>
          <small>2048 · 滑动合体</small>
        </div>
      </div>
      <div className="tlj-stats">
        <div className="tlj-stat"><span>分数</span><strong>{state.score}</strong></div>
        <div className="tlj-stat"><span>最高</span><strong>{state.best}</strong></div>
        <button className="tlj-stat tlj-stat-btn" onClick={onCodex} aria-label="打开图鉴">
          <span>图鉴</span><strong>{state.discovered.length}/16</strong>
        </button>
      </div>
      <div className="tlj-highest" title={`当前最高阶：${def.name}`}>
        <span className="tlj-highest-icon"><DessertIcon id={highest} size={22} color={def.color} /></span>
        <span className="tlj-highest-label">
          <small>最高阶</small><b>{def.name}</b>
        </span>
        <BookOpen size={15} className="tlj-highest-book" />
      </div>
    </header>
  );
}
