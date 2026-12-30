// Runs MedShelf's PaddleOCR models inside a browser Web Worker on the user's own device.
// Zero server RAM, zero API cost, and photos never leave the device for OCR.
import { registerBackend } from '@gutenye/ocr-common';
import { splitIntoLineImages } from '@gutenye/ocr-common/splitIntoLineImages';
import * as ort from 'onnxruntime-web/wasm';
import { inReadingOrder } from './layout.js';

const LOW_MEM = (self.navigator?.deviceMemory ?? 8) <= 3;
const LONG_SIDE = LOW_MEM ? 640 : 960;
const MAX_ZOOM = LOW_MEM ? 2 : 2.5;
const IS_TEXT = 0.3;
const FIND = { mean: [0.406, 0.456, 0.485], std: [0.225, 0.224, 0.229] };
const READ = { mean: [0.5, 0.5, 0.5], std: [0.5, 0.5, 0.5] };

// Single-threaded WASM works everywhere (including Vercel & mobile) without COOP/COEP headers.
// Pass only `wasm` (not a string prefix) so onnxruntime-web uses its inlined JS loader instead of importing /public/*.mjs.
ort.env.wasm.wasmPaths = { wasm: new URL('/ort/ort-wasm-simd-threaded.wasm', self.location.origin).href };
ort.env.wasm.numThreads = 1;

/** A cut-out line. It copies the pixels, because OpenCV reuses its memory. */
class Cut {
  constructor({ data, width, height }) {
    this.data = new Uint8Array(data);
    this.width = width;
    this.height = height;
  }
}
registerBackend({ ImageRaw: Cut });

// Low-memory settings prevent WASM std::bad_alloc on budget mobile browsers.
const SESSION_OPTS = {
  executionProviders: ['wasm'],
  graphOptimizationLevel: 'basic',
  enableCpuMemArena: false,
  enableMemPattern: false,
};

