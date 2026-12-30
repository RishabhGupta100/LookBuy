// Downloads the photo reader once, in the background, and keeps it on the phone.
import { FILES, isKept, keep, openFile, SIZES, tidy } from './files.js';

const total = Object.values(SIZES).reduce((sum, size) => sum + size, 0);
let progress = 0;
let running = null;
const report = (value) => { progress = value; };

/** From 0 to 1. */
export const getProgress = () => progress;

async function downloadAll() {
  let done = 0;
  for (const [name, url] of Object.entries(FILES)) {
    if (!(await isKept(url))) {
      const res = await openFile(url);
      const type = name === 'wasm' ? 'application/wasm' : 'application/octet-stream';
      // Browsers count bytes after unpacking, so the size of a compressed file is worked out from its share.
      const size = Number(res.headers.get('Content-Length')) || SIZES[name];
      const unpacked = res.headers.get('Content-Encoding') || !res.headers.get('Content-Length') ? size * (name === 'wasm' ? 3.83 : 1.1) : size;
      const parts = [];
      let got = 0;
      const reader = res.body.getReader();
      for (let part = await reader.read(); !part.done; part = await reader.read()) {
        parts.push(part.value);
        got += part.value.length;
        report(Math.min(0.99, (done + SIZES[name] * Math.min(1, got / unpacked)) / total));
      }
      await keep(url, new Blob(parts, { type }));
    }
    done += SIZES[name];
    report(Math.min(0.99, done / total));
  }
  report(1);
  tidy().catch(() => {});
}

/** Safe to call often: there is one download at a time, and what is already on the phone is not downloaded again. */
export function download() {
  running ??= downloadAll().catch((error) => {
    running = null; // The next call tries again, starting after the files that are complete.
    throw error;
  });
  return running;
}
