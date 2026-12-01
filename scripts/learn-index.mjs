// Builds the small indexes that ship in the main bundle, so the big content files can load lazily:
//  - src/data/learn-index.json: every course's chapters (id, title, level) for the study plan.
//  - src/data/tracks-meta.json: every track's name, lesson titles and quiz ids (no answers or examples).
// Full content lives in src/data/learn/*.json and src/data/tracks/*.json and loads on demand.
// Runs automatically before `dev` and `build`.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';

const read = (url) => JSON.parse(readFileSync(url, 'utf8'));
function write(url, data, label) {
  const text = JSON.stringify(data) + '\n';
  let prev = '';
  try {
    prev = readFileSync(url, 'utf8');
  } catch {}
  if (prev !== text) writeFileSync(url, text);
  console.log(label);
}

// Courses.
const learnDir = new URL('../src/data/learn/', import.meta.url);
const index = {};
for (const file of readdirSync(learnDir).filter((f) => f.endsWith('.json')).sort()) {
  const course = read(new URL(file, learnDir));
  index[course.trackId] = course.chapters.map((c) => ({ id: c.id, title: c.title, level: c.level }));
}
write(
  new URL('../src/data/learn-index.json', import.meta.url),
  index,
  `learn-index: ${Object.values(index).reduce((n, l) => n + l.length, 0)} chapters`,
);

// Tracks.
const config = read(new URL('../src/data/tracks.json', import.meta.url));
const tracksDir = new URL('../src/data/tracks/', import.meta.url);
const files = readdirSync(tracksDir).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5));
const order = [...config.order.filter((id) => files.includes(id)), ...files.filter((id) => !config.order.includes(id)).sort()];
const tracks = order.map((id) => {
  const tr = read(new URL(`${id}.json`, tracksDir));
  if (tr.id !== id) throw new Error(`src/data/tracks/${id}.json has id "${tr.id}"`);
  return {
    id,
    name: tr.name,
    lessons: tr.lessons.map((l) => ({
      id: l.id,
      ...(l.section ? { section: l.section } : {}),
      title: l.title,
      ...(l.example ? { hasExample: true } : {}),
      ...(l.say ? { hasSay: true } : {}),
    })),
    quiz: tr.quiz.map((q) => ({ id: q.id })),
  };
});
write(
  new URL('../src/data/tracks-meta.json', import.meta.url),
  { finalExam: config.finalExam, tracks },
  `tracks-meta: ${tracks.length} tracks, ${tracks.reduce((n, t) => n + t.lessons.length, 0)} lessons`,
);
