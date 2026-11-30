import { useEffect, useState } from 'react';

// Each track's course is its own JSON file, loaded only when the "Learn" tab opens.
const loaders = import.meta.glob('../data/learn/*.json', { import: 'default' });
const byTrack = Object.fromEntries(
  Object.entries(loaders).map(([path, load]) => [path.match(/([\w-]+)\.json$/)[1], load]),
);
const cache = new Map();

export function hasCourse(trackId) {
  return trackId in byTrack;
}

export function useCourse(trackId) {
  const [state, setState] = useState(() =>
    cache.has(trackId) ? { status: 'ready', course: cache.get(trackId) } : { status: 'loading', course: null },
  );

  useEffect(() => {
    if (cache.has(trackId)) {
      setState({ status: 'ready', course: cache.get(trackId) });
      return undefined;
    }
    const load = byTrack[trackId];
    if (!load) {
      setState({ status: 'missing', course: null });
      return undefined;
    }
    let alive = true;
    setState({ status: 'loading', course: null });
    load()
      .then((course) => {
        cache.set(trackId, course);
        if (alive) setState({ status: 'ready', course });
      })
      .catch(() => alive && setState({ status: 'error', course: null }));
    return () => {
      alive = false;
    };
  }, [trackId]);

  return state;
}

export const LEVELS = ['basics', 'intermediate', 'advanced'];
