import { useEffect, useState } from 'react';
import meta from '../data/tracks-meta.json';

// The main bundle only carries the light index: track names, lesson titles and quiz ids.
// Full lessons (points, examples, answers) and quiz questions load per track on demand.
export const tracks = meta.tracks;
export const examConfig = meta.finalExam;

/** The light version of a track (names, lesson titles, quiz ids). Always available. */
export function getTrack(id) {
  return tracks.find((tr) => tr.id === id);
}

const files = import.meta.glob('../data/tracks/*.json', { import: 'default' });
const loaded = new Map();
const pending = new Map();

/** The full track if it has been loaded already, otherwise undefined. */
export function fullTrack(id) {
  return loaded.get(id);
}

/** Loads the full content of a track (cached). */
export function loadTrack(id) {
  if (loaded.has(id)) return Promise.resolve(loaded.get(id));
  const file = files[`../data/tracks/${id}.json`];
  if (!file) return Promise.resolve(undefined);
  if (!pending.has(id)) {
    pending.set(
      id,
      file()
        .then((tr) => {
          loaded.set(id, tr);
          return tr;
        })
        .finally(() => pending.delete(id)),
    );
  }
  return pending.get(id);
}

export const loadTracks = (ids) => Promise.all([...new Set(ids)].map(loadTrack));

/**
 * Full tracks for the given ids: `{ data, error, retry }`. `data` is null until every one has loaded,
 * then an array in the same order (unknown ids become undefined).
 */
export function useTracks(ids) {
  const key = [...new Set(ids)].join(',');
  const [, setTick] = useState(0);
  const [error, setError] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const list = key ? key.split(',') : [];
  const ready = list.every((id) => loaded.has(id) || !files[`../data/tracks/${id}.json`]);

  useEffect(() => {
    if (ready) return undefined;
    let alive = true;
    setError(null);
    loadTracks(list).then(
      () => alive && setTick((n) => n + 1),
      (e) => alive && setError(e),
    );
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, attempt, ready]);

  return {
    data: ready ? ids.map(fullTrack) : null,
    error: ready ? null : error,
    retry: () => setAttempt((n) => n + 1),
  };
}

export function shuffle(list) {
  const arr = [...list];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Turns a raw quiz item into a playable question with shuffled options.
 * `correct` is the index of the right option *after* shuffling.
 */
export function prepareQuestion(item, trackId) {
  const order = shuffle(item.options.map((_, i) => i));
  return {
    id: item.id,
    trackId,
    question: item.question,
    explanation: item.explanation,
    options: order.map((i) => item.options[i]),
    correct: order.indexOf(item.answer),
  };
}

export function buildTrackQuiz(track) {
  return shuffle(track.quiz).map((q) => prepareQuestion(q, track.id));
}

/**
 * Draws questions evenly across the chosen tracks (round-robin over shuffled pools)
 * until `limit` is reached or every pool is empty, then shuffles the result.
 */
export function buildExam(trackIds, limit) {
  const pools = trackIds
    .map(fullTrack)
    .filter(Boolean)
    .map((tr) => ({ trackId: tr.id, items: shuffle(tr.quiz) }));

  const picked = [];
  let round = 0;
  while (picked.length < limit) {
    let added = false;
    for (const pool of shuffle(pools)) {
      if (picked.length >= limit) break;
      const item = pool.items[round];
      if (item) {
        picked.push(prepareQuestion(item, pool.trackId));
        added = true;
      }
    }
    if (!added) break;
    round++;
  }
  return shuffle(picked);
}

export function totalQuestions(trackIds) {
  return trackIds.reduce((sum, id) => sum + (getTrack(id)?.quiz.length ?? 0), 0);
}

/** Scales the configured duration to the number of questions actually drawn. */
export function examDurationMinutes(count) {
  const { questionCount, durationMinutes } = examConfig;
  if (count >= questionCount) return durationMinutes;
  return Math.max(1, Math.round((durationMinutes * count) / questionCount));
}

export function percent(correct, total) {
  return total ? Math.round((correct / total) * 100) : 0;
}