async function createSession(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Could not load model: ${url}`);
  return ort.InferenceSession.create(new Uint8Array(await res.arrayBuffer()), SESSION_OPTS);
}

let dictPromise = null;
function loadLetters() {
  if (!dictPromise) {
    dictPromise = fetch('/models/ppocr_keys_v1.txt').then(async (res) => {
      if (!res.ok) throw new Error('Could not load OCR dictionary.');
      return [...(await res.text()).split('\n'), ' '];
    }).catch((error) => {
      dictPromise = null;
      throw error;
    });
  }
  return dictPromise;
}

let finderCache = null;
let readerCache = null;
async function getFinder() {
  if (!finderCache) finderCache = createSession('/models/ch_PP-OCRv4_det_infer.onnx');
  return finderCache;
}
async function getReader() {
  if (!readerCache) readerCache = createSession('/models/ch_PP-OCRv4_rec_infer.onnx');
  return readerCache;
}

/** Grayscale + percentile contrast stretch + mild sharpen (mirrors sharp's enhance step). */
function enhanceRgba(data, width, height) {
  const count = width * height;
  const gray = new Uint8Array(count);
  const hist = new Uint32Array(256);
  for (let i = 0; i < count; i += 1) {
    const p = i * 4;
    const g = Math.round(0.299 * data[p] + 0.587 * data[p + 1] + 0.114 * data[p + 2]);
    gray[i] = g;
    hist[g] += 1;
  }
  // 1st and 99th percentile stretch (matches sharp normalise()).
  const lowCut = Math.floor(count * 0.01);
  const highCut = Math.floor(count * 0.99);
  let acc = 0;
  let min = 0;
  let max = 255;
  for (let v = 0; v < 256; v += 1) {
    acc += hist[v];
    if (acc >= lowCut) { min = v; break; }
  }
  acc = 0;
  for (let v = 0; v < 256; v += 1) {
    acc += hist[v];
    if (acc >= highCut) { max = v; break; }
  }
  const span = Math.max(1, max - min);
  const norm = new Float32Array(count);
  for (let i = 0; i < count; i += 1) {
    const v = ((gray[i] - min) * 255) / span;
    norm[i] = v < 0 ? 0 : v > 255 ? 255 : v;
  }
  // Mild 3x3 unsharp mask.
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const i = y * width + x;
      let val = norm[i];
      if (x > 0 && x < width - 1 && y > 0 && y < height - 1) {
        const blur = (norm[i] * 4 + norm[i - 1] + norm[i + 1] + norm[i - width] + norm[i + width]) / 8;
        val = norm[i] + 1.1 * (norm[i] - blur);
      }
      const c = val < 0 ? 0 : val > 255 ? 255 : Math.round(val);
      const p = i * 4;
      data[p] = c;
      data[p + 1] = c;
      data[p + 2] = c;
      data[p + 3] = 255;
    }
  }
}

async function run(session, { data, width, height }, { mean, std }) {
  const size = width * height;
  const input = new Float32Array(size * 3);
  for (let i = 0; i < size; i += 1) {
    const p = i * 4;
    for (let c = 0; c < 3; c += 1) {
      input[c * size + i] = (data[p + 2 - c] / 255 - mean[c]) / std[c];
    }
  }
  const tensor = new ort.Tensor('float32', input, [1, 3, height, width]);
  try {
    const output = await session.run({ [session.inputNames[0]]: tensor });
    const out = output[session.outputNames[0]];
    const copy = { data: new Float32Array(out.data), dims: out.dims };
    out.dispose?.();
    return copy;
  } finally {
    tensor.dispose?.();
  }
}

async function readCut(reader, letters, cut, turn) {
  const width = Math.max(8, Math.round((cut.width * 48) / cut.height));
  const srcCanvas = new OffscreenCanvas(cut.width, cut.height);
  const srcCtx = srcCanvas.getContext('2d');
  const clamped = new Uint8ClampedArray(cut.data.buffer, cut.data.byteOffset, cut.data.byteLength);
  srcCtx.putImageData(new ImageData(clamped, cut.width, cut.height), 0, 0);

  const dstCanvas = new OffscreenCanvas(width, 48);
  const dstCtx = dstCanvas.getContext('2d');
  if (turn === 180) {
    dstCtx.translate(width, 48);
    dstCtx.rotate(Math.PI);
  }
  dstCtx.drawImage(srcCanvas, 0, 0, width, 48);
  const { data } = dstCtx.getImageData(0, 0, width, 48);

  const { data: odds, dims: [, steps, count] } = await run(reader, { data, width, height: 48 }, READ);
  let text = '';
  let sum = 0;
  let seen = 0;
  let last = 0;
  for (let step = 0; step < steps; step += 1) {
    let best = 0;
    for (let c = 1; c < count; c += 1) if (odds[step * count + c] > odds[step * count + best]) best = c;
    if (best && best !== last) {
      text += letters[best - 1] ?? '';
      sum += odds[step * count + best];
      seen += 1;
    }
    last = best;
  }
  return { text: text.trim(), score: seen ? sum / seen : 0 };
}

/** area: the part of the photo to look at, { left, right, top, bottom } from 0 to 1. */
async function read({ photo, area = { left: 0, right: 1, top: 0, bottom: 1 }, enhance }) {
  const letters = await loadLetters();
  const bitmap = await createImageBitmap(photo, { imageOrientation: 'from-image' });
  const full = { width: bitmap.width, height: bitmap.height };
  const left = Math.floor(area.left * full.width);
  const top = Math.floor(area.top * full.height);
  const part = {
    left,
    top,
    width: Math.max(16, Math.ceil(area.right * full.width) - left),
    height: Math.max(16, Math.ceil(area.bottom * full.height) - top),
  };
  part.width = Math.min(part.width, full.width - left);
  part.height = Math.min(part.height, full.height - top);
  const zoom = Math.min(MAX_ZOOM, LONG_SIDE / Math.max(part.width, part.height));
  const width = Math.ceil((part.width * zoom) / 32) * 32;
  const height = Math.ceil((part.height * zoom) / 32) * 32;

  const canvas = new OffscreenCanvas(width, height);
  const ctx = canvas.getContext('2d');
  ctx.drawImage(bitmap, part.left, part.top, part.width, part.height, 0, 0, width, height);
  bitmap.close();

  const imgData = ctx.getImageData(0, 0, width, height);
  const data = imgData.data;
  if (enhance) enhanceRgba(data, width, height);

  // On low-memory phones (<=3 GB), release detection session before loading recognition so both never share RAM.
  const finder = LOW_MEM ? await createSession('/models/ch_PP-OCRv4_det_infer.onnx') : await getFinder();
  let odds;
  try {
    ({ data: odds } = await run(finder, { data, width, height }, FIND));
  } finally {
    if (LOW_MEM) await finder.release?.();
  }

  const mask = new Uint8Array(width * height * 4);
  for (let i = 0; i < width * height; i += 1) {
    const v = odds[i] > IS_TEXT ? 255 : 0;
    const p = i * 4;
    mask[p] = v;
    mask[p + 1] = v;
    mask[p + 2] = v;
    mask[p + 3] = 255;
  }
  const sourceBytes = new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
  const cuts = await splitIntoLineImages({ data: mask, width, height }, { data: sourceBytes, width, height });

  const reader = LOW_MEM ? await createSession('/models/ch_PP-OCRv4_rec_infer.onnx') : await getReader();
  const found = [];
  try {
    for (const { image: cut, box } of cuts) {
      const [side, topEdge] = [[box[3][0] - box[0][0], box[3][1] - box[0][1]], [box[1][0] - box[0][0], box[1][1] - box[0][1]]];
      // The library lays upright boxes on their side when it cuts them out, so their text runs along the side.
      const along = Math.hypot(...side) >= 1.5 * Math.hypot(...topEdge) ? side : topEdge;
      found.push({ points: box, along, ways: [await readCut(reader, letters, cut, 0), await readCut(reader, letters, cut, 180)] });
    }
  } finally {
    if (LOW_MEM) await reader.release?.();
  }
  return inReadingOrder(found, { height }).map((line) => ({
    ...line,
    box: {
      left: (line.box.left / width) * (part.width / full.width) + part.left / full.width,
      right: (line.box.right / width) * (part.width / full.width) + part.left / full.width,
      top: (line.box.top / height) * (part.height / full.height) + part.top / full.height,
      bottom: (line.box.bottom / height) * (part.height / full.height) + part.top / full.height,
    },
  }));
}

self.onmessage = async ({ data: { id, ...job } }) => {
  try {
    self.postMessage({ id, lines: await read(job) });
  } catch (error) {
    self.postMessage({ id, error: error?.message || String(error) });
  }
};
