// Readiness, weak spots and the adaptive daily study plan.
// Everything is derived from progress the app already stores, so the plan reacts to what you actually do.
import { tracks } from './quiz.js';
import { daysBetween, resolveKey, today } from './review.js';

export const ROLES = {
  frontend: ['js', 'ts', 'react', 'next', 'http', 'git', 'behavioral', 'all'],
  mobile: ['js', 'ts', 'react', 'rn', 'http', 'git', 'behavioral', 'all'],
  fullstack: ['js', 'ts', 'react', 'next', 'node', 'oop', 'sql', 'http', 'sysdesign', 'dsa', 'git', 'behavioral', 'all'],
  node: ['js', 'ts', 'node', 'nest', 'oop', 'sql', 'http', 'sysdesign', 'dsa', 'git', 'behavioral', 'all'],
  php: ['php', 'laravel', 'oop', 'sql', 'http', 'sysdesign', 'git', 'behavioral', 'all'],
  python: ['python', 'oop', 'sql', 'http', 'sysdesign', 'dsa', 'git', 'behavioral', 'all'],
};
export const MINUTES = [30, 60, 90, 120];

const COST = { chapter: 10, lesson: 3, quiz: 10, mock: 20, exam: 30 };

export function roleTracks(plan) {
  const ids = plan.role === 'custom' ? plan.tracks ?? [] : ROLES[plan.role] ?? [];
  return ids.filter((id) => tracks.some((tr) => tr.id === id));
}

/**
 * Per-track readiness (0–100) with its parts. `learnIndex` and `challengeList` may be empty while loading.
 */
export function readiness(state, learnIndex, challengeList) {
  const { completedSet, chaptersReadSet, bestScores, reviewQueue, challenges } = state;
  const openByTrack = {};
  for (const e of Object.values(reviewQueue)) if (e.trackId) openByTrack[e.trackId] = (openByTrack[e.trackId] ?? 0) + 1;

  return tracks.map((track) => {
    const parts = [];
    const lessons = track.lessons.length;
    if (lessons) {
      parts.push({ key: 'lessons', weight: 0.25, done: track.lessons.filter((l) => completedSet.has(l.id)).length, total: lessons });
    }
    if (track.quiz.length) parts.push({ key: 'quiz', weight: 0.25, done: bestScores[track.id] ?? 0, total: 100 });
    const chapters = learnIndex[track.id] ?? [];
    if (chapters.length) {
      parts.push({ key: 'learn', weight: 0.2, done: chapters.filter((c) => chaptersReadSet.has(c.id)).length, total: chapters.length });
    }
    const chs = challengeList.filter((c) => c.track === track.id);
    if (chs.length) parts.push({ key: 'challenges', weight: 0.3, done: chs.filter((c) => challenges[c.id]?.solved).length, total: chs.length });

    const weight = parts.reduce((n, p) => n + p.weight, 0) || 1;
    const raw = parts.reduce((n, p) => n + (p.weight / weight) * (p.total ? p.done / p.total : 0), 0) * 100;
    const open = openByTrack[track.id] ?? 0;
    const score = Math.max(0, Math.round(raw - Math.min(15, open * 2)));
    return { track, score, parts, open };
  });
}

/** Topics where challenges were failed or needed the solution, worst first. */
export function weakTopics(challengeList, challenges) {
  const map = new Map();
  for (const c of challengeList) {
    const key = `${c.track}|${c.topic.en}`;
    const e = challenges[c.id];
    const row = map.get(key) ?? { key, track: c.track, topic: c.topic, total: 0, solved: 0, struggled: 0, tried: 0, next: null };
    row.total++;
    if (e?.attempts) row.tried++;
    if (e?.solved && !e.sawSolution) row.solved++;
    if ((e?.attempts && !e.solved) || e?.sawSolution || (e?.solved && e.attempts >= 4)) row.struggled++;
    if (!e?.solved && !row.next) row.next = c;
    map.set(key, row);
  }
  return [...map.values()]
    .filter((r) => r.struggled > 0)
    .sort((a, b) => b.struggled - a.struggled || a.solved / a.total - b.solved / b.total);
}

/** The questions missed most often (from the review queue), with what to open for each. */
export function mostMissed(reviewQueue, limit = 6) {
  return Object.entries(reviewQueue)
    .sort(([, a], [, b]) => (b.misses ?? 0) - (a.misses ?? 0))
    .map(([key, e]) => ({ entry: resolveKey(key), misses: e.misses ?? 1 }))
    .filter((x) => x.entry)
    .slice(0, limit);
}

/** Everything still to do in the given tracks, in study order. */
function remainingWork(trackIds, state, learnIndex, challengeList) {
  const { completedSet, chaptersReadSet, bestScores, challenges } = state;
  const byTrack = {};
  for (const id of trackIds) {
    const track = tracks.find((tr) => tr.id === id);
    const chapters = (learnIndex[id] ?? []).filter((c) => !chaptersReadSet.has(c.id));
    const lessons = track.lessons.filter((l) => !completedSet.has(l.id));
    // Challenges you tried and did not solve come back first.
    const chs = challengeList
      .filter((c) => c.track === id && !challenges[c.id]?.solved)
      .sort((a, b) => (challenges[b.id]?.attempts ? 1 : 0) - (challenges[a.id]?.attempts ? 1 : 0));
    const studied = track.lessons.length ? 1 - lessons.length / track.lessons.length : 1;
    const needQuiz = track.quiz.length > 0 && (bestScores[id] ?? 0) < 80;
    byTrack[id] = { track, chapters, lessons, challenges: chs, needQuiz, studied };
  }
  return byTrack;
}

