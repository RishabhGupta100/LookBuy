import assert from 'node:assert/strict';
import { test } from 'node:test';
import { samples } from './agent-samples.js';
import { readPack } from '../scripts/node-reader.js';
import { look } from '../src/agent/look.js';

const lines = (...texts) => texts.map((text, i) => ({ text, score: 0.98, height: i ? 0.05 : 0.1, turn: 0, y: i * 0.12, x: [0, 1], box: { left: 0, right: 1, top: i * 0.1, bottom: i * 0.1 + 0.1 } }));

test('looks closer only when the two models disagree', async () => {
  const pack = (expiry) => lines('CROZIN 650', 'Tablets', 'MFG 03/2026', expiry);
  const count = async (best, quick) => {
    let reads = 0;
    const looks = await look('photo', async () => { reads += 1; return { best: pack(best), quick: pack(quick) }; });
    return [reads, looks.length];
  };
  assert.deepEqual(await count('EXP 08/2028', 'EXP 08/2028'), [1, 2]);
  assert.deepEqual(await count('EXP 08/2028', 'EXP 03/2028'), [2, 3]);
  assert.deepEqual(await count('', ''), [2, 3]);
});

test('reads drawn packs with the real model', async () => {
  for (const { id, photo, want } of samples) {
    const { sure, fields } = await readPack([await photo()]);
    if (want.none) {
      assert.equal(sure, false, id);
      continue;
    }
    assert.match(fields.name, want.name, id);
    if (want.expiry) assert.equal(fields.expiryDate, want.expiry, id);
    assert.equal(fields.manufactureDate, want.made, id);
    assert.equal(fields.batchNo, want.batch ?? '', id);
    if (want.mrp) assert.equal(fields.mrp, want.mrp, id);
    if (want.check !== null) assert.equal(sure, !want.check, id);
  }
});
