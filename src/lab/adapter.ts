/** 真源组件接入适配层：只构造上游 props，不改 drop-in 源码一个字节。 */
import { buildM3Theme } from './aosp/dynamicColor';
import type { RippleColorRGBA } from './aosp/RippleEngine';
import type { DessertOptions, GlassMaterial } from './glass/dessertTheme';

export const LAB_THEME = buildM3Theme('#00838F', 'expressive', false);
export const LAB_DESSERT: DessertOptions = { sweetness: 1, thickness: 1.15, frost: 0.75, dispersion: 0 };
export const LAB_MATERIAL: GlassMaterial = 'dessert';
const wave: RippleColorRGBA = { r: 0.05, g: 0.51, b: 0.56, a: 0.20 };
const sparkle: RippleColorRGBA = { r: 1, g: 1, b: 1, a: 0.32 };
/** AospExpressiveSwitch 必填光学参数（上游真源类型） */
export const LAB_SWITCH = {
  mode: 'framework' as const,
  waveColor: wave, sparkleColor: sparkle,
  sparkleStrength: 0.5, distortionStrength: 0.55,
  systemUiShape: 'circle' as const,
  speedMultiplier: 1, densityScale: 1,
  accentHex: LAB_THEME.primary,
};
export const LAB_SLIDER = { ...LAB_SWITCH, accentHex: LAB_THEME.primary, theme: LAB_THEME };
