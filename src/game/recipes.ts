/** 16 款甜品配方表：纯数据，零 React / DOM 依赖。 */
export type DessertId =
  | 'milk' | 'tea' | 'cocoa' | 'berry'
  | 'milktea' | 'hotchoc' | 'berrymilk' | 'chocotea' | 'fruittea' | 'truffle'
  | 'parfait' | 'mousse' | 'cheesetea' | 'ganache'
  | 'sundae' | 'opera';

export type Tier = 1 | 2 | 3 | 4;

export interface DessertDef {
  id: DessertId;
  name: string;
  tier: Tier;
  /** 糖色（纯色，非渐变）；dessert 态与背景色场由此派生 */
  color: string;
  /** 配方（无序，A+B 与 B+A 等价）；T1 为 null */
  formula: readonly [DessertId, DessertId] | null;
  note: string;
}

export const DESSERTS: readonly DessertDef[] = [
  { id: 'milk', name: '鲜奶', tier: 1, color: '#F1E4CE', formula: null, note: '一切甜点的起点' },
  { id: 'tea', name: '茗茶', tier: 1, color: '#BFD3A4', formula: null, note: '清冽的茶香底调' },
  { id: 'cocoa', name: '可可', tier: 1, color: '#A27054', formula: null, note: '烘焙过的深香' },
  { id: 'berry', name: '莓果', tier: 1, color: '#E38CA2', formula: null, note: '酸甜的红色果实' },
  { id: 'milktea', name: '醇香奶茶', tier: 2, color: '#D6AE82', formula: ['milk', 'tea'], note: '鲜奶 + 茗茶' },
  { id: 'hotchoc', name: '浓郁热巧', tier: 2, color: '#94614A', formula: ['milk', 'cocoa'], note: '鲜奶 + 可可' },
  { id: 'berrymilk', name: '草莓厚乳', tier: 2, color: '#E9A6B4', formula: ['milk', 'berry'], note: '鲜奶 + 莓果' },
  { id: 'chocotea', name: '摩卡伯爵', tier: 2, color: '#AF8360', formula: ['tea', 'cocoa'], note: '茗茶 + 可可' },
  { id: 'fruittea', name: '沁爽果茶', tier: 2, color: '#E6B585', formula: ['tea', 'berry'], note: '茗茶 + 莓果' },
  { id: 'truffle', name: '莓果松露', tier: 2, color: '#854E60', formula: ['cocoa', 'berry'], note: '可可 + 莓果' },
  { id: 'parfait', name: '莓果芭菲', tier: 3, color: '#EFA9C6', formula: ['berrymilk', 'fruittea'], note: '草莓厚乳 + 沁爽果茶' },
  { id: 'mousse', name: '可可慕斯', tier: 3, color: '#96705B', formula: ['hotchoc', 'truffle'], note: '浓郁热巧 + 莓果松露' },
  { id: 'cheesetea', name: '奶盖厚乳茶', tier: 3, color: '#E4C58C', formula: ['milktea', 'fruittea'], note: '醇香奶茶 + 沁爽果茶' },
  { id: 'ganache', name: '伯爵生巧', tier: 3, color: '#764E3F', formula: ['chocotea', 'hotchoc'], note: '摩卡伯爵 + 浓郁热巧' },
  { id: 'sundae', name: '云朵圣代', tier: 4, color: '#F3C7D9', formula: ['parfait', 'cheesetea'], note: '莓果芭菲 + 奶盖厚乳茶' },
  { id: 'opera', name: '歌剧院蛋糕', tier: 4, color: '#80513C', formula: ['mousse', 'ganache'], note: '可可慕斯 + 伯爵生巧' },
];

export const DESSERT_BY_ID: Readonly<Record<DessertId, DessertDef>> = Object.fromEntries(
  DESSERTS.map((d) => [d.id, d]),
) as Readonly<Record<DessertId, DessertDef>>;

export const ALL_IDS: readonly DessertId[] = DESSERTS.map((d) => d.id);
export const T1_IDS: readonly DessertId[] = DESSERTS.filter((d) => d.tier === 1).map((d) => d.id);

export interface Recipe { a: DessertId; b: DessertId; result: DessertId }
export const RECIPES: readonly Recipe[] = DESSERTS.flatMap((d) =>
  d.formula ? [{ a: d.formula[0], b: d.formula[1], result: d.id }] : [],
);

/** 无序配方键 */
export function pairKey(a: DessertId, b: DessertId): string {
  return a < b ? `${a}+${b}` : `${b}+${a}`;
}

const RECIPE_MAP: ReadonlyMap<string, DessertId> = new Map(
  RECIPES.map((r) => [pairKey(r.a, r.b), r.result]),
);

/** 异种反应：A+B 与 B+A 等价；无配方返回 null */
export function recipeFor(a: DessertId, b: DessertId): DessertId | null {
  if (a === b) return null;
  return RECIPE_MAP.get(pairKey(a, b)) ?? null;
}

/** 相邻两格能否合体（异种反应 或 同种提纯） */
export function canReact(a: DessertId, b: DessertId): boolean {
  return a === b || recipeFor(a, b) !== null;
}

export function tierOf(id: DessertId): Tier { return DESSERT_BY_ID[id].tier; }
