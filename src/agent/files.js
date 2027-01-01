// Files the reader needs, and where the phone keeps them. localStorage holds only about 5 MB, so Cache Storage is used.
// The build gives each file a name that changes with its content, so a kept file never goes out of date.
import wasm from 'onnxruntime-web/ort-wasm-simd-threaded.wasm?url';
import careful from './models/careful.onnx?url';
import find from './models/find.onnx?url';
import quick from './models/quick.onnx?url';

export const FILES = { wasm, find, quick, careful };
/** Download sizes in bytes as a server compresses them. Only the progress bar uses these. */
export const SIZES = { wasm: 3_880_000, find: 850_000, quick: 1_050_000, careful: 3_500_000 };
// While developing, names do not change with content. Raise this number after changing a model.
const STORE = 'pingpharma-reader-1';

/** Private windows and full phones can refuse storage. The reader then works from the browser's normal cache. */
const store = () => (globalThis.caches ? caches.open(STORE).catch(() => null) : null);

export async function isKept(url) {
  return Boolean(await (await store())?.match(url));
}

export async function keep(url, blob) {
  await (await store())?.put(url, new Response(blob, { headers: { 'Content-Type': blob.type } })).catch(() => {});
}

/** Removes files of older versions. */
export async function tidy() {
  if (!globalThis.caches) return;
  const current = Object.values(FILES).map((url) => new URL(url, location.href).href);
  for (const name of await caches.keys()) if ((name.startsWith('pingpharma-reader-') || name.startsWith('dawalok-reader-') || name.startsWith('medshelf-reader-')) && name !== STORE) await caches.delete(name);
  const kept = await store();
  for (const request of (await kept?.keys()) ?? []) if (!current.includes(request.url)) await kept.delete(request);
}

/** A file from this phone, or from the server when it is not kept here. */
export async function openFile(url) {
  const res = (await (await store())?.match(url)) ?? (await fetch(url));
  // A site that answers every address with its home page also does so for a missing file.
  if (!res.ok || res.headers.get('Content-Type')?.includes('text/html')) throw new Error('The photo reader could not be downloaded.');
  return res;
}
