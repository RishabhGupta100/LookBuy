// Reads photos in a Web Worker on the user's own device, so the page stays smooth and the server does no reading.
import * as ort from 'onnxruntime-web/wasm';
import loaderUrl from 'onnxruntime-web/ort-wasm-simd-threaded.mjs?url';
import { createEngine } from './engine.js';
import { FILES } from './files.js';
import { look } from './look.js';
import carefulLetters from './models/careful-letters.json';
import letters from './models/quick-letters.json';

let engine = null;

async function start(threads) {
  ort.env.logLevel = 'error';
  ort.env.wasm.numThreads = threads;
  ort.env.wasm.wasmPaths = { mjs: new URL(loaderUrl, self.location.href).href, wasm: new URL(FILES.wasm, self.location.href).href };
  if (threads > 1) {
    // Some browsers allow threads but never start them. Give up soon after the download, and reader.js tries one core.
    const body = (await fetch(FILES.wasm)).body.getReader();
    while (!(await body.read()).done);
    ort.env.wasm.initTimeout = 10_000;
  }
  // Photos and lines differ in size, so memory kept for reuse would only pile up.
  const options = { executionProviders: ['wasm'], graphOptimizationLevel: 'extended', enableCpuMemArena: false, enableMemPattern: false };
  const open = async (url) => {
    const res = await fetch(url);
    if (!res.ok) throw new Error('The photo reader could not be downloaded.');
    return ort.InferenceSession.create(new Uint8Array(await res.arrayBuffer()), options);
  };
  // One after another, which keeps the highest memory use down.
  const finder = await open(FILES.find);
  const reader = await open(FILES.quick);
  const careful = await open(FILES.careful);
  return createEngine({ ort, finder, reader, letters, careful, carefulLetters });
}

self.onmessage = async ({ data: { id, threads, image } }) => {
  try {
    engine ??= start(threads);
    const read = await engine;
    self.postMessage({ id, looks: await look(image, read) });
  } catch (error) {
    self.postMessage({ id, error: error?.message || String(error) });
  }
};
