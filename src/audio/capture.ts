/** Opens the two channels and delivers 16 kHz mono blocks. The screen share is used only for its sound: the picture is dropped at once. */
export async function openMic(deviceId?: string): Promise<MediaStream> {
  return navigator.mediaDevices.getUserMedia({ audio: { deviceId: deviceId ? { exact: deviceId } : undefined, echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
}
export class NoSoundShared extends Error {}
export async function openTab(): Promise<MediaStream> {
  const s = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true });
  const [sound] = s.getAudioTracks();
  if (!sound) { s.getTracks().forEach((t) => t.stop()); throw new NoSoundShared(); }
  // Chrome ends the audio if the video track is stopped, so the picture is only switched off.
  s.getVideoTracks().forEach((t) => { t.enabled = false; });
  return s;
}

const WORKLET = `class P extends AudioWorkletProcessor{constructor(){super();this.b=new Float32Array(1600);this.n=0}process(i){const c=i[0]&&i[0][0];if(c)for(const v of c){this.b[this.n++]=v;if(this.n===1600){this.port.postMessage(this.b.slice());this.n=0}}return true}}registerProcessor('pcm',P)`;

/** Blocks of 100 ms. Returns the function that closes everything. */
export async function listen(stream: MediaStream, onBlock: (b: Float32Array) => void): Promise<() => Promise<void>> {
  const ctx = new AudioContext({ sampleRate: 16000 });
  const url = URL.createObjectURL(new Blob([WORKLET], { type: 'text/javascript' }));
  try { await ctx.audioWorklet.addModule(url); } finally { URL.revokeObjectURL(url); }
  const src = ctx.createMediaStreamSource(new MediaStream(stream.getAudioTracks()));
  const node = new AudioWorkletNode(ctx, 'pcm', { numberOfInputs: 1, numberOfOutputs: 0, channelCount: 1, channelCountMode: 'explicit' });
  node.port.onmessage = (e: MessageEvent<Float32Array>) => onBlock(e.data);
  src.connect(node);
  return async () => { node.port.onmessage = null; src.disconnect(); stream.getTracks().forEach((t) => t.stop()); await ctx.close(); };
}
export const rms = (b: Float32Array) => { let s = 0; for (const v of b) s += v * v; return Math.sqrt(s / (b.length || 1)); };
