import { describe, expect, it } from 'vitest';
import {
  ALL_IDS, DESSERT_BY_ID, DESSERTS, RECIPES, T1_IDS, pairKey, recipeFor, canReact, tierOf,
  type DessertId,
} from './recipes';
import {
  applyMove, cells, chooseSpawnId, cloneBoard, createGame, emptyBoard, emptyPositions,
  highestDessert, isGameOver, reachableIds, restartGame, spawnTile, undoMove,
  type Board, type GameState, type Tile,
} from './logic';

const rng = () => 0.42;
let uid = 1000;
const t = (id: DessertId, purity = 1): Tile => ({ uid: uid++, id, purity });
const boardOf = (rows: (DessertId | null)[][]): Board =>
  rows.map((row) => row.map((id) => (id ? t(id) : null)));
const stateOf = (b: Board): GameState => ({
  board: b, score: 0, best: 0, discovered: [...T1_IDS], undo: null,
  over: false, moves: 0, uidSeq: 5000,
});

describe('配方表', () => {
  it('共 16 款甜品，T1=4 / T2=6 / T3=4 / T4=2', () => {
    expect(DESSERTS).toHaveLength(16);
    expect(ALL_IDS).toHaveLength(16);
    for (const tier of [1, 2, 3, 4]) {
      expect(DESSERTS.filter((d) => d.tier === tier)).toHaveLength([0, 4, 6, 4, 2][tier]);
    }
    expect(RECIPES).toHaveLength(12);
  });

  it('全部 6 对 T1 组合都有配方，且结果与官方 16 款一致', () => {
    const expected: Record<string, DessertId> = {
      'milk+tea': 'milktea', 'cocoa+milk': 'hotchoc', 'berry+milk': 'berrymilk',
      'cocoa+tea': 'chocotea', 'berry+tea': 'fruittea', 'berry+cocoa': 'truffle',
    };
    for (let i = 0; i < T1_IDS.length; i++) for (let j = i + 1; j < T1_IDS.length; j++) {
      const a = T1_IDS[i], b = T1_IDS[j];
      expect(recipeFor(a, b)).toBe(expected[pairKey(a, b)]);
    }
  });

  it('配方匹配无顺序依赖，同 id 不触发异种反应', () => {
    for (const r of RECIPES) {
      expect(recipeFor(r.a, r.b)).toBe(r.result);
      expect(recipeFor(r.b, r.a)).toBe(r.result);
      expect(pairKey(r.a, r.b)).toBe(pairKey(r.b, r.a));
      expect(recipeFor(r.a, r.a)).toBeNull();
    }
    expect(canReact('milk', 'milk')).toBe(true);   // 同种提纯
    expect(canReact('milktea', 'milktea')).toBe(true);
  });

  it('16 款全部可达；T2/T3 无废料节点', () => {
    const reach = reachableIds();
    expect(reach.size).toBe(16);
    for (const id of ALL_IDS) expect(reach.has(id)).toBe(true);
    const consumed = new Set(RECIPES.flatMap((r) => [r.a, r.b]).filter((id) => tierOf(id) >= 2));
    for (const d of DESSERTS.filter((x) => x.tier === 2 || x.tier === 3)) {
      expect(consumed.has(d.id)).toBe(true);
    }
  });

  it('每款高阶甜品的 formula 与配方表一致', () => {
    for (const r of RECIPES) {
      const d = DESSERT_BY_ID[r.result];
      expect(d.formula).not.toBeNull();
      expect(pairKey(d.formula![0], d.formula![1])).toBe(pairKey(r.a, r.b));
      expect(d.tier).toBeGreaterThan(tierOf(r.a));
    }
  });
});

