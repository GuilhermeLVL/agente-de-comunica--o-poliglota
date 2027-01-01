/**
 * ECHO GUARD. With speakers on, the microphone hears the meeting too, and the same line would appear on both sides.
 * It compares how loudness rises and falls in the two channels. It needs no language and no model.
 */
export class EchoGuard {
  private readonly env: Record<'me' | 'them', number[]> = { me: [], them: [] };
  /** Seconds per step. */
  private readonly step: number;
  constructor(step = 0.1) { this.step = step; }

  /** One loudness value per step, in order. */
  push(channel: 'me' | 'them', level: number) { this.env[channel].push(level); }

  /** True when what the microphone heard between `start` and `end` is a quieter copy of the meeting sound. */
  isEcho(start: number, end: number): boolean {
    const a = Math.floor(start / this.step), b = Math.ceil(end / this.step);
    const me = this.env.me.slice(a, b);
    if (me.length < 5) return false;
    const mine = mean(me);
    let best = 0;
    for (let lag = 0; lag <= 3; lag++) {
      const them = this.env.them.slice(Math.max(0, a - lag), Math.max(0, a - lag) + me.length);
      if (them.length < me.length || mean(them) <= mine) continue;
      best = Math.max(best, correlation(me, them));
    }
    return best > 0.85;
  }
}
const mean = (x: number[]) => x.reduce((s, v) => s + v, 0) / (x.length || 1);
function correlation(x: number[], y: number[]): number {
  const mx = mean(x), my = mean(y);
  let xy = 0, xx = 0, yy = 0;
  for (let i = 0; i < x.length; i++) { const a = x[i]! - mx, b = y[i]! - my; xy += a * b; xx += a * a; yy += b * b; }
  return xx && yy ? xy / Math.sqrt(xx * yy) : 0;
}
