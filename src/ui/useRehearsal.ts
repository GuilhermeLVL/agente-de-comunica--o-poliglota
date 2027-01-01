import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Utterance } from '../core/types.ts';
import { rehearsal } from '../rehearsal/index.ts';

/** Plays the recorded meeting. The screen is a function of the audio clock, so going back and forth always shows the right thing. */
export function useRehearsal() {
  const audio = useRef<HTMLAudioElement | null>(null);
  const [time, setTime] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [failed, setFailed] = useState(false);
  const [extra, setExtra] = useState<Utterance[]>([]);
  /** When a passage is replayed, stop at its end. */
  const until = useRef<number | null>(null);

  useEffect(() => {
    const a = new Audio(rehearsal.audio);
    a.preload = 'auto'; audio.current = a;
    const ended = () => { setPlaying(false); setTime(rehearsal.duration); };
    a.addEventListener('ended', ended); a.addEventListener('error', () => setFailed(true));
    return () => { a.pause(); a.removeEventListener('ended', ended); a.src = ''; };
  }, []);
  useEffect(() => { if (audio.current) audio.current.muted = muted; }, [muted]);

  useEffect(() => {
    if (!playing) return;
    let id = 0, last = performance.now();
    const tick = (now: number) => {
      const a = audio.current;
      // Without sound (blocked or missing file), the clock goes on by itself.
      setTime((t) => {
        const n = a && !failed ? a.currentTime : Math.min(rehearsal.duration, t + (now - last) / 1000);
        if (until.current !== null && n >= until.current) { until.current = null; a?.pause(); setPlaying(false); }
        else if (n >= rehearsal.duration) setPlaying(false);
        return n;
      });
      last = now; id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [playing, failed]);

  const play = useCallback((from?: number, to?: number) => {
    const a = audio.current; if (!a) return;
    const at = from ?? (a.currentTime >= rehearsal.duration - 0.2 ? 0 : a.currentTime);
    a.currentTime = at; setTime(at); until.current = to ?? null;
    if (from === undefined || from < rehearsal.duration) void a.play().catch(() => setFailed(true));
    setPlaying(true);
  }, []);
  /** Browsers only let a page start by itself without sound. */
  const playMuted = useCallback(() => { if (audio.current) audio.current.muted = true; setMuted(true); play(0); }, [play]);
  const pause = useCallback(() => { audio.current?.pause(); until.current = null; setPlaying(false); }, []);
  const seek = useCallback((t: number) => { if (audio.current) audio.current.currentTime = Math.min(t, rehearsal.duration); until.current = null; setTime(t); }, []);
  const end = useCallback(() => { pause(); seek(rehearsal.duration); }, [pause, seek]);
  const say = useCallback((line: Omit<Utterance, 'id' | 'start' | 'end'>) => {
    pause();
    setExtra((x) => { const start = Math.max(rehearsal.duration, x.at(-1)?.end ?? 0) + 0.3; return [...x, { ...line, id: `x${x.length + 1}`, start, end: start + line.text.length / 15 }]; });
  }, [pause]);

  const all = useMemo(() => [...rehearsal.utterances, ...extra], [extra]);
  const over = time >= rehearsal.duration - 0.3;
  return { time, playing, muted, over, extra, all, duration: Math.max(rehearsal.duration, extra.at(-1)?.end ?? 0), play, playMuted, pause, seek, end, say, setMuted, clearExtra: () => setExtra([]) };
}
