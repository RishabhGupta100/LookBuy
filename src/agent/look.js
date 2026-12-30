// Decides how closely to look at a photo, and what the lines found in it add up to.
import { findName, namesMatch, parsePack } from './parse.js';

const DATE_AREA = /exp|mf[gd]|manufactur|pkd|use\s*by|batch|b\.?\s*no|\d{1,2}[/.-](?:20)?\d{2}(?!\d)/i;

/** The part of the photo that holds these lines, with some room around it. */
function around(lines, room) {
  const edge = (side, pick) => pick(...lines.map((line) => line.box[side]));
  return {
    left: Math.max(0, edge('left', Math.min) - room), right: Math.min(1, edge('right', Math.max) + room),
    top: Math.max(0, edge('top', Math.min) - room), bottom: Math.min(1, edge('bottom', Math.max) + room),
  };
}

/**
 * Looks at one photo. Two models read it, and when they agree on the expiry date and one also found the
 * manufacturing date, that is enough.
 * Otherwise it looks once more, closer. Returns up to three lists of lines.
 */
export async function look(photo, read) {
  const { best, quick } = await read(photo);
  const looks = [best, quick];
  const words = best.filter((line) => line.score > 0.7 && line.text.length > 2);
  if (!words.length) return looks;
  const [a, b] = looks.map((lines) => parsePack([{ photo: 0, lines }]).fields);
  const clear = findName(best)?.clear;
  if (a.expiryDate && a.expiryDate === b.expiryDate && a.manufactureDate) return looks;
  const dates = words.filter((line) => DATE_AREA.test(line.text));
  const close = await read(photo, { area: around(clear && dates.length ? dates : words, 0.04) });
  return [...looks, close.best];
}

/** What the looks at all photos of one pack add up to. The server decides with its own copy of this. */
export function evaluateSeen(seen) {
  const pages = seen.flatMap((looks, photo) => looks.map((lines) => ({ photo, lines })));
  const result = parsePack(pages);
  const { fields } = result;

  // Two looks must show the same expiry date, and no look a different one.
  const dates = (seen[fields.expiryPhoto] ?? []).map((lines) => parsePack([{ photo: 0, lines }]).fields.expiryDate).filter(Boolean);
  const datesAgree = dates.length >= 2 && dates.every((date) => date === fields.expiryDate);
  if (fields.expiryDate && !datesAgree) fields.reasons = [...new Set([...fields.reasons, 'The printed expiry date is hard to read.'])];
  fields.needsCheck = fields.reasons.length > 0;

  // The name must be clear and the same in both looks at the photo it came from.
  const nameSure = seen.some((looks) => {
    const names = looks.slice(0, 2).map(findName);
    return names.length === 2 && names.every((name) => name?.clear && namesMatch(name.text, fields.name));
  });
  return { ...result, nameClear: nameSure, sure: result.isMedicine && nameSure && !fields.needsCheck };
}
