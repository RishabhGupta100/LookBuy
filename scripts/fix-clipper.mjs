// js-clipper ships with Latin-1 superscripts in a comment; convert it to UTF-8 for Vite/Rolldown.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

const target = new URL('../node_modules/js-clipper/clipper.js', import.meta.url);
if (existsSync(target)) {
  const raw = readFileSync(target);
  const text = new TextDecoder('latin1').decode(raw);
  if (Buffer.compare(raw, Buffer.from(text, 'utf8')) !== 0) {
    writeFileSync(target, text, 'utf8');
    console.log('Converted js-clipper/clipper.js to UTF-8.');
  }
}
