// Talks to the worker that reads photos. One photo at a time, and the worker is closed afterwards to give its memory back.
import { download } from './download.js';

const TIMEOUT = 90_000;
const LONG_SIDE = 1600;
let worker = null;
let nextId = 0;
let queue = Promise.resolve();
let waiting = null;
let oneThread = false;

/** Several cores read about twice as fast. Browsers allow it only with the COOP and COEP headers (vercel.json). */
function threads() {
  if (oneThread || !globalThis.crossOriginIsolated) return 1;
  const most = (navigator.deviceMemory ?? 4) <= 2 ? 2 : 4;
  return Math.max(1, Math.min(most, Math.floor((navigator.hardwareConcurrency || 2) / 2)));
}

/** Closes the worker, which gives all its memory back to the phone at once. */
export function releaseWorker(reason = new Error('Reading was stopped.')) {
  worker?.terminate();
  worker = null;
  waiting?.reject(reason);
  waiting = null;
}

function ask(message, transfer) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => releaseWorker(new Error('Reading the photo took too long.')), TIMEOUT);
    const settle = (done) => (value) => { clearTimeout(timer); waiting = null; done(value); };
    waiting = { id: message.id, resolve: settle(resolve), reject: settle(reject) };
    if (!worker) {
      worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
      worker.onmessage = ({ data: { id, looks, error } }) => {
        if (waiting?.id !== id) return;
        if (error) waiting.reject(Object.assign(new Error(error), { inWorker: true }));
        else waiting.resolve(looks);
      };
      worker.onerror = (event) => waiting?.reject(Object.assign(new Error(event.message || 'The photo reader stopped.'), { inWorker: true }));
    }
    worker.postMessage(message, transfer);
  });
}

/** The photo's pixels. Photos were already made small when they were added, so this is at most about 8 MB. */
async function pixelsOf(blob) {
  const url = URL.createObjectURL(blob);
  try {
    const picture = new Image();
    picture.src = url;
    await picture.decode();
    const scale = Math.min(1, LONG_SIDE / Math.max(picture.naturalWidth, picture.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(32, Math.round(picture.naturalWidth * scale));
    canvas.height = Math.max(32, Math.round(picture.naturalHeight * scale));
    const context = canvas.getContext('2d', { willReadFrequently: true });
    context.drawImage(picture, 0, 0, canvas.width, canvas.height);
    const { data, width, height } = context.getImageData(0, 0, canvas.width, canvas.height);
    canvas.width = 0; // Safari keeps the memory of a canvas until it is made empty.
    return { data, width, height };
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** The looks at one photo: lists of the lines of text found. wanted() is asked again when the photo's turn comes. */
export function readPhoto(blob, wanted = () => true) {
  const attempt = async () => {
    const image = await pixelsOf(blob);
    if (!wanted()) throw new Error('Reading was stopped.'); // No worker may start after the page is left.
    return ask({ id: ++nextId, threads: threads(), image }, [image.data.buffer]);
  };
  const result = queue.then(async () => {
    if (!wanted()) throw new Error('Reading was stopped.');
    await download();
    try {
      return await attempt();
    } catch (error) {
      if (!error.inWorker) throw error;
      // Usually too little memory. A fresh worker on one core needs the least.
      releaseWorker();
      oneThread = true;
      return attempt();
    }
  });
  queue = result.catch(() => {});
  return result;
}

/** Starts the reader while the user is still taking the photo. Skipped on phones with little memory. */
export function prepare(wanted) {
  const { deviceMemory } = navigator;
  if (!(deviceMemory >= 4)) return;
  queue = queue.then(async () => {
    await download();
    if (wanted() && !worker) await ask({ id: ++nextId, threads: threads() }, []);
  }).catch(() => {}); // The photo itself tries again.
}
