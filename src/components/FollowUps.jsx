import { useEffect, useState } from 'react';
import { useApp } from '../hooks/useApp.jsx';
import { speak } from '../hooks/useSpeech.js';
import Icon from './Icon.jsx';
import RichText from './RichText.jsx';
import { btn } from './buttonStyles.js';

// Follow-up questions live in one file per track and load only when a lesson is opened.
const loaders = import.meta.glob('../data/followups/*.json', { import: 'default' });
const byTrack = Object.fromEntries(
  Object.entries(loaders).map(([path, load]) => [path.match(/([\w-]+)\.json$/)[1], load]),
);
const cache = new Map();

export function loadFollowUps(trackId) {
  if (cache.has(trackId)) return Promise.resolve(cache.get(trackId));
  const load = byTrack[trackId];
  if (!load) return Promise.resolve({});
  return load().then((data) => {
    cache.set(trackId, data);
    return data;
  });
}

export function useFollowUps(trackId) {
  const [data, setData] = useState(() => cache.get(trackId) ?? null);
  useEffect(() => {
    let alive = true;
    loadFollowUps(trackId)
      .then((d) => alive && setData(d))
      .catch(() => alive && setData({}));
    return () => {
      alive = false;
    };
  }, [trackId]);
  return data;
}

function FollowUp({ item, index }) {
  const { t, pick, lang } = useApp();
  const [open, setOpen] = useState(false);
  return (
    <li className="rounded-2xl border border-line bg-card-2/60 p-4 sm:p-5">
      <p className="flex gap-3 font-semibold leading-relaxed">
        <span className="grid size-7 shrink-0 place-items-center rounded-full bg-accent/15 text-sm font-bold text-accent-text">
          {index + 1}
        </span>
        <span className="pt-0.5">
          <bdi>{pick(item.q)}</bdi>
          {lang === 'ar' && (
            <span dir="ltr" lang="en" className="mt-1 block text-start text-sm font-normal text-muted">
              {item.q.en}
            </span>
          )}
        </span>
      </p>
      {open ? (
        <div className="mt-3 ps-10 motion-safe:animate-fade-up">
          <RichText blocks={pick(item.a)} className="leading-relaxed" />
          {item.say && (
            <div className="mt-3 flex items-start gap-2 rounded-xl border-s-4 border-s-accent bg-card p-3">
              <p dir="ltr" lang="en" className="flex-1 text-start text-sm leading-relaxed sm:text-base">
                {item.say}
              </p>
              {'speechSynthesis' in window && (
                <button type="button" onClick={() => speak(item.say)} className={btn('subtle', 'sm', 'shrink-0 px-2')} aria-label={t('fu.listen')}>
                  <Icon name="volume" className="size-4" />
                </button>
              )}
            </div>
          )}
        </div>
      ) : (
        <div className="mt-3 ps-10">
          <button type="button" onClick={() => setOpen(true)} className={btn('ghost', 'sm')}>
            <Icon name="search" className="size-4" />
            {t('fu.show')}
          </button>
        </div>
      )}
    </li>
  );
}

/** "What the interviewer asks next" for one lesson. */
export default function FollowUps({ trackId, lessonId }) {
  const { t } = useApp();
  const data = useFollowUps(trackId);
  const items = data?.[lessonId];
  if (!items?.length) return null;
  return (
    <section className="mt-8" aria-labelledby={`fu-${lessonId}`}>
      <h3 id={`fu-${lessonId}`} className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-accent-text">
        <Icon name="mic" className="size-4" />
        {t('fu.title')}
      </h3>
      <p className="mt-1 text-sm text-muted">{t('fu.sub')}</p>
      <ol className="mt-4 grid gap-3">
        {items.map((item, i) => (
          <FollowUp key={`${lessonId}-${i}`} item={item} index={i} />
        ))}
      </ol>
    </section>
  );
}
