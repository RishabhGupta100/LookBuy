// Browser Web Worker wrapper for MedShelf's OCR agent.
// Frees 100% of WASM/OpenCV/ONNX memory after each medicine scan via worker.terminate().
const TIMEOUT = 120_000;
let worker = null;
let nextId = 0;
let queue = Promise.resolve();
let warmed = false;
const waiting = new Map();

/** Stops the worker immediately so the phone reclaims all WASM/OpenCV/ONNX memory. */
export function releaseWorker() {
  worker?.terminate();
  worker = null;
  for (const { reject } of waiting.values()) reject(new Error('The reader was restarted.'));
  waiting.clear();
}

function getWorker() {
  if (worker) return worker;
  const started = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
  started.onmessage = ({ data: { id, lines, error } }) => {
    const job = waiting.get(id);
    waiting.delete(id);
    if (error) job?.reject(new Error(error));
    else job?.resolve(lines);
  };
  started.onerror = (event) => {
    if (worker === started) {
      const reason = new Error(event.message || 'The reader worker failed.');
      worker = null;
      started.terminate();
      for (const { reject } of waiting.values()) reject(reason);
      waiting.clear();
    }
  };
  worker = started;
  return started;
}

/**
 * Prefetches the model and WASM files into the browser HTTP cache while the user takes a photo,
 * without allocating any WASM/ONNX RAM until the user actually clicks Read.
 */
export function warmupAgent() {
  if (warmed) return Promise.resolve();
  warmed = true;
  const urls = [
    '/ort/ort-wasm-simd-threaded.wasm',
    '/models/ch_PP-OCRv4_det_infer.onnx',
    '/models/ch_PP-OCRv4_rec_infer.onnx',
    '/models/ppocr_keys_v1.txt',
  ];
  return Promise.allSettled(
    urls.map((url) => fetch(url, { cache: 'force-cache' }).then((res) => res.arrayBuffer())),
  ).then(() => {});
}

/** Text lines found in a photo (Blob). Runs one job at a time inside the Web Worker. */
export function readText(photo, { area, enhance = false } = {}) {
  const run = () => new Promise((resolve, reject) => {
    const id = ++nextId;
    const timer = setTimeout(() => {
      const reason = new Error('Reading the photo took too long.');
      worker?.terminate();
      worker = null;
      for (const { reject: fail } of waiting.values()) fail(reason);
      waiting.clear();
    }, TIMEOUT);
    const settle = (done) => (value) => { clearTimeout(timer); done(value); };
    waiting.set(id, { resolve: settle(resolve), reject: settle(reject) });
    getWorker().postMessage({ id, photo, area, enhance });
  });
  const result = queue.then(run);
  queue = result.catch(() => {});
  return result;
}
