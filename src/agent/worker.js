// Reads photos in a Web Worker on the user's own device, so the page stays smooth and the server does no reading.
import * as ort from 'onnxruntime-web/wasm';
import loaderUrl from 'onnxruntime-web/ort-wasm-simd-threaded.mjs?url';
import { createEngine } from './engine.js';
import { FILES, openFile } from './files.js';
import { look } from './look.js';
import carefulLetters from './models/careful-letters.json';
import letters from './models/quick-letters.json';

let engine = null;

async function start(threads) {
  ort.env.logLevel = 'error';
  ort.env.wasm.numThreads = threads;
  const wasmUrl = URL.createObjectURL(await (await openFile(FILES.wasm)).blob());
  ort.env.wasm.wasmPaths = { mjs: new URL(loaderUrl, self.location.href).href, wasm: wasmUrl };
  // Some browsers allow threads but never start them. Then this gives up, and reader.js tries one core.
  if (threads > 1) ort.env.wasm.initTimeout = 10_000;
  // Photos and lines differ in size, so memory kept for reuse would only pile up.
  const options = { executionProviders: ['wasm'], graphOptimizationLevel: 'extended', enableCpuMemArena: false, enableMemPattern: false };
  const open = async (url) => ort.InferenceSession.create(new Uint8Array(await (await openFile(url)).arrayBuffer()), options);
  // One after another, which keeps the highest memory use down.
  const finder = await open(FILES.find);
  const reader = await open(FILES.quick);
  const careful = await open(FILES.careful);
  URL.revokeObjectURL(wasmUrl);
  return createEngine({ ort, finder, reader, letters, careful, carefulLetters });
}

self.onmessage = async ({ data: { id, threads, image } }) => {
  try {
    engine ??= start(threads);
    const read = await engine;
    // Without a photo, the page only wants the reader to be ready.
    self.postMessage({ id, looks: image ? await look(image, read) : null });
  } catch (error) {
    self.postMessage({ id, error: error?.message || String(error) });
  }
};
