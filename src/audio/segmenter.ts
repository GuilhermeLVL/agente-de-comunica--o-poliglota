/**
 * Cuts a stream of 16 kHz mono samples into speech segments by energy, with a noise floor that follows the room.
 * Pure: it receives samples and returns segments, so it runs the same in the browser and in the tests.
 */
export interface Segment { samples: Float32Array; /** Seconds since the first sample. */ start: number; end: number }
export interface SegmenterOptions { sampleRate?: number; /** Silence that closes a segment, in seconds. */ hang?: number; maxSeconds?: number; minSeconds?: number }

const FRAME = 512;
export class Segmenter {
  private rest = new Float32Array(0);
  private seen = 0;
  private floor = 0.004;
  private loud = 0;
  private quiet = 0;
  private active: Float32Array[] | null = null;
  private activeStart = 0;
  private pre: Float32Array[] = [];
  private readonly rate: number;
  private readonly hangFrames: number;
  private readonly maxFrames: number;
  private readonly minSeconds: number;
  /** Loudness of the last frame, for the meters. */
  level = 0;

  constructor({ sampleRate = 16000, hang = 0.6, maxSeconds = 20, minSeconds = 0.35 }: SegmenterOptions = {}) {
    this.rate = sampleRate;
    this.hangFrames = Math.ceil((hang * sampleRate) / FRAME);
    this.maxFrames = Math.ceil((maxSeconds * sampleRate) / FRAME);
    this.minSeconds = minSeconds;
  }

  get speaking() { return this.active !== null; }

  push(chunk: Float32Array): Segment[] {
    const all = new Float32Array(this.rest.length + chunk.length);
    all.set(this.rest); all.set(chunk, this.rest.length);
    const out: Segment[] = [];
    let i = 0;
    for (; i + FRAME <= all.length; i += FRAME) {
      const s = this.frame(all.slice(i, i + FRAME));
      if (s) out.push(s);
    }
    this.rest = all.slice(i);
    return out;
  }

  /** Closes whatever is open. Call it when the capture stops. */
  flush(): Segment | null { return this.active ? this.close(0) : null; }

  private frame(f: Float32Array): Segment | null {
    let sum = 0;
    for (const v of f) sum += v * v;
    const rms = Math.sqrt(sum / f.length);
    this.level = rms;
    const speech = rms > Math.max(this.floor * 3, 0.006);
    this.seen += FRAME;
    if (!this.active) {
      if (!speech) this.floor = this.floor * 0.95 + Math.max(rms, 0.0005) * 0.05;
      this.pre.push(f); if (this.pre.length > 10) this.pre.shift();
      this.loud = speech ? this.loud + 1 : 0;
      if (this.loud >= 3) { this.active = this.pre; this.activeStart = this.seen - this.pre.length * FRAME; this.pre = []; this.quiet = 0; }
      return null;
    }
    this.active.push(f);
    this.quiet = speech ? 0 : this.quiet + 1;
    return this.quiet >= this.hangFrames || this.active.length >= this.maxFrames ? this.close(Math.max(0, this.quiet - 6)) : null;
  }

  private close(trim: number): Segment | null {
    const frames = this.active!.slice(0, this.active!.length - trim);
    this.active = null; this.loud = 0; this.quiet = 0;
    const samples = new Float32Array(frames.length * FRAME);
    frames.forEach((f, i) => samples.set(f, i * FRAME));
    const start = this.activeStart / this.rate, end = start + samples.length / this.rate;
    return end - start < this.minSeconds ? null : { samples, start, end };
  }
}
