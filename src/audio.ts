/** Web Audio 合成的轻柔「啵」/木琴音，默认关闭，无任何外部资源。 */
let ctx: AudioContext | null = null;

export function playPop(kind: 'merge' | 'discover' | 'spawn' = 'merge'): void {
  try {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    ctx ??= new AC();
    if (ctx.state === 'suspended') void ctx.resume();
    const now = ctx.currentTime;
    const base = kind === 'discover' ? 660 : kind === 'spawn' ? 420 : 520;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(base * 1.28, now + 0.055);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(kind === 'discover' ? 0.075 : 0.045, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now); osc.stop(now + 0.18);
    if (kind === 'discover') {
      const o2 = ctx.createOscillator(), g2 = ctx.createGain();
      o2.type = 'sine'; o2.frequency.setValueAtTime(base * 1.5, now + 0.045);
      g2.gain.setValueAtTime(0.0001, now + 0.045);
      g2.gain.exponentialRampToValueAtTime(0.035, now + 0.058);
      g2.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);
      o2.connect(g2).connect(ctx.destination);
      o2.start(now + 0.045); o2.stop(now + 0.26);
    }
  } catch { /* 音频不可用时静默降级 */ }
}
