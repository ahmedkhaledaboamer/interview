import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import Icon from '../components/Icon.jsx';
import ProgressBar from '../components/ProgressBar.jsx';
import { LEVELS, challengeStatus, useChallenges } from '../challenges/data.js';
import { useApp } from '../hooks/useApp.jsx';
import { getTrack } from '../utils/quiz.js';
import { KindBadge, LANG_LABEL, LevelBadge, fmtTime } from './Challenge.jsx';

function Chip({ active, onClick, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 text-sm font-medium transition ${
        active ? 'bg-accent text-accent-fg' : 'border border-line bg-card text-muted hover:border-line-strong hover:text-fg'
      }`}
    >
      {children}
    </button>
  );
}

const STATUS_ICON = {
  solved: { name: 'check', cls: 'bg-ok/15 text-ok' },
  tried: { name: 'refresh', cls: 'bg-accent/15 text-accent-text' },
  new: { name: 'play', cls: 'bg-card-2 text-muted' },
};

export default function Challenges() {
  const { t, pick, challenges } = useApp();
  const { status, list } = useChallenges();
  const [params, setParams] = useSearchParams();
  const [query, setQuery] = useState('');
  const track = params.get('track') ?? 'all';
  const kind = params.get('kind') ?? 'all';
  const level = params.get('level') ?? 'all';
  const state = params.get('status') ?? 'all';

  const setFilter = (key, value) =>
    setParams(
      (p) => {
        const copy = new URLSearchParams(p);
        if (value === 'all') copy.delete(key);
        else copy.set(key, value);
        return copy;
      },
      { replace: true },
    );

  const trackIds = useMemo(() => [...new Set(list.map((c) => c.track))], [list]);
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return list.filter(
      (c) =>
        (track === 'all' || c.track === track) &&
        (kind === 'all' || c.kind === kind) &&
        (level === 'all' || c.level === level) &&
        (state === 'all' || challengeStatus(challenges[c.id]) === state) &&
        (!q || [c.title.ar, c.title.en, c.topic.en, c.topic.ar, c.id].some((s) => s.toLowerCase().includes(q))),
    );
  }, [list, track, kind, level, state, query, challenges]);

  const scope = track === 'all' ? list : list.filter((c) => c.track === track);
  const solvedCount = scope.filter((c) => challenges[c.id]?.solved).length;

  return (
    <div className="mx-auto max-w-6xl px-4 pt-10 pb-20 sm:px-6">
      <header className="mb-8">
        <p className="text-sm font-medium text-accent-text">{t('ch.kicker')}</p>
        <h1 className="mt-2 text-3xl font-bold sm:text-4xl">{t('ch.title')}</h1>
        <p className="mt-2 max-w-2xl text-muted">{t('ch.sub')}</p>
      </header>

      {status === 'loading' && <p className="text-muted motion-safe:animate-pulse">{t('ch.loading')}</p>}
      {status === 'error' && <p className="text-bad">{t('ch.loadError')}</p>}

      {status === 'ready' && (
        <>
          <section className="mb-6 grid gap-4 rounded-3xl border border-line bg-card p-5 sm:grid-cols-[1fr_auto] sm:items-center sm:p-6">
            <div>
              <p className="text-sm text-muted">{t('ch.progress')}</p>
              <p className="mt-1 font-display text-3xl font-bold">
                <bdi dir="ltr">{`${solvedCount} / ${scope.length}`}</bdi>
              </p>
              <ProgressBar value={scope.length ? (solvedCount / scope.length) * 100 : 0} label={t('ch.progress')} className="mt-3" />
            </div>
            <div className="flex gap-2 sm:gap-3">
              {LEVELS.map((lv) => {
                const inLevel = scope.filter((c) => c.level === lv);
                const done = inLevel.filter((c) => challenges[c.id]?.solved).length;
                return (
                  <div key={lv} className="min-w-20 rounded-2xl bg-card-2 px-3 py-2 text-center">
                    <p className="text-xs text-muted">{t(`ch.level.${lv}`)}</p>
                    <p className="font-bold">
                      <bdi dir="ltr">{`${done}/${inLevel.length}`}</bdi>
                    </p>
                  </div>
                );
              })}
            </div>
          </section>

          <div className="mb-6 grid gap-3">
            <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
              <Chip active={track === 'all'} onClick={() => setFilter('track', 'all')}>
                {t('ch.allTracks')}
              </Chip>
              {trackIds.map((id) => (
                <Chip key={id} active={track === id} onClick={() => setFilter('track', id)}>
                  {pick(getTrack(id)?.name) || id}
                </Chip>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {['all', 'code', 'bug'].map((k) => (
                <Chip key={k} active={kind === k} onClick={() => setFilter('kind', k)}>
                  {k === 'all' ? t('ch.allKinds') : t(`ch.kind.${k}`)}
                </Chip>
              ))}
              <span className="mx-1 h-5 w-px bg-line" aria-hidden="true" />
              {['all', ...LEVELS].map((lv) => (
                <Chip key={lv} active={level === lv} onClick={() => setFilter('level', lv)}>
                  {lv === 'all' ? t('ch.allLevels') : t(`ch.level.${lv}`)}
                </Chip>
              ))}
              <span className="mx-1 h-5 w-px bg-line" aria-hidden="true" />
              {['all', 'new', 'tried', 'solved'].map((s) => (
                <Chip key={s} active={state === s} onClick={() => setFilter('status', s)}>
                  {t(`ch.status.${s}`)}
                </Chip>
              ))}
            </div>
            <label className="relative block max-w-md">
              <span className="sr-only">{t('ch.search')}</span>
              <Icon name="search" className="pointer-events-none absolute start-3.5 top-1/2 size-4 -translate-y-1/2 text-muted" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t('ch.search')}
                className="w-full rounded-full border border-line bg-card py-2.5 ps-10 pe-4 text-sm outline-none focus:border-accent"
              />
            </label>
          </div>

          {shown.length === 0 ? (
            <p className="rounded-3xl border border-dashed border-line p-10 text-center text-muted">{t('ch.empty')}</p>
          ) : (
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {shown.map((c) => {
                const entry = challenges[c.id];
                const st = challengeStatus(entry);
                const icon = STATUS_ICON[st];
                return (
                  <li key={c.id}>
                    <Link
                      to={`/challenges/${c.id}`}
                      className="group flex h-full flex-col rounded-3xl border border-line bg-card p-5 transition hover:border-accent/40 motion-safe:hover:-translate-y-0.5"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex flex-wrap gap-1.5">
                          <LevelBadge level={c.level} />
                          <KindBadge kind={c.kind} />
                        </div>
                        <span className={`grid size-7 shrink-0 place-items-center rounded-full ${icon.cls}`} title={t(`ch.status.${st}`)}>
                          <Icon name={icon.name} className="size-3.5" strokeWidth={st === 'solved' ? 3 : 2} />
                        </span>
                      </div>
                      <h2 className="mt-3 font-bold leading-snug group-hover:text-accent-text">{pick(c.title)}</h2>
                      <p className="mt-auto flex flex-wrap items-center gap-x-3 gap-y-1 pt-3 text-xs text-muted">
                        <span dir="ltr" className="font-mono uppercase">
                          {c.track}
                        </span>
                        <span>{pick(c.topic)}</span>
                        <span dir="ltr">{LANG_LABEL[c.lang]}</span>
                        <span className="inline-flex items-center gap-1">
                          <Icon name="clock" className="size-3.5" />
                          {entry?.solved && entry.seconds != null ? fmtTime(entry.seconds) : t('ch.min', { n: c.minutes })}
                        </span>
                      </p>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}
    </div>
  );
}
