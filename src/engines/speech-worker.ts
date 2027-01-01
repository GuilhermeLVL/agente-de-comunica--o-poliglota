/** Whisper base in a worker, so the screen never freezes. Sound in, words out. */
import { env, pipeline, type AutomaticSpeechRecognitionPipeline } from '@huggingface/transformers';

let asr: AutomaticSpeechRecognitionPipeline | null = null;
type In = { id: number; type: 'load'; models: string; ort: string } | { id: number; type: 'hear'; samples: Float32Array; lang: string };

self.onmessage = async ({ data }: MessageEvent<In>) => {
  try {
    if (data.type === 'load') {
      env.allowRemoteModels = false; env.allowLocalModels = true; env.localModelPath = data.models;
      if (env.backends.onnx.wasm) env.backends.onnx.wasm.wasmPaths = data.ort;
      asr ??= (await pipeline('automatic-speech-recognition', 'whisper-base', { dtype: 'int8', device: 'wasm' })) as AutomaticSpeechRecognitionPipeline;
      self.postMessage({ id: data.id });
    } else {
      if (!asr) throw new Error('O modelo de fala ainda não carregou.');
      const r = await asr(data.samples, { language: data.lang, task: 'transcribe' });
      self.postMessage({ id: data.id, text: (Array.isArray(r) ? r[0]?.text : r.text)?.trim() ?? '' });
    }
  } catch (e) { self.postMessage({ id: data.id, error: e instanceof Error ? e.message : String(e) }); }
};
