import { useMemo, useRef } from 'react';
import { clock } from '../core/export.ts';
import type { Channel, Minutes, Utterance } from '../core/types.ts';

interface Props { talk: Utterance[]; peaks: Record<Channel, number[]>; time: number; span: [number, number]; minutes: Minutes; onSeek?: (t: number) => void; onPin?: (id: string) => void }

/** The meeting as a strip: their voice above the line, yours below. Yellow marks show where something was agreed. */
export function Tape({ talk, peaks, time, span: [a, b], minutes, onSeek }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const x = (t: number) => ((t - a) / (b - a)) * 1000;
  const bars = (c: Channel) => {
    const sign = c === 'them' ? -1 : 1;
    let d = '';
    for (let i = Math.max(0, Math.floor(a * 10)); i < Math.min(peaks[c].length, b * 10); i += 2) {
      const v = Math.max(peaks[c][i] ?? 0, peaks[c][i + 1] ?? 0);
      if (v > 0.012) d += `M${x(i / 10 + 0.1).toFixed(1)} ${sign * 5}v${(sign * Math.min(30, 3 + v * 130)).toFixed(1)}`;
    }
    return d;
  };
  const key = peaks.me.length + peaks.them.length;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const [them, me] = useMemo(() => [bars('them'), bars('me')], [key, a, b]);
  const at = Math.max(a, Math.min(b, time));
  const seek = (clientX: number) => { const r = ref.current!.getBoundingClientRect(); onSeek?.(a + Math.max(0, Math.min(1, (clientX - r.left) / r.width)) * (b - a)); };
  const pins = [
    ...minutes.decisions.flatMap((d) => [...d.previous.map((p, i) => ({ id: `${d.id}-${i}`, at: p.at, old: true, name: d.topic })), { id: d.id, at: d.at, old: false, name: d.topic }]),
  ];
  return (
    <div className="tape" ref={ref} role={onSeek ? 'slider' : 'img'} tabIndex={onSeek ? 0 : undefined} aria-label={onSeek ? 'Momento da reunião' : 'Som dos dois lados'}
      aria-valuemin={onSeek && 0} aria-valuemax={onSeek && Math.round(b)} aria-valuenow={onSeek && Math.round(at)} aria-valuetext={onSeek && clock(at)}
      onPointerDown={(e) => { if (!onSeek) return; e.currentTarget.setPointerCapture(e.pointerId); seek(e.clientX); }}
      onPointerMove={(e) => { if (onSeek && e.buttons) seek(e.clientX); }}
      onKeyDown={(e) => { const d = e.key === 'ArrowRight' ? 3 : e.key === 'ArrowLeft' ? -3 : 0; if (d && onSeek) { e.preventDefault(); onSeek(Math.max(a, Math.min(b, time + d))); } }}>
      <svg viewBox="0 -40 1000 80" preserveAspectRatio="none" aria-hidden="true">
        {talk.map((u) => <rect key={u.id} className={u.channel} x={x(u.start)} width={Math.max(2, x(u.end) - x(u.start))} y={u.channel === 'them' ? -39 : 3} height={36} rx={5} />)}
        <path className="them" d={them} /><path className="me" d={me} />
      </svg>
      {pins.map((p) => <i key={p.id} data-old={p.old || undefined} style={{ left: `${x(p.at) / 10}%` }} />)}
      <b style={{ transform: `translateX(${((at - a) / (b - a)) * 100}cqw)` }} />
    </div>
  );
}
