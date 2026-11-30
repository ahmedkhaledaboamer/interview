// Builds src/data/learn-index.json: a small table of contents of every course
// (chapter id, title, level, part) so the study plan can work without loading full courses.
// Runs automatically before `dev` and `build`.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const dir = new URL('../src/data/learn/', import.meta.url);
const index = {};
for (const file of readdirSync(dir).filter((f) => f.endsWith('.json')).sort()) {
  const course = JSON.parse(readFileSync(new URL(file, dir), 'utf8'));
  index[course.trackId] = course.chapters.map((c) => ({ id: c.id, title: c.title, level: c.level }));
}
const out = new URL('../src/data/learn-index.json', import.meta.url);
const text = JSON.stringify(index) + '\n';
let prev = '';
try { prev = readFileSync(out, 'utf8'); } catch {}
if (prev !== text) writeFileSync(out, text);
console.log(`learn-index: ${Object.values(index).reduce((n, l) => n + l.length, 0)} chapters`);
