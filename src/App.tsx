import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { applyMove, createGame, highestDessert, undoMove, type Dir, type GameState, type MoveAnim } from './game/logic';
import { DESSERT_BY_ID } from './game/recipes';
import { BackgroundCanvas } from './components/BackgroundCanvas';
import { Board } from './components/Board';
import { TopBar } from './components/TopBar';
import { ControlBar } from './components/ControlBar';
import { CodexDialog } from './components/CodexDialog';
import { SettingsSheet, DEFAULT_SETTINGS, type Settings } from './components/SettingsSheet';
import { OnboardingTip } from './components/OnboardingTip';
import { detectEngine, prefersReducedMotion, prefersReducedTransparency } from './glass/contracts';
import { GlassRuntime } from './glass/runtime';
import { playPop } from './audio';
import { LiquidGlassScope } from './lab/glass/LiquidGlassScope';
import { LAB_DESSERT, LAB_THEME } from './lab/adapter';

const BEST_KEY = 'tlj.best';
const SET_KEY = 'tlj.settings';
const SEEN_KEY = 'tlj.seen';

function loadBest(): number {
  try { return Number(localStorage.getItem(BEST_KEY)) || 0; } catch { return 0; }
}
function loadSettings(): Settings {
  try {
    const raw = localStorage.getItem(SET_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const p = JSON.parse(raw) as Partial<Settings>;
    return { ...DEFAULT_SETTINGS, ...p };
  } catch { return DEFAULT_SETTINGS; }
}

export default function App() {
  const [settings, setSettings] = useState<Settings>(loadSettings);
  const [game, setGame] = useState<GameState>(() => createGame(Math.random, loadBest()));
  const [anim, setAnim] = useState<MoveAnim | null>(null);
  const [codex, setCodex] = useState(false);
  const [sheet, setSheet] = useState(false);
  const [tip, setTip] = useState(() => { try { return !localStorage.getItem(SEEN_KEY); } catch { return true; } });
  const engine = useMemo(detectEngine, []);
  const reduced = useMemo(prefersReducedMotion, []);
  const reduceTransparency = useMemo(prefersReducedTransparency, []);
  const runtime = useRef<GlassRuntime>(new GlassRuntime()).current;
  // prefers-reduced-transparency：自动退回 matte
  const mode = reduceTransparency ? 'matte' : settings.mode;

  useEffect(() => {
    try { localStorage.setItem(SET_KEY, JSON.stringify(settings)); } catch { /* 隐私模式下静默 */ }
  }, [settings]);
  useEffect(() => {
    try { localStorage.setItem(BEST_KEY, String(game.best)); } catch { /* 同上 */ }
  }, [game.best]);

  const onAnimEnd = useCallback(() => setAnim(null), []);
  const handleMove = useCallback((d: Dir) => {
    if (anim || codex || sheet || game.over) return;
    const r = applyMove(game, d);
    if (!r.anim) return;
    setGame(r.state);
    setAnim(r.anim);
    if (tip) { setTip(false); try { localStorage.setItem(SEEN_KEY, '1'); } catch { /* noop */ } }
    if (settings.sound) playPop(r.anim.fusions.some((f) => f.recipe) ? 'discover' : r.anim.fusions.length ? 'merge' : 'spawn');
  }, [anim, codex, sheet, game, settings.sound, tip]);

  const handleUndo = useCallback(() => {
    if (!game.undo || anim) return;
    setGame(undoMove(game)); setAnim(null); runtime.clear();
  }, [game, anim, runtime]);
  const handleRestart = useCallback(() => {
    if (anim) return;
    setGame(createGame(Math.random, game.best)); setAnim(null); runtime.clear();
  }, [game.best, anim, runtime]);

  const highest = highestDessert(game.board);
  const color = DESSERT_BY_ID[highest].color;

  return (
    <LiquidGlassScope className="tlj-scope" theme={LAB_THEME} material={mode}
      dessert={{ ...LAB_DESSERT, thickness: settings.refraction }}>
    <div className="tlj-app" data-mode={mode}>
      <BackgroundCanvas color={color} texture={settings.texture} density={settings.density}
        fineLines={settings.fineLines} reduced={reduced} />
      <main className="tlj-main">
        <TopBar state={game} highest={highest} onCodex={() => setCodex(true)} />
        <div className="tlj-stage">
          <Board state={game} anim={anim} mode={mode} engine={engine} runtime={runtime}
            strength={settings.refraction} reduced={reduced} hints={settings.hints}
            onMove={handleMove} onAnimEnd={onAnimEnd} />
          <OnboardingTip show={tip} />
        </div>
        <ControlBar canUndo={!!game.undo && !anim} engine={engine} mode={mode} runtime={runtime}
          reduced={reduced} onUndo={handleUndo} onRestart={handleRestart}
          onCodex={() => setCodex(true)} onSettings={() => setSheet(true)} />
        <footer className="tlj-foot">
          异种反应炼新甜品 · 同种提纯至 ×5 · 箭头 / WASD / 拖拽均可
        </footer>
      </main>
      <CodexDialog open={codex} discovered={game.discovered} onClose={() => setCodex(false)} />
      <SettingsSheet open={sheet} settings={settings} onChange={setSettings} onClose={() => setSheet(false)}
        engine={engine} reduced={reduced} />
    </div>
    </LiquidGlassScope>
  );
}
