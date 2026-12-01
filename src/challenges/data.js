import { useEffect, useState } from 'react';

// Challenges live in one JSON file per track, loaded on demand (they hold a lot of code).
const loaders = import.meta.glob('../data/challenges/*.json', { import: 'default' });
const trackFiles = new Set(Object.keys(loaders).map((path) => path.match(/([\w-]+)\.json$/)[1]));
let all = null;
let pending = null;

const TRACK_ORDER = ['js', 'ts', 'oop', 'react', 'next', 'rn', 'node', 'nest', 'php', 'laravel', 'python', 'sql', 'http', 'sysdesign', 'dsa'];
const LEVEL_ORDER = { easy: 0, medium: 1, hard: 2 };
export const LEVELS = ['easy', 'medium', 'hard'];

/** True when the track has a challenges file (known without loading it). */
export const hasChallenges = (trackId) => trackFiles.has(trackId);

export function loadChallenges() {
  if (all) return Promise.resolve(all);
  pending ??= Promise.all(Object.values(loaders).map((load) => load())).then((lists) => {
    all = lists
      .flat()
      .sort(
        (a, b) =>
          TRACK_ORDER.indexOf(a.track) - TRACK_ORDER.indexOf(b.track) ||
          LEVEL_ORDER[a.level] - LEVEL_ORDER[b.level] ||
          a.id.localeCompare(b.id, 'en', { numeric: true }),
      );
    return all;
  });
  return pending;
}

/** { status: 'loading' | 'ready' | 'error', list } */
export function useChallenges() {
  const [state, setState] = useState(() => (all ? { status: 'ready', list: all } : { status: 'loading', list: [] }));
  useEffect(() => {
    if (all) return undefined;
    let alive = true;
    loadChallenges()
      .then((list) => alive && setState({ status: 'ready', list }))
      .catch(() => alive && setState({ status: 'error', list: [] }));
    return () => {
      alive = false;
    };
  }, []);
  return state;
}

/** Progress entry for one challenge, as saved by recordChallenge. */
export const challengeStatus = (entry) => (entry?.solved ? 'solved' : entry?.attempts ? 'tried' : 'new');
