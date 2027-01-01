/** 棋盘几何唯一真值：背景凹槽与绝对定位棋子共用同一组 gridMetrics。 */
export const BOARD_PADDING = 10;
export const BOARD_GAP = 10;
export interface GridMetrics { size: number; padding: number; gap: number; cell: number }
export function gridMetrics(size: number): GridMetrics {
  const cell = Math.max(0, (size - BOARD_PADDING * 2 - BOARD_GAP * 3) / 4);
  return { size, padding: BOARD_PADDING, gap: BOARD_GAP, cell };
}
export function cellLeft(m: GridMetrics, c: number): number { return m.padding + c * (m.cell + m.gap); }
export function cellTop(m: GridMetrics, r: number): number { return m.padding + r * (m.cell + m.gap); }
