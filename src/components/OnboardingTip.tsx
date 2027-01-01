import { Sparkles } from '../icons/UiIcons';

export function OnboardingTip({ show }: { show: boolean }) {
  if (!show) return null;
  return (
    <div className="tlj-tip" role="status">
      <Sparkles size={15} strokeWidth={1.8} />
      <span>滑动合体：任意两种基础原料都能碰撞出新甜品</span>
    </div>
  );
}
