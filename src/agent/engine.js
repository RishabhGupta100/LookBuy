// Finds and reads the text in a photo. Plain JavaScript around two small models, with no image library:
// the same code runs in the phone's browser (worker.js) and in Node (scripts/check-agent.js).
// The models are PaddleOCR's PP-OCRv6 tiny ones, cut down to the characters printed on packs. See scripts/build-models.mjs.
import { inReadingOrder } from './layout.js';

const IS_TEXT = 0.25;
const BOX_SCORE = 0.45;
const GROW = 1.5;
const MIN_SIDE = 3;
// Dates come first when there are too many.
const rank = (text) => (/\d/.test(text) ? 1 : 0) + (/\d\s*[/.\-r]\s*\d{2}|exp|mf[gd]|use\s*b|pkd/i.test(text) ? 2 : 0) - (text.length > 45 ? 2 : 0);
const LINE_HEIGHT = 48;
const MAX_LINE_WIDTH = 1600;
const MAX_LINES = 90;
const FIND = { mean: [0.406, 0.456, 0.485], std: [0.225, 0.224, 0.229] };
// Below this score a line is also read the other way up.
const DOUBTFUL = 0.88;
// The careful model is slower, so it only reads the lines that matter: dates, batch, price and the largest words.
const MATTERS = /\d\s*[/.\-]\s*\d|exp|mf[gd]|manuf|pkd|use\s*b|batch|b\.?\s*n|lot|best|month|year|m\.?\s*r\.?\s*p|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*[\s.\-']*\d|(?:\d\D?){4}|^\W*\d{2,3}$/i;
const CAREFUL_LINES = 10;
const BIG_LINES = 3;

// Labels that stand alone, with their values printed in a column beside them.
const DATE_LABEL = /^\W*(?:exp(?:iry|ires)?|mf[gd]|manufacturing|manufactured|pkd|use\s*(?:by|before))\W*(?:date|dt|on)?\W*$/i;
const EXPIRY_LABEL = /^\W*(?:exp|use)/i;
const VALUE_LABEL = /^\W*(?:b(?:atch)?\W*(?:no?)?|lot\W*(?:no?)?|m\W*r\W*p\W*(?:rs|₹)?)\W*$/i;
const DATE_VALUE = /(?<!\d)\d{1,2}\s*[/.\-]\s*(?:20)?\d{2}(?!\d)|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\W*\d{2}/i;
// What may be printed there: a date, a price or a code.
const VALUE = /^(?=(?:\D*\d){2})[A-Z0-9][A-Z0-9 ./:\-,']{2,18}$/i;
const ROW_SCALE = 32;
const MAX_ROWS = 8;
const OFF_PAPER = 0.1;

const WHOLE = { left: 0, right: 1, top: 0, bottom: 1 };

/** Grey, contrast stretched to the full range and lightly sharpened, which brings out worn or embossed print. */
function enhance({ data, width, height }, area) {
  const out = new Uint8ClampedArray(area.width * area.height * 4);
  const grey = new Uint8Array(area.width * area.height);
  const counts = new Uint32Array(256);
  for (let y = 0, i = 0; y < area.height; y += 1) {
    let p = ((y + area.top) * width + area.left) * 4;
    for (let x = 0; x < area.width; x += 1, i += 1, p += 4) {
      const value = (data[p] * 77 + data[p + 1] * 150 + data[p + 2] * 29) >> 8;
      grey[i] = value;
      counts[value] += 1;
    }
  }
  const level = (share) => {
    let seen = 0;
    for (let v = 0; v < 256; v += 1) if ((seen += counts[v]) >= share * grey.length) return v;
    return 255;
  };
  const [low, high] = [level(0.01), level(0.99)];
  const stretch = Float32Array.from({ length: 256 }, (_, v) => Math.min(255, Math.max(0, ((v - low) * 255) / Math.max(1, high - low))));
  const w = area.width;
  for (let y = 0, i = 0; y < area.height; y += 1) {
    const [up, down] = [y ? -w : 0, y < area.height - 1 ? w : 0];
    for (let x = 0; x < w; x += 1, i += 1) {
      const here = stretch[grey[i]];
      const around = (stretch[grey[i - (x ? 1 : 0)]] + stretch[grey[i + (x < w - 1 ? 1 : 0)]] + stretch[grey[i + up]] + stretch[grey[i + down]]) / 4;
      const value = here + 0.55 * (here - around);
      out[i * 4] = out[i * 4 + 1] = out[i * 4 + 2] = value;
    }
  }
  return { data: out, width: w, height: area.height };
}

/** The part of the image, resized and laid out the way the finding model wants it. Averages pixels when shrinking. */
function toFinderInput({ data, width: stride }, area, width, height) {
  const size = width * height;
  const input = new Float32Array(size * 3);
  const [sx, sy] = [area.width / width, area.height / height];
  const steps = Math.min(3, Math.max(1, Math.round(Math.max(sx, sy))));
  const scale = FIND.std.map((std) => 1 / (255 * std * steps * steps));
  const shift = FIND.mean.map((mean, c) => mean / FIND.std[c]);
  const right = area.left + area.width - 1;
  const bottom = area.top + area.height - 1;
  // Where each sample falls is the same for every row, so it is worked out once.
  const xs = new Int32Array(width * steps);
  const xf = new Float32Array(width * steps);
  for (let i = 0; i < xs.length; i += 1) {
    const x = Math.min(right, Math.max(area.left, area.left + ((i + 0.5) / steps) * sx - 0.5));
    xs[i] = Math.min(right - 1, Math.floor(x));
    xf[i] = x - xs[i];
  }
  for (let y = 0; y < height; y += 1) {
    for (let j = 0; j < steps; j += 1) {
      const fy = Math.min(bottom, Math.max(area.top, area.top + (y + (j + 0.5) / steps) * sy - 0.5));
      const y0 = Math.min(bottom - 1, Math.floor(fy));
      const ty = fy - y0;
      const row = y0 * stride;
      for (let x = 0; x < width; x += 1) {
        const at = y * width + x;
        for (let i = 0; i < steps; i += 1) {
          const n = x * steps + i;
          const p = (row + xs[n]) * 4;
          const q = p + stride * 4;
          const tx = xf[n];
          const [a, b, c, d] = [(1 - tx) * (1 - ty), tx * (1 - ty), (1 - tx) * ty, tx * ty];
          input[at] += data[p + 2] * a + data[p + 6] * b + data[q + 2] * c + data[q + 6] * d;
          input[size + at] += data[p + 1] * a + data[p + 5] * b + data[q + 1] * c + data[q + 5] * d;
          input[2 * size + at] += data[p] * a + data[p + 4] * b + data[q] * c + data[q + 4] * d;
        }
      }
    }
  }
  for (let c = 0; c < 3; c += 1) for (let i = c * size; i < (c + 1) * size; i += 1) input[i] = input[i] * scale[c] - shift[c];
  return input;
}

/** The smallest rectangle, at any angle, around the points: { x, y, w, h, angle }. */
function smallestRectangle(points) {
  const sorted = points.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const chain = (list) => {
    const hull = [];
    for (const point of list) {
      while (hull.length > 1 && cross(hull.at(-2), hull.at(-1), point) <= 0) hull.pop();
      hull.push(point);
    }
    hull.pop();
    return hull;
  };
  const hull = [...chain(sorted), ...chain([...sorted].reverse())];
  let best = null;
  for (let i = 0; i < hull.length; i += 1) {
    const [a, b] = [hull[i], hull[(i + 1) % hull.length]];
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (!length) continue;
    const [ux, uy] = [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
    let [minU, maxU, minV, maxV] = [Infinity, -Infinity, Infinity, -Infinity];
    for (const [x, y] of hull) {
      const [u, v] = [x * ux + y * uy, y * ux - x * uy];
      minU = Math.min(minU, u); maxU = Math.max(maxU, u); minV = Math.min(minV, v); maxV = Math.max(maxV, v);
    }
    const [w, h] = [maxU - minU, maxV - minV];
    if (!best || w * h < best.w * best.h) {
      const [u, v] = [(minU + maxU) / 2, (minV + maxV) / 2];
      best = { x: u * ux - v * uy, y: u * uy + v * ux, w, h, ux, uy };
    }
  }
  return best;
}

/** Turns the map of "how likely is this pixel text" into one box per line of text. */
function findBoxes(odds, width, height) {
  const seen = new Uint8Array(width * height);
  const stack = new Int32Array(width * height);
  const boxes = [];
  for (let start = 0; start < odds.length; start += 1) {
    if (seen[start] || odds[start] <= IS_TEXT) continue;
    let top = 0;
    let count = 0;
    let sum = 0;
    // Only the leftmost and rightmost pixel of each row can be a corner.
    const rows = new Map();
    stack[top++] = start;
    seen[start] = 1;
    while (top) {
      const at = stack[--top];
      const y = (at / width) | 0;
      const x = at - y * width;
      count += 1;
      sum += odds[at];
      const row = rows.get(y);
      if (!row) rows.set(y, [x, x]);
      else if (x < row[0]) row[0] = x;
      else if (x > row[1]) row[1] = x;
      for (let dy = -1; dy <= 1; dy += 1) {
        if (y + dy < 0 || y + dy >= height) continue;
        for (let dx = -1; dx <= 1; dx += 1) {
          if (x + dx < 0 || x + dx >= width) continue;
          const next = at + dy * width + dx;
          if (!seen[next] && odds[next] > IS_TEXT) {
            seen[next] = 1;
            stack[top++] = next;
          }
        }
      }
    }
    if (count < 8 || sum / count < BOX_SCORE) continue;
    const box = smallestRectangle([...rows].flatMap(([y, [a, b]]) => [[a, y], [b, y]]));
    if (!box || Math.min(box.w, box.h) < MIN_SIDE) continue;
    // The model marks the middle of the letters, so the box is grown to hold all of them.
    const grow = (box.w * box.h * GROW) / (2 * (box.w + box.h));
    boxes.push({ ...box, w: box.w + 2 * grow, h: box.h + 2 * grow });
  }
  return boxes;
}

/** Lays the box along its text: ux, uy point the way the text runs, either to the right or down the photo. */
function alongText({ x, y, w, h, ux, uy }) {
  const flat = Math.abs(ux) >= Math.abs(uy);
  const [across, down] = flat ? [w, h] : [h, w];
  // Tall and narrow means the text was printed sideways. Anything else is read from left to right.
  const sideways = down >= 1.5 * across;
  if (sideways === flat) [ux, uy] = [-uy, ux];
  if (sideways ? uy < 0 : ux < 0) [ux, uy] = [-ux, -uy];
  return { x, y, ux, uy, length: sideways ? down : across, thick: sideways ? across : down };
}

/** Cuts one line straight out of the image, already turned, resized and laid out for the reading model. */
function toReaderInput({ data, width, height }, { x, y, ux, uy, length: tight, thick }, flipped, room) {
  // The finder sometimes stops short of the last digit.
  const length = tight + room * thick;
  const outWidth = Math.min(MAX_LINE_WIDTH, Math.max(16, Math.round((length * LINE_HEIGHT) / thick)));
  const size = outWidth * LINE_HEIGHT;
  const input = new Float32Array(size * 3);
  const sign = flipped ? -1 : 1;
  const [ax, ay] = [(sign * ux * length) / outWidth, (sign * uy * length) / outWidth];
  const [bx, by] = [(-sign * uy * thick) / LINE_HEIGHT, (sign * ux * thick) / LINE_HEIGHT];
  const steps = Math.min(3, Math.max(1, Math.round(thick / LINE_HEIGHT)));
  const scale = 2 / (255 * steps * steps);
  for (let row = 0, at = 0; row < LINE_HEIGHT; row += 1) {
    for (let col = 0; col < outWidth; col += 1, at += 1) {
      let [r, g, b] = [0, 0, 0];
      for (let j = 0; j < steps; j += 1) {
        for (let i = 0; i < steps; i += 1) {
          const u = col + (i + 0.5) / steps - outWidth / 2;
          const v = row + (j + 0.5) / steps - LINE_HEIGHT / 2;
          const px = Math.min(width - 1.001, Math.max(0, x + u * ax + v * bx));
          const py = Math.min(height - 1.001, Math.max(0, y + u * ay + v * by));
          const [x0, y0] = [px | 0, py | 0];
          const [tx, ty] = [px - x0, py - y0];
          const p = (y0 * width + x0) * 4;
          const q = p + width * 4;
          const k0 = (1 - tx) * (1 - ty);
          const k1 = tx * (1 - ty);
          const k2 = (1 - tx) * ty;
          const k3 = tx * ty;
          r += data[p] * k0 + data[p + 4] * k1 + data[q] * k2 + data[q + 4] * k3;
          g += data[p + 1] * k0 + data[p + 5] * k1 + data[q + 1] * k2 + data[q + 5] * k3;
          b += data[p + 2] * k0 + data[p + 6] * k1 + data[q + 2] * k2 + data[q + 6] * k3;
        }
      }
      input[at] = b * scale - 1;
      input[size + at] = g * scale - 1;
      input[2 * size + at] = r * scale - 1;
    }
  }
  return { input, width: outWidth };
}

/** A rectangle at any angle, cut out straight and in grey. u runs along the text and v down the pack, in photo pixels. */
function cutOut({ data, width, height }, { x, y, ux, uy, length, thick }, scale) {
  const w = Math.max(16, Math.round(length * scale));
  const h = Math.max(16, Math.round(thick * scale));
  const grey = new Float32Array(w * h);
  for (let row = 0, at = 0; row < h; row += 1) {
    for (let col = 0; col < w; col += 1, at += 1) {
      const u = (col + 0.5) / scale - length / 2;
      const v = (row + 0.5) / scale - thick / 2;
      const px = Math.min(width - 1.001, Math.max(0, x + u * ux - v * uy));
      const py = Math.min(height - 1.001, Math.max(0, y + u * uy + v * ux));
      const [x0, y0] = [px | 0, py | 0];
      const [tx, ty] = [px - x0, py - y0];
      const p = (y0 * width + x0) * 4;
      const q = p + width * 4;
      const light = (i) => data[i] * 0.3 + data[i + 1] * 0.59 + data[i + 2] * 0.11;
      grey[at] = (light(p) * (1 - tx) + light(p + 4) * tx) * (1 - ty) + (light(q) * (1 - tx) + light(q + 4) * tx) * ty;
    }
  }
  return { grey, w, h };
}

/** Each pixel becomes the average of the square around it. */
function average({ grey, w, h }, reach) {
  const pass = (from, count, length, step, next) => {
    const to = new Float32Array(from.length);
    for (let n = 0; n < count; n += 1) {
      const start = n * next;
      const value = (i) => from[start + Math.min(length - 1, Math.max(0, i)) * step];
      let sum = 0;
      for (let i = -reach; i <= reach; i += 1) sum += value(i);
      for (let i = 0; i < length; i += 1) {
        to[start + i * step] = sum / (2 * reach + 1);
        sum += value(i + reach + 1) - value(i - reach);
      }
    }
    return to;
  };
  return pass(pass(grey, h, w, 1, w), w, h, w, 1);
}

/** Rows of print in a cut-out, found by adding up the ink in each row: [{ top, bottom, left, right, slope }]. Works when rows nearly touch or are made of dots. */
function findRows(cut) {
  const { grey, w, h } = cut;
  const near = average(cut, 1);
  const paper = average(cut, ROW_SCALE / 2);
  // Past the edge of the pack is not paper, and that edge is stronger than any print.
  const usual = Float32Array.from(paper).sort()[paper.length >> 1];
  const isPaper = (i) => Math.abs(paper[i] - usual) < OFF_PAPER * Math.max(usual, 60);
  const ink = Float32Array.from(grey, (_, i) => (isPaper(i) ? paper[i] - near[i] : 0));
  const strengths = Float32Array.from(ink, Math.abs).filter((_, i) => isPaper(i)).sort();
  const least = Math.max(4, strengths[Math.floor(strengths.length * 0.985)] * 0.45);
  const dark = ink.reduce((sum, value) => sum + (value > least ? 1 : value < -least ? -1 : 0), 0) >= 0 ? 1 : -1;
  const dots = [];
  for (let i = 0; i < ink.length; i += 1) if (ink[i] * dark > least) dots.push([i % w, (i / w) | 0]);
  if (dots.length < 20) return [];
  // The print is often a little askew to the labels. At the right slope the rows stand out most.
  let best = null;
  for (let slope = -0.06; slope <= 0.0601; slope += 0.01) {
    const sums = new Float32Array(h);
    for (const [x, y] of dots) {
      const row = Math.round(y - slope * (x - w / 2));
      if (row >= 0 && row < h) sums[row] += 1;
    }
    const contrast = sums.reduce((sum, value) => sum + value * value, 0) - 1e-3 * Math.abs(slope);
    if (!best || contrast > best.contrast) best = { slope, sums, contrast };
  }
  const { slope, sums } = best;
  const smooth = sums.map((value, i) => (value * 2 + (sums[i - 1] ?? 0) + (sums[i + 1] ?? 0)) / 4);
  const rows = [];
  const split = (from, to, floor) => {
    for (let y = from; y < to; y += 1) {
      if (smooth[y] <= floor) continue;
      let end = y;
      while (end < to && smooth[end] > floor) end += 1;
      // Higher than one line of print: two rows that touch. Cut where there is least ink.
      if (end - y > ROW_SCALE * 1.5 && floor < 40) split(y, end, floor * 1.5 + 1);
      else if (end - y >= ROW_SCALE * 0.3) rows.push({ top: y, bottom: end });
      y = end;
    }
  };
  split(0, h, 1);
  return rows.map(({ top, bottom }) => {
    const columns = new Uint8Array(w);
    for (const [x, y] of dots) {
      const row = y - slope * (x - w / 2);
      if (row >= top && row < bottom) columns[x] += 1;
    }
    // The longest run of print without a wide gap.
    let [run, longest] = [null, null];
    for (let x = 0; x < w; x += 1) {
      if (!columns[x]) continue;
      if (run && x - run.right < ROW_SCALE * 1.2) run.right = x;
      else run = { left: x, right: x };
      if (!longest || run.right - run.left > longest.right - longest.left) longest = { ...run };
    }
    return { top, bottom, ...longest, slope };
  }).filter(({ left, right }) => right - left > ROW_SCALE);
}

/** ort: an onnxruntime build. finder, reader, careful: its sessions. The letters say what each output of a reader stands for. */
export function createEngine({ ort, finder, reader, letters, careful, carefulLetters }) {
  async function run(session, input, height, width) {
    const tensor = new ort.Tensor('float32', input, [1, 3, height, width]);
    const output = await session.run({ [session.inputNames[0]]: tensor });
    const result = output[session.outputNames[0]];
    tensor.dispose();
    return result;
  }

  async function readLine(image, line, flipped, isCareful = false) {
    const { input, width } = toReaderInput(image, line, flipped, isCareful ? 0.4 : 0.2);
    const result = await run(isCareful ? careful : reader, input, LINE_HEIGHT, width);
    const signs = isCareful ? carefulLetters : letters;
    const { data: odds, dims: [, steps, count] } = result;
    let [text, sum, seen, last] = ['', 0, 0, 0];
    for (let step = 0; step < steps; step += 1) {
      const from = step * count;
      let best = 0;
      for (let c = 1; c < count; c += 1) if (odds[from + c] > odds[from + best]) best = c;
      if (best && best !== last) {
        text += signs[best - 1];
        sum += odds[from + best];
        seen += 1;
      }
      last = best;
    }
    result.dispose();
    return { text: text.trim(), score: seen ? sum / seen : 0 };
  }

  const worth = ({ text, score }) => score * Math.min(text.length, 20);

  /** Reads lines that run the same way. A few long ones show which way up the pack is, so the rest are read once. */
  async function readGroup(image, lines) {
    lines.sort((a, b) => b.length / b.thick - a.length / a.thick);
    const none = { text: '', score: 0 };
    let lead = 0;
    for (const [n, line] of lines.entries()) {
      if (n < 3 || Math.abs(lead) < 12) {
        line.ways = [await readLine(image, line, false), await readLine(image, line, true)];
        lead += worth(line.ways[0]) - worth(line.ways[1]);
        continue;
      }
      const flipped = lead < 0;
      const usual = await readLine(image, line, flipped);
      const other = usual.score < DOUBTFUL && usual.text.length > 3 ? await readLine(image, line, !flipped) : none;
      line.ways = flipped ? [other, usual] : [usual, other];
    }
  }

  /** Reads the lines that matter again with the careful model. */
  async function readAgain(image, lines) {
    const all = lines.map((line) => {
      const flipped = worth(line.ways[1]) > worth(line.ways[0]);
      return { line, flipped, quick: line.ways[flipped ? 1 : 0] };
    });
    const words = all.filter(({ quick }) => quick.score > 0.6 && /[a-z]{4}/i.test(quick.text)).sort((a, b) => b.line.thick - a.line.thick).slice(0, BIG_LINES);
    const facts = all.filter(({ quick }) => quick.score > 0.4 && MATTERS.test(quick.text)).sort((a, b) => rank(b.quick.text) - rank(a.quick.text)).slice(0, CAREFUL_LINES);
    for (const { line, flipped, quick } of new Set([...facts, ...words])) {
      const again = await readLine(image, line, flipped, true);
      if (again.score < 0.6 || again.score < quick.score - 0.2) continue;
      line.again = flipped ? [{ text: '', score: 0 }, again] : [again, { text: '', score: 0 }];
    }
  }

  /**
   * Values printed by another machine than the labels: thin dots, in rows so close that the finder sees none of them.
   * When a label for the expiry date has no date, this cuts the space beside the labels into rows and reads each one.
   */
  async function readBeside(image, lines) {
    const read = lines.map((line) => {
      const flipped = worth(line.ways[1]) > worth(line.ways[0]);
      const sign = flipped ? -1 : 1;
      return { ...line, ...(line.again ?? line.ways)[flipped ? 1 : 0], ux: line.ux * sign, uy: line.uy * sign };
    });
    const dates = read.filter(({ text, score }) => score > 0.6 && DATE_LABEL.test(text));
    const expiry = dates.find(({ text }) => EXPIRY_LABEL.test(text));
    if (!expiry || read.filter(({ text }) => DATE_VALUE.test(text)).length >= dates.length) return [];

    const { ux, uy, thick } = expiry;
    const place = (line) => [(line.x - expiry.x) * ux + (line.y - expiry.y) * uy, (line.y - expiry.y) * ux - (line.x - expiry.x) * uy];
    const labels = read.filter((line) => {
      const [u, v] = place(line);
      return line.ux * ux + line.uy * uy > 0.9 && (DATE_LABEL.test(line.text) || VALUE_LABEL.test(line.text)) && Math.abs(v) < 9 * thick && Math.abs(u) < expiry.length + line.length;
    });
    const from = Math.max(...labels.map((line) => place(line)[0] + line.length / 2)) + 0.2 * thick;
    const top = Math.min(...labels.map((line) => place(line)[1])) - 1.3 * thick;
    const bottom = Math.max(...labels.map((line) => place(line)[1])) + 1.3 * thick;
    // As far as the edge of the photo.
    let to = from;
    while (to < from + 16 * thick) {
      const [x, y] = [expiry.x + to * ux, expiry.y + to * uy];
      if (x < 0 || y < 0 || x >= image.width || y >= image.height) break;
      to += thick / 4;
    }
    if (to - from < 2 * thick) return [];
    const [u, v] = [(from + to) / 2, (top + bottom) / 2];
    const area = { x: expiry.x + u * ux - v * uy, y: expiry.y + u * uy + v * ux, ux, uy, length: to - from, thick: bottom - top };

    const scale = ROW_SCALE / thick;
    const cut = cutOut(image, area, scale);
    const rows = findRows(cut).slice(0, MAX_ROWS);
    if (!rows.length) return [];
    // A softer copy, in which the dots run together.
    const soft = cutOut(image, area, 1);
    const joined = average({ ...soft, grey: average(soft, Math.max(1, Math.round(thick / 22))) }, Math.max(1, Math.round(thick / 22)));
    const softImage = { data: new Uint8ClampedArray(joined.length * 4), width: soft.w, height: soft.h };
    joined.forEach((value, i) => softImage.data.fill(value, i * 4, i * 4 + 3));

    const found = [];
    for (const row of rows) {
      const middle = (row.left + row.right) / 2;
      const tall = (row.bottom - row.top) / scale;
      const size = Math.hypot(1, row.slope);
      const along = [1 / size, row.slope / size];
      // Inside the cut-out, in photo pixels.
      const cx = middle / scale;
      const cy = ((row.top + row.bottom) / 2 + row.slope * (middle - cut.w / 2)) / scale;
      const line = { length: (row.right - row.left) / scale + 0.5 * tall, thick: tall * 1.25 };
      const [du, dv] = [cx - area.length / 2, cy - area.thick / 2];
      const onPhoto = { ...line, x: area.x + du * ux - dv * uy, y: area.y + du * uy + dv * ux, ux: along[0] * ux - along[1] * uy, uy: along[0] * uy + along[1] * ux };
      const quick = await readLine(image, onPhoto, false);
      const second = await readLine(softImage, { ...line, x: cx, y: cy, ux: along[0], uy: along[1] }, false, true);
      const fits = ({ text, score }) => score > 0.6 && VALUE.test(text);
      if (!fits(quick) && !fits(second)) continue;
      const none = { text: '', score: 0 };
      // The careful model is better at dotted digits, the quick one at dotted letters: "TT-578", not "11-578".
      const careful = fits(second) && (DATE_VALUE.test(second.text) || !fits(quick) || quick.score < 0.8) ? second : quick;
      found.push({ ...onPhoto, ways: [fits(quick) ? quick : none, none], again: [careful, none] });
    }
    // Scraps of the same print that the finder did see would only be in the way.
    const covered = (line) => found.some((row) => {
      const [dx, dy] = [line.x - row.x, line.y - row.y];
      return Math.abs(dx * row.ux + dy * row.uy) < row.length / 2 + row.thick && Math.abs(dy * row.ux - dx * row.uy) < row.thick * 0.6;
    });
    if (found.some(({ again }) => DATE_VALUE.test(again[0].text))) for (let i = lines.length - 1; i >= 0; i -= 1) if (covered(lines[i])) lines.splice(i, 1);
    return found;
  }

  /** The lines of text in the image, read twice: `best` holds the careful readings, `quick` only the fast ones. area: the part to look at, from 0 to 1. side: how large the finding model sees it. */
  return async function readImage(image, { area = WHOLE, enhance: sharpen = false, side = 736 } = {}) {
    const left = Math.min(image.width - 16, Math.floor(area.left * image.width));
    const top = Math.min(image.height - 16, Math.floor(area.top * image.height));
    const part = {
      left, top,
      width: Math.min(image.width - left, Math.max(16, Math.ceil(area.right * image.width) - left)),
      height: Math.min(image.height - top, Math.max(16, Math.ceil(area.bottom * image.height) - top)),
    };
    const source = sharpen ? enhance(image, part) : image;
    const [offsetX, offsetY] = sharpen ? [0, 0] : [left, top];
    const zoom = Math.min(2, side / Math.max(part.width, part.height));
    const width = Math.max(32, Math.round((part.width * zoom) / 32) * 32);
    const height = Math.max(32, Math.round((part.height * zoom) / 32) * 32);

    const result = await run(finder, toFinderInput(source, { ...part, left: offsetX, top: offsetY }, width, height), height, width);
    const boxes = findBoxes(result.data, width, height);
    result.dispose();

    const [sx, sy] = [part.width / width, part.height / height];
    const lines = boxes
      .map(({ x, y, w, h, ux, uy }) => alongText({
        // The two scales differ by a few percent at most, because sides are rounded to 32.
        x: (x + 0.5) * sx + offsetX, y: (y + 0.5) * sy + offsetY, ux, uy,
        w: w * Math.hypot(ux * sx, uy * sy), h: h * Math.hypot(uy * sx, ux * sy),
      }))
      .filter(({ length, thick }) => thick >= 7 && length >= 7)
      .sort((a, b) => b.length * b.thick - a.length * a.thick)
      .slice(0, MAX_LINES);
    await readGroup(source, lines.filter(({ ux, uy }) => Math.abs(ux) >= Math.abs(uy)));
    await readGroup(source, lines.filter(({ ux, uy }) => Math.abs(ux) < Math.abs(uy)));

    await readAgain(source, lines);
    lines.push(...await readBeside(source, lines));

    const found = lines.map(({ x, y, ux, uy, length, thick, ways, again }) => {
      const [cx, cy] = [x - offsetX, y - offsetY];
      const [lx, ly, tx, ty] = [(ux * length) / 2, (uy * length) / 2, (-uy * thick) / 2, (ux * thick) / 2];
      return { points: [[cx - lx - tx, cy - ly - ty], [cx + lx - tx, cy + ly - ty], [cx + lx + tx, cy + ly + ty], [cx - lx + tx, cy - ly + ty]], along: [ux, uy], ways, again };
    });
    const place = (value, from, whole) => Math.min(1, Math.max(0, (value + from) / whole));
    const inOrder = (pieces) => inReadingOrder(pieces, { height: part.height }).map((line) => ({
      ...line,
      box: {
        left: place(line.box.left, left, image.width), right: place(line.box.right, left, image.width),
        top: place(line.box.top, top, image.height), bottom: place(line.box.bottom, top, image.height),
      },
    }));
    return { quick: inOrder(found), best: inOrder(found.map(({ again, ...piece }) => (again ? { ...piece, ways: again } : piece))) };
  };
}
