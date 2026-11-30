import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { useApp } from '../hooks/useApp.jsx';
import { LEVELS, useCourse } from '../utils/learn.js';
import Icon from './Icon.jsx';
import Playground from './Playground.jsx';
import RichText, { Inline } from './RichText.jsx';
import { btn } from './buttonStyles.js';

const EXT = { js: 'js', ts: 'ts', react: 'jsx', rn: 'jsx', python: 'py', php: 'php', bash: 'sh', sql: 'sql', yaml: 'yml', json: 'json', ini: 'ini', dockerfile: 'Dockerfile', toml: 'toml' };

const LEVEL_DOT = { basics: 'bg-ok', intermediate: 'bg-accent', advanced: 'bg-bad' };

const LEVEL_STYLE = {
  basics: 'bg-ok/15 text-ok',
  intermediate: 'bg-accent/15 text-accent-text',
  advanced: 'bg-bad/12 text-bad',
};

function LevelBadge({ level }) {
  const { t } = useApp();
  return (
    <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${LEVEL_STYLE[level] ?? LEVEL_STYLE.basics}`}>
      {t(`learn.level.${level}`)}
    </span>
  );
}

export default function LearnPanel({ track, chapterId, onChapterChange, onOpenLesson }) {
  const { t, pick, lang, chaptersReadSet, toggleChapter } = useApp();
  const { status, course } = useCourse(track.id);
  const [listOpen, setListOpen] = useState(false);
  const listId = useId();
  const articleRef = useRef(null);
  const firstRender = useRef(true);

  const chapters = useMemo(() => course?.chapters ?? [], [course]);
  const index = Math.max(0, chapters.findIndex((c) => c.id === chapterId));
  const chapter = chapters[index];
  const lessonsById = useMemo(() => new Map(track.lessons.map((l) => [l.id, l])), [track]);
  const readCount = chapters.filter((c) => chaptersReadSet.has(c.id)).length;
  const [query, setQuery] = useState('');
  const [openParts, setOpenParts] = useState(() => new Set());
  const searchId = useId();
  const parts = useMemo(() => course?.parts ?? [], [course]);
  const partOf = useMemo(() => new Map(parts.map((p) => [p.id, p])), [parts]);
  const groupsById = useMemo(() => new Map((course?.groups ?? []).map((g) => [g.id, g.title])), [course]);

  // Sidebar groups: by course part when the course has parts, otherwise by level.
  const groups = useMemo(() => {
    const q = query.trim().toLowerCase();
    const match = (c) =>
      !q ||
      [c.title.ar, c.title.en, ...(c.sections ?? []).flatMap((s) => [s.heading?.ar, s.heading?.en])]
        .join(' ')
        .toLowerCase()
        .includes(q);
    if (parts.length) {
      return parts.map((p) => ({
        key: p.id,
        label: pick(p.title),
        group: p.group,
        items: chapters.filter((c) => c.part === p.id && match(c)),
      }));
    }
    return LEVELS.map((level) => ({
      key: level,
      level,
      items: chapters.filter((c) => (c.level ?? 'basics') === level && match(c)),
    }));
  }, [chapters, parts, query, pick]);

  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    const el = articleRef.current;
    if (!el) return;
    el.focus({ preventScroll: true });
    const top = el.getBoundingClientRect().top;
    if (top < 80 || top > window.innerHeight * 0.6) el.scrollIntoView({ block: 'start' });
  }, [chapter?.id]);

  if (status === 'loading') {
    return <p className="rounded-3xl border border-line bg-card p-8 text-muted motion-safe:animate-pulse">{t('learn.loading')}</p>;
  }
  if (status !== 'ready' || !chapter) {
    return <p className="rounded-3xl border border-line bg-card p-8 text-muted">{t('learn.missing')}</p>;
  }

  const isRead = chaptersReadSet.has(chapter.id);
  const go = (delta) => {
    const next = chapters[index + delta];
    if (next) onChapterChange(next.id);
  };

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[18rem_minmax(0,1fr)] lg:gap-8">
      <aside className="min-w-0 lg:sticky lg:top-24 lg:self-start">
        <button
          type="button"
          onClick={() => setListOpen((v) => !v)}
          aria-expanded={listOpen}
          aria-controls={listId}
          className="flex w-full items-center justify-between gap-3 rounded-2xl border border-line bg-card px-4 py-3 text-start text-sm font-semibold lg:hidden"
        >
          <span className="flex min-w-0 items-center gap-2">
            <Icon name="book" className="size-4 text-accent-text" />
            <span className="truncate">{t('learn.chapters')}</span>
            <span className="font-mono text-xs text-muted" dir="ltr">
              {index + 1}/{chapters.length}
            </span>
          </span>
          <Icon name="chevronDown" className={`size-4 transition-transform ${listOpen ? 'rotate-180' : ''}`} />
        </button>

        <nav
          id={listId}
          aria-label={t('learn.chapters')}
          className={`${listOpen ? 'mt-3 block' : 'hidden'} rounded-3xl border border-line bg-card p-4 lg:mt-0 lg:block`}
        >
          {course.intro && (
            <p className="px-2 pb-3 text-sm leading-relaxed text-muted">
              <Inline text={pick(course.intro)} />
            </p>
          )}
          <label htmlFor={searchId} className="sr-only">
            {t('learn.search')}
          </label>
          <div className="relative">
            <Icon
              name="search"
              className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted"
            />
            <input
              id={searchId}
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t('learn.searchPh')}
              className="w-full rounded-full border border-line bg-bg/60 py-2.5 ps-9 pe-4 text-sm text-fg placeholder:text-muted focus:border-accent/60 focus:outline-none focus-visible:outline-2 focus-visible:outline-accent"
            />
          </div>
          <h2 className="mt-4 mb-2 flex items-center justify-between px-2 text-xs font-semibold uppercase tracking-wider text-muted">
            <span>{t('learn.chapters')}</span>
            <span dir="ltr">
              {readCount}/{chapters.length}
            </span>
          </h2>
          {groups.every((g) => g.items.length === 0) ? (
            <p className="px-2 py-4 text-sm text-muted">{t('study.noResults', { q: query })}</p>
          ) : (
            <ul className="grid max-h-[50vh] grid-cols-[minmax(0,1fr)] gap-1 overflow-y-auto overflow-x-hidden lg:max-h-[calc(100dvh-20rem)]">
              {groups.flatMap((g, gi) => {
                if (!g.items.length) return [];
                // Group heading (e.g. "JS Basics", "Web API", "Advanced") before the first visible part of each group.
                const groupTitle = g.group && groupsById.get(g.group);
                const firstOfGroup =
                  groupTitle && !groups.slice(0, gi).some((prev) => prev.group === g.group && prev.items.length);
                const heading = firstOfGroup
                  ? [
                      <li key={`g-${g.group}`} className="px-3 pt-5 pb-1 first:pt-1">
                        <span className="text-xs font-bold uppercase tracking-[0.14em] text-muted">{pick(groupTitle)}</span>
                      </li>,
                    ]
                  : [];
                // Topics (parts) fold: the current topic is open, others open on click; search shows everything.
                const foldable = !g.level;
                const containsCurrent = g.items.some((c) => c.id === chapter.id);
                const open = !foldable || query.trim() !== '' || containsCurrent || openParts.has(g.key);
                const doneInPart = g.items.filter((c) => chaptersReadSet.has(c.id)).length;
                return [
                  ...heading,
                  <li key={`h-${g.key}`} className={foldable ? 'pt-1' : 'px-3 pt-3 pb-1'}>
                    {g.level ? (
                      <LevelBadge level={g.level} />
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          setOpenParts((s) => {
                            const next = new Set(s);
                            if (next.has(g.key)) next.delete(g.key);
                            else next.add(g.key);
                            return next;
                          })
                        }
                        aria-expanded={open}
                        disabled={containsCurrent}
                        className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-start text-sm font-bold text-fg hover:bg-card-2 disabled:cursor-default disabled:hover:bg-transparent"
                      >
                        <Icon
                          name="chevronDown"
                          className={`size-4 text-accent-text transition-transform ${open ? '' : '-rotate-90 rtl:rotate-90'}`}
                        />
                        <span className="min-w-0 flex-1 truncate">{g.label}</span>
                        <span className="font-mono text-xs font-normal text-muted" dir="ltr">
                          {doneInPart}/{g.items.length}
                        </span>
                      </button>
                    )}
                  </li>,
                  ...(open ? g.items : []).map((c) => {
                    const i = chapters.indexOf(c);
                    const active = c.id === chapter.id;
                    const done = chaptersReadSet.has(c.id);
                    return (
                      <li key={c.id}>
                        <button
                          type="button"
                          onClick={() => {
                            onChapterChange(c.id);
                            setListOpen(false);
                          }}
                          aria-current={active ? 'true' : undefined}
                          className={`flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-start text-sm transition-colors ${
                            active ? 'bg-accent/12 text-fg ring-1 ring-accent/40' : 'text-muted hover:bg-card-2 hover:text-fg'
                          }`}
                        >
                          <span
                            className={`grid size-7 shrink-0 place-items-center rounded-lg font-mono text-xs font-bold ${
                              done ? 'bg-accent text-accent-fg' : active ? 'bg-accent/20 text-accent-text' : 'bg-card-2'
                            }`}
                          >
                            {done ? <Icon name="check" className="size-3.5" strokeWidth={3} /> : i + 1}
                          </span>
                          <span className="min-w-0 flex-1 truncate font-medium">{pick(c.title)}</span>
                          {!g.level && (
                            <span
                              aria-hidden="true"
                              title={t(`learn.level.${c.level ?? 'basics'}`)}
                              className={`size-2 shrink-0 rounded-full ${LEVEL_DOT[c.level] ?? LEVEL_DOT.basics}`}
                            />
                          )}
                        </button>
                      </li>
                    );
                  }),
                ];
              })}
            </ul>
          )}
        </nav>
      </aside>

      <article
        ref={articleRef}
        tabIndex={-1}
        aria-labelledby={`chapter-${chapter.id}`}
        className="min-w-0 scroll-mt-28 rounded-3xl border border-line bg-card p-5 outline-none sm:p-8 lg:p-10"
      >
        <div key={chapter.id} className="motion-safe:animate-fade-up">
          <p className="flex flex-wrap items-center gap-2 text-sm font-medium text-accent-text">
            {partOf.get(chapter.part) && <span className="text-muted">{pick(partOf.get(chapter.part).title)} ·</span>}
            {t('learn.chapterOf', { n: index + 1, total: chapters.length })}
            <LevelBadge level={chapter.level ?? 'basics'} />
          </p>
          <h2 id={`chapter-${chapter.id}`} className="mt-2 text-3xl font-bold sm:text-4xl">
            {pick(chapter.title)}
          </h2>
          {chapter.intro && (
            <p className="mt-4 text-lg leading-relaxed text-muted">
              <Inline text={pick(chapter.intro)} />
            </p>
          )}

          {chapter.sections.length > 1 && (
            <nav aria-label={t('learn.onThisPage')} className="mt-6 rounded-2xl border border-line bg-card-2 p-4">
              <p className="text-xs font-bold uppercase tracking-wider text-muted">{t('learn.onThisPage')}</p>
              <ol className="mt-2 grid gap-1 text-sm">
                {chapter.sections.map((s, i) => (
                  <li key={i}>
                    <a href={`#${chapter.id}-s${i + 1}`} className="text-fg/80 hover:text-accent-text">
                      {i + 1}. {pick(s.heading)}
                    </a>
                  </li>
                ))}
              </ol>
            </nav>
          )}

          {chapter.sections.map((s, i) => (
            <section key={i} id={`${chapter.id}-s${i + 1}`} className="mt-10 scroll-mt-28">
              <h3 className="text-2xl font-bold">
                <span className="me-2 font-mono text-base text-accent-text">{i + 1}.</span>
                {pick(s.heading)}
              </h3>
              <RichText blocks={s.body?.[lang] ?? s.body?.en} className="mt-4 text-base leading-relaxed sm:text-lg" />

              {s.example && (
                <Playground
                  key={`${chapter.id}-${i}`}
                  example={s.example}
                  trackId={track.id}
                  label={`${chapter.id}-${i + 1}.${EXT[s.example.lang] ?? 'txt'}`}
                />
              )}

              {s.tip && (
                <div className="mt-6 flex gap-3 rounded-2xl border border-line border-s-4 border-s-accent bg-card-2 p-4">
                  <Icon name="alert" className="mt-0.5 size-5 text-accent-text" />
                  <p>
                    <span className="font-bold">{t('learn.tip')} </span>
                    <Inline text={pick(s.tip)} />
                  </p>
                </div>
              )}
            </section>
          ))}

          {chapter.summary && (
            <div className="mt-10 rounded-2xl border border-accent/40 bg-accent/10 p-5">
              <p className="text-xs font-bold uppercase tracking-wider text-accent-text">{t('learn.summary')}</p>
              <RichText blocks={(chapter.summary[lang] ?? chapter.summary.en).map((x) => `- ${x}`)} className="mt-3" />
            </div>
          )}

          {chapter.related?.some((id) => lessonsById.has(id)) && (
            <div className="mt-6">
              <p className="text-xs font-bold uppercase tracking-wider text-muted">{t('learn.related')}</p>
              <ul className="mt-3 grid gap-2">
                {chapter.related
                  .filter((id) => lessonsById.has(id))
                  .map((id) => (
                    <li key={id}>
                      <button
                        type="button"
                        onClick={() => onOpenLesson(id)}
                        className="flex w-full items-center gap-3 rounded-2xl border border-line px-4 py-3 text-start transition hover:border-line-strong hover:bg-card-2"
                      >
                        <Icon name="target" className="size-4 text-accent-text" />
                        <span className="min-w-0 flex-1">{pick(lessonsById.get(id).title)}</span>
                        <Icon name="arrowRight" className="size-4 text-muted" />
                      </button>
                    </li>
                  ))}
              </ul>
            </div>
          )}

          <div className="mt-8 flex flex-col gap-4 border-t border-line pt-6 sm:flex-row sm:items-center sm:justify-between">
            <button
              type="button"
              onClick={() => toggleChapter(chapter.id)}
              aria-pressed={isRead}
              className={btn(isRead ? 'primary' : 'ghost', 'md')}
            >
              <Icon name="check" className="size-4" strokeWidth={isRead ? 3 : 2} />
              {isRead ? t('learn.isRead') : t('learn.markRead')}
            </button>
            <div className="flex gap-2">
              <button type="button" onClick={() => go(-1)} disabled={index === 0} className={btn('ghost', 'md', 'flex-1 sm:flex-none')}>
                <Icon name="arrowLeft" className="size-4" />
                {t('study.prev')}
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!isRead) toggleChapter(chapter.id);
                  go(1);
                }}
                disabled={index === chapters.length - 1}
                className={btn('primary', 'md', 'flex-1 sm:flex-none')}
              >
                {t('learn.next')}
                <Icon name="arrowRight" className="size-4" />
              </button>
            </div>
          </div>
        </div>
      </article>
    </div>
  );
}