export function remainingMinutes(work) {
  let n = 0;
  for (const w of Object.values(work)) {
    n += w.chapters.length * COST.chapter + w.lessons.length * COST.lesson;
    n += w.challenges.reduce((s, c) => s + c.minutes, 0);
    if (w.needQuiz) n += COST.quiz;
  }
  return n;
}

/**
 * Builds today's task list. Weakest tracks come first; each round takes one item per track
 * (chapter → challenge → a few questions → quiz) until the daily time budget is used.
 */
export function buildToday(plan, state, learnIndex, challengeList, dueCount) {
  const ids = roleTracks(plan);
  const work = remainingWork(ids, state, learnIndex, challengeList);
  const scores = Object.fromEntries(readiness(state, learnIndex, challengeList).map((r) => [r.track.id, r.score]));
  const order = [...ids].sort((a, b) => scores[a] - scores[b]);
  const budget = plan.minutes;
  const tasks = [];
  let used = 0;
  const add = (task) => {
    tasks.push(task);
    used += task.minutes;
  };

  if (dueCount > 0) add({ type: 'review', id: 'review', minutes: Math.min(20, Math.max(5, dueCount)), count: dueCount });
  const left = plan.date ? daysBetween(today(), plan.date) : null;
  if (left !== null && left <= 1) {
    add({ type: 'mock', id: 'mock', minutes: COST.mock });
    add({ type: 'exam', id: 'exam', minutes: COST.exam });
  }

  const cursors = Object.fromEntries(order.map((id) => [id, { step: 0, ch: 0, chal: 0, les: 0, quiz: false }]));
  const STEPS = ['chapter', 'challenge', 'lessons', 'quiz'];
  let progress = true;
  while (used < budget && progress) {
    progress = false;
    for (const id of order) {
      if (used >= budget) break;
      const w = work[id];
      const cur = cursors[id];
      // General (non-technical) questions get one slot a day so the technical tracks get the time.
      if (id === 'all' && cur.les > 0) continue;
      // Try each kind of step once, starting where this track left off.
      for (let k = 0; k < STEPS.length; k++) {
        const step = STEPS[(cur.step + k) % STEPS.length];
        let task = null;
        if (step === 'chapter' && cur.ch < w.chapters.length) {
          const c = w.chapters[cur.ch++];
          task = { type: 'chapter', id: c.id, track: id, title: c.title, minutes: COST.chapter };
        } else if (step === 'challenge' && cur.chal < w.challenges.length) {
          const c = w.challenges[cur.chal++];
          task = { type: 'challenge', id: c.id, track: id, title: c.title, minutes: c.minutes };
        } else if (step === 'lessons' && cur.les < w.lessons.length) {
          const batch = w.lessons.slice(cur.les, cur.les + 3);
          cur.les += batch.length;
          for (const l of batch.slice(0, -1)) add({ type: 'lesson', id: l.id, track: id, title: l.title, minutes: COST.lesson });
          const l = batch[batch.length - 1];
          task = { type: 'lesson', id: l.id, track: id, title: l.title, minutes: COST.lesson };
        } else if (step === 'quiz' && w.needQuiz && !cur.quiz && w.studied >= 0.5) {
          cur.quiz = true;
          task = { type: 'quiz', id: `quiz-${id}`, track: id, minutes: COST.quiz };
        }
        if (task) {
          add(task);
          cur.step = (cur.step + k + 1) % STEPS.length;
          progress = true;
          break;
        }
      }
    }
  }
  return { day: today(), tasks, checked: [] };
}

/** Whether a task is done, judged from real progress (manual ticks for the rest). */
export function isTaskDone(task, state, plan, dueCount) {
  const { completedSet, chaptersReadSet, challenges, bestScores, reviewStats } = state;
  if (plan.today?.checked?.includes(task.id)) return true;
  if (task.type === 'chapter') return chaptersReadSet.has(task.id);
  if (task.type === 'lesson') return completedSet.has(task.id);
  if (task.type === 'challenge') return !!challenges[task.id]?.solved;
  if (task.type === 'quiz') return (bestScores[task.track] ?? 0) >= 80;
  if (task.type === 'review') return dueCount === 0 || reviewStats.lastDay === today();
  return false;
}

export function taskLink(task) {
  if (task.type === 'chapter') return `/track/${task.track}?tab=learn&chapter=${task.id}`;
  if (task.type === 'lesson') return `/track/${task.track}?lesson=${task.id}`;
  if (task.type === 'challenge') return `/challenges/${task.id}`;
  if (task.type === 'quiz') return `/track/${task.track}?tab=quiz`;
  if (task.type === 'review') return '/review';
  if (task.type === 'mock') return '/interview';
  if (task.type === 'exam') return '/exam';
  return '/';
}

export function planWork(plan, state, learnIndex, challengeList) {
  return remainingWork(roleTracks(plan), state, learnIndex, challengeList);
}
