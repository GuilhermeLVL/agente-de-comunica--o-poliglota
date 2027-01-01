/**
 * Downloads the models once, about 150 MB, to public/models. After that the local interpreter works offline.
 * The files come from packages on the npm registry that only carry weights. Nothing in them is executed, and every
 * file is checked against its SHA-256. The hashes of the two translation models are the ones Mozilla publishes in
 * github.com/mozilla/firefox-translations-models (models/base-memory/{enpt,pten}/metadata.json).
 */
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

const OUT = new URL('../public/models/', import.meta.url).pathname;
const sha = (b) => createHash('sha256').update(b).digest('hex');
const PACKS = [
  { pkg: 'tempest-whisper-base@1.0.0', files: [
    ['model/config.json', 'whisper-base/config.json'], ['model/generation_config.json', 'whisper-base/generation_config.json'], ['model/tokenizer.json', 'whisper-base/tokenizer.json'],
    ['model/onnx/encoder_model_int8.onnx', 'whisper-base/onnx/encoder_model_int8.onnx', 'ca6177401f86a2c6b4dc5f7fc02fbca680678906bd0c22f6d89f0b80f124253f'], ['model/onnx/decoder_model_merged_int8.onnx', 'whisper-base/onnx/decoder_model_merged_int8.onnx', 'fa3ef9902734ce5ae6f9ef2bdb2ba9a6c4b5785b09f4f420ce036573dc9d090b'],
  ] },
  ...[['@langle/mt-pt-en@2026.1206.0', 'pten', '7b854f1ec5a485dd33efd7c1bc01dd7d5a57f566957c5e47722af333f0ce9157', '2685d8b6530be92a4db4cc61f15a097eb114552be15cb6c1699e9d2d99d24470'], ['@langle/mt-en-pt@2026.1125.0', 'enpt', '07892fd2544ee79dcb643615d8f2debb9793fae16842e87c328e27a3dd26a770', 'ccb4c31c9e1899d77a200e71a86958e6ef6c8649627d0bbf3f873b57d9f236bd']].map(([pkg, k, model, lex]) => ({ pkg, files: [
    [`model.${k}.intgemm.alphas.bin`, `bergamot/${k}/model.bin`, model], [`lex.50.50.${k}.s2t.bin`, `bergamot/${k}/lex.bin`, lex], [`vocab.${k}.spm`, `bergamot/${k}/vocab.spm`, 'd9f46182823d5bbc84201252b2dfcac28f63e561f0ec827ed858f241864c9def'],
  ] })),
];
// Whisper's sound settings, the same for every 80-band model. The weight package does not include them.
const EXTRA = {
  'whisper-base/preprocessor_config.json': { chunk_length: 30, feature_extractor_type: 'WhisperFeatureExtractor', feature_size: 80, hop_length: 160, n_fft: 400, n_samples: 480000, nb_max_frames: 3000, padding_side: 'right', padding_value: 0, processor_class: 'WhisperProcessor', return_attention_mask: false, sampling_rate: 16000 },
  'whisper-base/tokenizer_config.json': { tokenizer_class: 'WhisperTokenizer', processor_class: 'WhisperProcessor' },
};

const write = (to, data) => { mkdirSync(dirname(OUT + to), { recursive: true }); writeFileSync(OUT + to, data); };
for (const { pkg, files } of PACKS) {
  if (files.every(([, to, want]) => existsSync(OUT + to) && (!want || sha(readFileSync(OUT + to)) === want))) { console.log(`ok      ${pkg}`); continue; }
  const tmp = mkdtempSync(join(tmpdir(), 'poliglota-'));
  try {
    console.log(`baixando ${pkg}`);
    const tgz = execFileSync('npm', ['pack', pkg, '--silent', '--ignore-scripts', '--pack-destination', tmp], { encoding: 'utf8' }).trim().split('\n').pop();
    execFileSync('tar', ['xzf', join(tmp, tgz), '-C', tmp]);
    for (const [from, to, want] of files) {
      const path = join(tmp, 'package', from);
      // Big files travel in numbered parts.
      const parts = existsSync(path) ? [path] : readdirSync(dirname(path)).filter((f) => join(dirname(path), f).startsWith(`${path}.`)).sort().map((f) => join(dirname(path), f));
      const data = Buffer.concat(parts.map((p) => readFileSync(p)));
      if (!data.length || (want && sha(data) !== want)) throw new Error(`${to}: o arquivo não confere com o SHA-256 esperado.`);
      write(to, data);
    }
  } finally { rmSync(tmp, { recursive: true, force: true }); }
}
for (const [to, json] of Object.entries(EXTRA)) write(to, JSON.stringify(json));
console.log('Modelos prontos em public/models.');
