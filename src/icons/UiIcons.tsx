/**
 * 规整坐标 SVG UI 图标（24×24、fill=none、stroke=currentColor）。
 * 方向性箭头先画在正水平/正垂直坐标，再用 <g transform="rotate(...)"> 旋转，
 * 杜绝闭合三角形填充错位与斜角算歪。
 */
import type { ReactNode } from 'react';

export interface IconProps { size?: number; strokeWidth?: number; className?: string }
const S = ({ size = 20, strokeWidth = 1.9, className, children }: IconProps & { children: ReactNode }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={className}
    aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg">{children}</svg>
);

/** 正水平左箭头 + 弧尾，按需旋转 */
const Arrow = ({ deg = 0 }: { deg?: number }) => (
  <g transform={`rotate(${deg} 12 12)`}>
    <path d="M9 14 4 9l5-5" />
    <path d="M4 9h10a6 6 0 0 1 0 12h-3" />
  </g>
);

export const Sparkles = (p: IconProps) => (
  <S {...p}><path d="M12 3l1.7 4.3L18 9l-4.3 1.7L12 15l-1.7-4.3L6 9l4.3-1.7z" /><path d="M19 15l.7 1.8L21.5 17.5l-1.8.7L19 20l-.7-1.8-1.8-.7 1.8-.7z" /><path d="M4 16l.6 1.4L6 18l-1.4.6L4 20l-.6-1.4L2 18l1.4-.6z" /></S>
);
export const BookOpen = (p: IconProps) => (
  <S {...p}><path d="M12 6c-2-1.4-4.5-2-8-2v14c3.5 0 6 .6 8 2 2-1.4 4.5-2 8-2V4c-3.5 0-6 .6-8 2z" /><path d="M12 6v14" /></S>
);
export const XIcon = (p: IconProps) => (<S {...p}><path d="M6 6l12 12M18 6 6 18" /></S>);
export const Undo2 = (p: IconProps) => (<S {...p}><Arrow deg={0} /></S>);
export const RotateCcw = (p: IconProps) => (
  <S {...p}><path d="M3 12a9 9 0 1 0 3-6.7" /><g transform="rotate(-45 3 12)"><path d="M3 7v5h5" /></g></S>
);
export const Settings2 = (p: IconProps) => (
  <S {...p}><path d="M4 7h16M4 17h16" /><circle cx="9" cy="7" r="2" fill="currentColor" stroke="none" /><circle cx="15" cy="17" r="2" fill="currentColor" stroke="none" /></S>
);