describe('滑动与双轨融合', () => {
  it('异种反应：milk + tea 合出 milktea 并点亮图鉴、加分', () => {
    const s = stateOf(boardOf([['milk', 'tea', null, null], [null, null, null, null], [null, null, null, null], [null, null, null, null]]));
    const { state, anim } = applyMove(s, 'left', rng);
    expect(state.board[0][0]?.id).toBe('milktea');
    expect(state.discovered).toContain('milktea');
    expect(state.score).toBeGreaterThan(0);
    expect(anim?.fusions).toHaveLength(1);
    expect(anim?.fusions[0].recipe).toBe(true);
  });

  it('同种提纯递增与封顶 5 级', () => {
    const b = emptyBoard();
    b[0][0] = { uid: 1, id: 'milktea', purity: 1 };
    b[0][1] = { uid: 2, id: 'milktea', purity: 3 };
    const { state } = applyMove(stateOf(b), 'left', rng);
    expect(state.board[0][0]?.id).toBe('milktea');
    expect(state.board[0][0]?.purity).toBe(4);

    const b2 = emptyBoard();
    b2[0][0] = { uid: 3, id: 'opera', purity: 5 };
    b2[0][1] = { uid: 4, id: 'opera', purity: 5 };
    const r2 = applyMove(stateOf(b2), 'left', rng);
    expect(r2.state.board[0][0]?.purity).toBe(5);
    expect(r2.state.board[0][0]?.id).toBe('opera');
  });

  it('一次滑动每格只参与一次合并（提纯链不连吃）', () => {
    const s = stateOf(boardOf([['milk', 'milk', 'milk', 'milk'], [null, null, null, null], [null, null, null, null], [null, null, null, null]]));
    const { state } = applyMove(s, 'left', rng);
    expect(cells(state.board).filter((x) => x.id === 'milk' && x.purity === 2)).toHaveLength(2);
  });

  it('无效滑动不生成、不记撤回、不加分', () => {
    const s = stateOf(boardOf([['milk', null, null, null], [null, null, null, null], [null, null, null, null], [null, null, null, null]]));
    const r = applyMove(s, 'left', rng);
    expect(r.anim).toBeNull();
    expect(r.state).toBe(s);
    expect(r.state.moves).toBe(0);
  });

  it('每次有效滑动生成一个 T1，移动数与撤回快照递增', () => {
    let s = createGame(() => 0.1);
    const before = cloneBoard(s.board);
    const r = applyMove(s, 'down', rng);
    s = r.state;
    expect(s.moves).toBe(1);
    expect(s.undo).not.toBeNull();
    expect(s.undo!.board).toEqual(before);
    const t1 = cells(s.board).filter((x) => tierOf(x.id) === 1);
    expect(t1.length).toBeGreaterThanOrEqual(1);
  });

  it('空格 ≤4 时的生成偏向：与已有 T1 不同的项权重更高', () => {
    const b = emptyBoard();
    b[0][0] = t('milk'); b[0][1] = t('tea'); b[0][2] = t('milktea'); b[0][3] = t('hotchoc');
    b[1][0] = t('chocotea'); b[1][1] = t('fruittea'); b[1][2] = t('truffle'); b[1][3] = t('parfait');
    b[2][0] = t('mousse'); b[2][1] = t('ganache'); b[2][2] = t('sundae'); b[2][3] = t('opera');
    // 12 格已占，空格 4 个；偏向结果应偏向 cocoa/berry（与 milk/tea 不同）
    const counts: Record<string, number> = {};
    for (let i = 0; i < 400; i++) {
      const id = chooseSpawnId(b, () => (i * 7 % 100) / 100);
      counts[id] = (counts[id] ?? 0) + 1;
    }
    expect(counts['cocoa'] + counts['berry']).toBeGreaterThan(counts['milk'] + counts['tea']);
  });

  it('spawnTile 只落空格且不改已有棋子', () => {
    const b = emptyBoard();
    b[2][2] = t('opera');
    const before = cloneBoard(b);
    const sp = spawnTile(b, rng, 999);
    expect(sp).not.toBeNull();
    expect(b[sp!.pos[0]][sp!.pos[1]]?.uid).toBe(999);
    expect(b[2][2]).toEqual(before[2][2]);
    expect(emptyPositions(b)).toHaveLength(14);
  });
});

describe('撤回与重开', () => {
  it('撤回回滚棋盘/分数/图鉴，且撤回只能一步', () => {
    const s = stateOf(boardOf([['milk', 'tea', null, null], [null, null, null, null], [null, null, null, null], [null, null, null, null]]));
    const before = cloneBoard(s.board);
    const first = applyMove(s, 'left', rng);
    const back = undoMove(first.state);
    expect(back.board).toEqual(before);
    expect(back.score).toBe(0);
    expect(back.discovered).not.toContain('milktea');
    expect(back.undo).toBeNull();
    expect(undoMove(back)).toBe(back);
  });

  it('重开得到干净的两颗 T1，最高分保留', () => {
    const s = restartGame(() => 0.2, 999);
    expect(cells(s.board)).toHaveLength(2);
    expect(cells(s.board).every((x) => tierOf(x.id) === 1)).toBe(true);
    expect(s.best).toBe(999);
    expect(s.undo).toBeNull();
    expect(s.score).toBe(0);
  });
});

describe('结束判定', () => {
  it('有空格时不结束', () => {
    expect(isGameOver(emptyBoard())).toBe(false);
  });

  it('满盘但存在同种相邻 → 不结束', () => {
    const b = boardOf([
      ['milk', 'milk', 'tea', 'cocoa'],
      ['berry', 'milktea', 'hotchoc', 'berrymilk'],
      ['chocotea', 'fruittea', 'truffle', 'parfait'],
      ['mousse', 'cheesetea', 'ganache', 'sundae'],
    ]);
    expect(isGameOver(b)).toBe(false);
  });

  it('满盘但存在异种配方相邻 → 不结束', () => {
    const b = boardOf([
      ['milk', 'tea', 'cocoa', 'berry'],
      ['milktea', 'hotchoc', 'berrymilk', 'chocotea'],
      ['fruittea', 'truffle', 'parfait', 'mousse'],
      ['cheesetea', 'ganache', 'sundae', 'opera'],
    ]);
    expect(isGameOver(b)).toBe(false);
  });

  it('满盘且任意相邻既不相同也无配方 → 结束', () => {
    // 用高阶节点构造无反应邻域，逐对断言后再判定
    const b = boardOf([
      ['opera', 'sundae', 'opera', 'sundae'],
      ['sundae', 'opera', 'sundae', 'opera'],
      ['opera', 'sundae', 'opera', 'sundae'],
      ['sundae', 'opera', 'sundae', 'opera'],
    ]);
    expect(cells(b)).toHaveLength(16);
    expect(recipeFor('opera', 'sundae')).toBeNull();
    expect(isGameOver(b)).toBe(true);
  });

  it('applyMove 的 over 始终等于新棋盘的 isGameOver', () => {
    const b = boardOf([
      ['milk', 'tea', null, null],
      ['cocoa', 'berry', null, null],
      [null, null, null, null],
      [null, null, null, null],
    ]);
    const r = applyMove(stateOf(b), 'left', rng);
    expect(r.state.over).toBe(isGameOver(r.state.board));
    expect(r.anim).not.toBeNull();
  });
});

describe('背景色场取色输入', () => {
  it('highestDessert 按阶数与纯度取最高', () => {
    const b = emptyBoard();
    b[0][0] = t('milk'); b[1][1] = t('parfait'); b[2][2] = { uid: 99, id: 'opera', purity: 3 };
    expect(highestDessert(b)).toBe('opera');
    expect(highestDessert(emptyBoard())).toBe('milk');
  });
});
