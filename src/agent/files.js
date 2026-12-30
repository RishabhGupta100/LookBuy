// Files the reader needs. The build gives each a name that changes with its content, so phones can keep them for good.
import wasm from 'onnxruntime-web/ort-wasm-simd-threaded.wasm?url';
import careful from './models/careful.onnx?url';
import find from './models/find.onnx?url';
import quick from './models/quick.onnx?url';

export const FILES = { wasm, find, quick, careful };
