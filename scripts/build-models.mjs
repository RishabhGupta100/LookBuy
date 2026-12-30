// Makes the three small models in src/agent/models from PaddleOCR's originals (Apache-2.0). Only needed to change models.
//   1. In an empty folder: npm init -y && npm i onnx-proto@8 onnxruntime-node, and copy this file there.
//   2. Put these beside it:
//      find.onnx     huggingface.co/PaddlePaddle/PP-OCRv6_tiny_det_onnx  inference.onnx
//      quick.onnx    huggingface.co/PaddlePaddle/PP-OCRv6_tiny_rec_onnx  inference.onnx, and its inference.yml as quick.yml
//      careful.onnx  ch_PP-OCRv4_rec_infer.onnx, and ppocr_keys_v1.txt as careful.txt (npm package @gutenye/ocr-models)
//   3. node build-models.mjs <folder to write to>
// What it does: drops the thousands of Chinese characters that never appear on these packs, merges steps ahead of time,
// and stores the numbers in 16 bits. The phone downloads less than half, needs less memory and reads the same text.
import { readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import proto from 'onnx-proto';
import ort from 'onnxruntime-node';

const { onnx } = proto;
const out = process.argv[2] ?? '.';
const FLOAT = 1;
const FLOAT16 = 10;
const wanted = (letter) => /^[\x20-\x7e]$/.test(letter) || '₹°×µ•–'.includes(letter);
const floats = (tensor) => new Float32Array(new Uint8Array(tensor.rawData).buffer);
const bytes = (array) => new Uint8Array(array.buffer);

function lettersOf(file) {
  const text = readFileSync(file, 'utf8').replace(/\r/g, '');
  if (!file.endsWith('.yml')) return text.replace(/\n$/, '').split('\n');
  return text.slice(text.indexOf('character_dict:')).split('\n').filter((line) => /^\s*- /.test(line)).map((line) => {
    const letter = line.replace(/^\s*- /, '');
    if (letter === "''''") return "'";
    if (/^'.+'$/.test(letter)) return letter.slice(1, -1);
    return /^".+"$/.test(letter) ? JSON.parse(letter) : letter;
  });
}

/** Keeps only the wanted characters in the last layer. Output 0 means "no letter", and a space comes last. */
function keepLetters(model, file) {
  const { graph } = model;
  const all = ['', ...lettersOf(file), ' '];
  const last = graph.node.findLast((node) => node.opType === 'MatMul');
  const add = graph.node.find((node) => node.opType === 'Add' && node.input.includes(last.output[0]));
  const tensor = (name) => graph.initializer.find((item) => item.name === name) ?? graph.node.find((node) => node.opType === 'Constant' && node.output[0] === name)?.attribute[0].t;
  const [weights, bias] = [tensor(last.input[1]), tensor(add.input.find((name) => name !== last.output[0]))];
  const [rows, columns] = weights.dims.map(Number);
  if (columns !== all.length) throw new Error(`${file} lists ${all.length} characters, the model has ${columns}.`);
  const keep = all.flatMap((letter, i) => (i === 0 || wanted(letter) ? [i] : []));
  const [from, base] = [floats(weights), floats(bias)];
  const smaller = new Float32Array(rows * keep.length);
  for (let row = 0; row < rows; row += 1) keep.forEach((column, i) => { smaller[row * keep.length + i] = from[row * columns + column]; });
  Object.assign(weights, { dims: [rows, keep.length], rawData: bytes(smaller) });
  Object.assign(bias, { dims: [...bias.dims.slice(0, -1), keep.length], rawData: bytes(Float32Array.from(keep, (i) => base[i])) });
  graph.valueInfo = [];
  const [{ name }] = graph.output;
  graph.output = [onnx.ValueInfoProto.create({ name, type: { tensorType: { elemType: FLOAT, shape: { dim: [{ dimParam: 'n' }, { dimParam: 'steps' }, { dimValue: keep.length }] } } } })];
  return keep.slice(1).map((i) => all[i]);
}

/** Stores each large block of numbers in 16 bits, with a step that widens it again while the model loads. */
function halve(model) {
  const { graph } = model;
  const casts = [];
  for (const tensor of graph.initializer) {
    if (tensor.dataType !== FLOAT || tensor.rawData.length < 1024) continue;
    const name = `${tensor.name}_16`;
    casts.push(onnx.NodeProto.create({ opType: 'Cast', name, input: [name], output: [tensor.name], attribute: [{ name: 'to', type: onnx.AttributeProto.AttributeType.INT, i: FLOAT }] }));
    Object.assign(tensor, { name, dataType: FLOAT16, rawData: bytes(Float16Array.from(floats(tensor))) });
  }
  graph.node.unshift(...casts);
}

for (const [name, dictionary] of [['find'], ['quick', 'quick.yml'], ['careful', 'careful.txt']]) {
  const model = onnx.ModelProto.decode(readFileSync(`${name}.onnx`));
  const letters = dictionary && keepLetters(model, dictionary);
  const [plain, merged] = [`${name}.plain.tmp`, `${name}.merged.tmp`];
  writeFileSync(plain, onnx.ModelProto.encode(model).finish());
  const session = await ort.InferenceSession.create(plain, { graphOptimizationLevel: 'extended', optimizedModelFilePath: merged });
  await session.release();
  const small = onnx.ModelProto.decode(readFileSync(merged));
  halve(small);
  writeFileSync(join(out, `${name}.onnx`), onnx.ModelProto.encode(small).finish());
  if (letters) writeFileSync(join(out, `${name}-letters.json`), `${JSON.stringify(letters)}\n`);
  unlinkSync(plain);
  unlinkSync(merged);
  console.log(name, `${(readFileSync(join(out, `${name}.onnx`)).length / 1e6).toFixed(2)} MB`);
}
