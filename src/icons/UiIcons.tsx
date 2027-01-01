/** 全站 UI 图标统一走 lucide-react 标准矢量，禁止手写圆弧箭头。 */
import {
  BookOpen as LucideBookOpen, RotateCcw as LucideRotateCcw,
  SlidersHorizontal as LucideSliders, Sparkles as SparklesBase,
  Undo2 as LucideUndo2, X as XBase,
} from 'lucide-react';
export interface IconProps { size?: number; strokeWidth?: number; className?: string }
const wrap = (Cmp: typeof LucideUndo2) => ({ size = 20, strokeWidth = 1.9, className }: IconProps) => (
  <Cmp size={size} strokeWidth={strokeWidth} className={className} aria-hidden="true" />
);
export const Undo2Icon = wrap(LucideUndo2);
export const RotateCcwIcon = wrap(LucideRotateCcw);
export const BookOpenIcon = wrap(LucideBookOpen);
export const SlidersHorizontalIcon = wrap(LucideSliders);
export const Sparkles = wrap(SparklesBase);
export const XIcon = wrap(XBase);
/* 兼容既有调用点命名 */
export const Undo2 = Undo2Icon;
export const RotateCcw = RotateCcwIcon;
export const BookOpen = BookOpenIcon;
export const Settings2 = SlidersHorizontalIcon;
