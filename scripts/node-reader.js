// The photo reader outside the browser: same engine, same models, same WebAssembly as on a phone with one core.
import { readFile } from 'node:fs/promises';
import * as ort from 'onnxruntime-web/wasm';
import sharp from 'sharp';
import { createEngine } from '../src/agent/engine.js';
import { evaluateSeen, look } from '../src/agent/look.js';

ort.env.wasm.numThreads = 1;
ort.env.logLevel = 'error';
const file = (name) => readFile(new URL(`../src/agent/models/${name}`, import.meta.url));
const open = async (name) => ort.InferenceSession.create(await file(name), { executionProviders: ['wasm'], graphOptimizationLevel: 'extended', enableCpuMemArena: false, enableMemPattern: false });
const read = createEngine({
  ort,
  finder: await open('find.onnx'),
  reader: await open('quick.onnx'),
  careful: await open('careful.onnx'),
  letters: JSON.parse(await file('quick-letters.json')),
  carefulLetters: JSON.parse(await file('careful-letters.json')),
});

/** photos: image files as buffers, all of one pack. */
export async function readPack(photos) {
  const seen = [];
  for (const photo of photos) {
    const { data, info } = await sharp(photo).rotate().resize(1600, 1600, { fit: 'inside', withoutEnlargement: true }).toColourspace('srgb').ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    seen.push(await look({ data, width: info.width, height: info.height }, read));
  }
  return evaluateSeen(seen);
}
