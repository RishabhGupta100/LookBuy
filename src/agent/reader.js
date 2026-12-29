// Browser Web Worker wrapper for MedShelf's OCR agent.
const TIMEOUT = 120_000;
const JOBS_PER_THREAD = 30;
let worker = null;
let nextId = 0;
let jobs = 0;
let queue = Promise.resolve();
const waiting = new Map();

function stop(reason) {
  worker?.terminate();
  worker = null;
  for (const { reject } of waiting.values()) reject(reason);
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
    if (worker === started) stop(new Error(event.message || 'The reader worker failed.'));
  };
  worker = started;
  return started;
}

/** Preloads the WASM runtime and OCR models while the user picks a photo. */
export function warmupAgent() {
  const id = ++nextId;
  return new Promise((resolve) => {
    const timer = setTimeout(() => { waiting.delete(id); resolve(); }, TIMEOUT);
    waiting.set(id, { resolve: () => { clearTimeout(timer); resolve(); }, reject: () => { clearTimeout(timer); resolve(); } });
    try { getWorker().postMessage({ id, warmup: true }); } catch { clearTimeout(timer); waiting.delete(id); resolve(); }
  });
}

/** Text lines found in a photo (Blob). Runs one job at a time inside the Web Worker. */
export function readText(photo, { area, enhance = false } = {}) {
  const run = () => new Promise((resolve, reject) => {
    if (++jobs > JOBS_PER_THREAD) {
      stop(new Error('The reader was restarted.'));
      jobs = 1;
    }
    const id = ++nextId;
    const timer = setTimeout(() => stop(new Error('Reading the photo took too long.')), TIMEOUT);
    const settle = (done) => (value) => { clearTimeout(timer); done(value); };
    waiting.set(id, { resolve: settle(resolve), reject: settle(reject) });
    getWorker().postMessage({ id, photo, area, enhance });
  });
  const result = queue.then(run);
  queue = result.catch(() => {});
  return result;
}
