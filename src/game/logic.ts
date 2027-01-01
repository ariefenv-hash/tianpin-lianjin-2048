/** 甜品炼金 2048 纯逻辑：棋盘、双轨融合、生成、撤回、结束判定。零 React / DOM 依赖。 */
import { ALL_IDS, T1_IDS, recipeFor, tierOf, type DessertId } from './recipes';

export type Dir = 'left' | 'right' | 'up' | 'down';
export type Pos = readonly [number, number]; // [row, col]

export interface Tile { uid: number; id: DessertId; purity: number }
export type Cell = Tile | null;
export type Board = Cell[][]; // board[row][col]
export type Rng = () => number;

export interface Snapshot { board: Board; score: number; discovered: DessertId[] }

export interface GameState {
  board: Board;
  score: number;
  best: number;
  discovered: DessertId[];
  undo: Snapshot | null;
  over: boolean;
  moves: number;
  uidSeq: number;
}

/** 表演层的一颗棋子（uid 贯穿整个 4 拍演出） */
export interface AnimTile {
  tile: Tile;
  from: Pos | null;
  to: Pos;
  die: boolean;   // 合体的两个源，演出末移除
  born: boolean;  // 合体结果 / 新生成，演出中延迟出现
}
export interface FusionSpec {
  a: number; b: number;            // 两个源 uid
  fromA: Pos; fromB: Pos; target: Pos;
  result: Tile;
  recipe: boolean;                 // true=异种反应（点亮图鉴）
  gained: number;
}
export interface MoveAnim { dir: Dir; tiles: AnimTile[]; fusions: FusionSpec[]; spawn: Pos | null }
export interface MoveResult { state: GameState; anim: MoveAnim | null }

export const MAX_PURITY = 5;

export function emptyBoard(): Board {
  return Array.from({ length: 4 }, () => Array.from({ length: 4 }, () => null as Cell));
}
export function cloneBoard(b: Board): Board {
  return b.map((row) => row.map((c) => (c ? { ...c } : null)));
}
export function cells(b: Board): Tile[] { return b.flat().filter((c): c is Tile => c !== null); }
export function emptyPositions(b: Board): Pos[] {
  const out: Pos[] = [];
  for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) if (!b[r][c]) out.push([r, c]);
  return out;
}
export function highestDessert(b: Board): DessertId {
  const ts = cells(b);
  if (!ts.length) return 'milk';
  return [...ts].sort((x, y) =>
    tierOf(y.id) - tierOf(x.id) || y.purity - x.purity || ALL_IDS.indexOf(x.id) - ALL_IDS.indexOf(y.id),
  )[0].id;
}

/** 每次有效滑动后在空格生成一个 T1；空格 ≤ 4 时偏向「能与已有 T1 配出不同配方」的项 */
export function chooseSpawnId(board: Board, rng: Rng): DessertId {
  const empties = emptyPositions(board);
  const present = new Set(cells(board).filter((t) => tierOf(t.id) === 1).map((t) => t.id));
  const ids = T1_IDS;
  if (empties.length > 4 || present.size === 0) return ids[Math.floor(rng() * ids.length) % ids.length];
  const weights = ids.map((id) => (present.has(id) ? 1 : 3));
  const total = weights.reduce((a, b) => a + b, 0);
  let x = rng() * total;
  for (let i = 0; i < ids.length; i++) { x -= weights[i]; if (x < 0) return ids[i]; }
  return ids[ids.length - 1];
}

export function spawnTile(board: Board, rng: Rng, uid: number): { tile: Tile; pos: Pos } | null {
  const empties = emptyPositions(board);
  if (!empties.length) return null;
  const pos = empties[Math.floor(rng() * empties.length) % empties.length];
  const tile: Tile = { uid, id: chooseSpawnId(board, rng), purity: 1 };
  board[pos[0]][pos[1]] = tile;
  return { tile, pos };
}

export function createGame(rng: Rng = Math.random, best = 0): GameState {
  const state: GameState = {
    board: emptyBoard(), score: 0, best, discovered: [...T1_IDS], undo: null,
    over: false, moves: 0, uidSeq: 1,
  };
  spawnTile(state.board, rng, state.uidSeq++);
  spawnTile(state.board, rng, state.uidSeq++);
  return state;
}

/** 按移动方向排列一条线的坐标（前方在前） */
function lineCoords(dir: Dir, line: number): Pos[] {
  const cs: Pos[] = [];
  for (let i = 0; i < 4; i++) {
    const k = dir === 'right' || dir === 'down' ? 3 - i : i;
    cs.push(dir === 'left' || dir === 'right' ? [line, k] : [k, line]);
  }
  return cs;
}

/** 游戏结束：无空格，且任意相邻两格既不相同也无匹配配方 */
export function isGameOver(board: Board): boolean {
  if (emptyPositions(board).length) return false;
  for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) {
    const t = board[r][c]; if (!t) continue;
    for (const [dr, dc] of [[0, 1], [1, 0]] as const) {
      const nb = board[r + dr]?.[c + dc];
      if (nb && (nb.id === t.id || recipeFor(nb.id, t.id) !== null)) return false;
    }
  }
  return true;
}

function snapshot(s: GameState): Snapshot {
  return { board: cloneBoard(s.board), score: s.score, discovered: [...s.discovered] };
}

function gainOf(result: Tile, recipe: boolean): number {
  return (tierOf(result.id) * 12 + (recipe ? 18 : 0)) * result.purity;
}

/** 滑动一次；无效滑动返回原 state 与 null anim（不生成、不记撤回） */
export function applyMove(state: GameState, dir: Dir, rng: Rng = Math.random): MoveResult {
  const board = cloneBoard(state.board);
  const animTiles: AnimTile[] = [];
  const fusions: FusionSpec[] = [];
  const before = snapshot(state);
  let score = state.score;
  let discovered = [...state.discovered];
  let uidSeq = state.uidSeq;
  const mkTile = (id: DessertId, purity = 1): Tile => ({ uid: uidSeq++, id, purity });

  for (let line = 0; line < 4; line++) {
    const coords = lineCoords(dir, line);
    const packed = coords.map(([r, c]) => ({ tile: board[r][c], from: [r, c] as Pos }))
      .filter((x): x is { tile: Tile; from: Pos } => x.tile !== null);
    coords.forEach(([r, c]) => { board[r][c] = null; });

    let write = 0;
    for (let i = 0; i < packed.length;) {
      const a = packed[i];
      const b = packed[i + 1];
      const to = coords[write];
      let merged: { result: Tile; recipe: boolean } | null = null;
      if (b) {
        if (a.tile.id === b.tile.id) {
          // 规则二 · 同种提纯（封顶 5 级）
          merged = { result: mkTile(a.tile.id, Math.min(MAX_PURITY, Math.max(a.tile.purity, b.tile.purity) + 1)), recipe: false };
        } else {
          const r = recipeFor(a.tile.id, b.tile.id);
          if (r) merged = { result: mkTile(r, 1), recipe: true };
        }
      }
      if (merged) {
        const { result, recipe } = merged;
        const gained = gainOf(result, recipe);
        score += gained;
        if (recipe && !discovered.includes(result.id)) discovered.push(result.id);
        board[to[0]][to[1]] = result;
        animTiles.push({ tile: a.tile, from: a.from, to, die: true, born: false });
        animTiles.push({ tile: b!.tile, from: b!.from, to, die: true, born: false });
        animTiles.push({ tile: result, from: null, to, die: false, born: true });
        fusions.push({ a: a.tile.uid, b: b!.tile.uid, fromA: a.from, fromB: b!.from, target: to, result, recipe, gained });
        i += 2;
      } else {
        board[to[0]][to[1]] = a.tile;
        animTiles.push({ tile: a.tile, from: a.from, to, die: false, born: false });
        i += 1;
      }
      write++;
    }
  }

  const changed = animTiles.some((t) => t.die || t.born || (t.from && (t.from[0] !== t.to[0] || t.from[1] !== t.to[1])));
  if (!changed) return { state, anim: null };

  const next: GameState = {
    board, score, best: Math.max(state.best, score), discovered,
    undo: before, over: false, moves: state.moves + 1, uidSeq,
  };
  const spawned = spawnTile(next.board, rng, next.uidSeq++);
  let spawn: Pos | null = null;
  if (spawned) {
    spawn = spawned.pos;
    animTiles.push({ tile: spawned.tile, from: null, to: spawned.pos, die: false, born: true });
  }
  next.over = isGameOver(next.board);
  return { state: next, anim: { dir, tiles: animTiles, fusions, spawn } };
}

export function undoMove(state: GameState): GameState {
  if (!state.undo) return state;
  return {
    ...state,
    board: cloneBoard(state.undo.board),
    score: state.undo.score,
    discovered: [...state.undo.discovered],
    undo: null,
    over: isGameOver(state.undo.board),
  };
}

export function restartGame(rng: Rng = Math.random, best = 0): GameState {
  return createGame(rng, best);
}

/** 图鉴可达性：从 4 种 T1 出发，反复取任意两种已可达甜品做异种反应 */
export function reachableIds(): Set<DessertId> {
  const have = new Set<DessertId>(T1_IDS);
  let grew = true;
  while (grew) {
    grew = false;
    const arr = [...have];
    for (let i = 0; i < arr.length; i++) for (let j = i + 1; j < arr.length; j++) {
      const r = recipeFor(arr[i], arr[j]);
      if (r && !have.has(r)) { have.add(r); grew = true; }
    }
  }
  return have;
}

/** 用于设置页/图鉴的纯度说明 */
export const PURITY_LABELS = ['', '纯净', '提纯 ①', '提纯 ②', '提纯 ③', '提纯 ④'] as const;

export function discoveredCount(s: GameState): number { return s.discovered.length; }
export function allIds(): readonly DessertId[] { return ALL_IDS; }
