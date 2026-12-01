import { useMemo, useState } from 'react';
import { useApp } from '../hooks/useApp.jsx';
import { hasCourse, useCourse } from '../utils/learn.js';
import Icon from './Icon.jsx';
import { Inline } from './RichText.jsx';
import { btn } from './buttonStyles.js';

const clean = (line) => String(line).replace(/^[-•]\s+/, '');

/** One-page revision sheet for a track: every answer in one line, plus the course summaries. Printable. */
export default function CheatSheet({ track, onOpenLesson, onOpenChapter }) {
  const { t, pick, lang } = useApp();
  const withCourse = hasCourse(track.id);
  const { course } = useCourse(withCourse ? track.id : '__none__');
  const [showSay, setShowSay] = useState(lang === 'ar');

  const sections = useMemo(() => {
    const groups = [];
    for (const l of track.lessons) {
      const key = l.section ? pick(l.section) : '';
      let g = groups.find((x) => x.key === key);
      if (!g) groups.push((g = { key, lessons: [] }));
      g.lessons.push(l);
    }
    return groups;
  }, [track, pick]);

  const parts = useMemo(() => {
    if (!course) return [];
    const list = course.parts?.length ? course.parts : [{ id: '__all', title: null }];
    return list
      .map((p) => ({ ...p, chapters: course.chapters.filter((c) => p.id === '__all' || c.part === p.id) }))
      .filter((p) => p.chapters.length);
  }, [course]);

  return (
    <div className="cheatsheet">
      <div className="no-print mb-6 flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-line bg-card p-4 sm:p-5">
        <p className="max-w-xl text-sm text-muted">{t('sheet.sub')}</p>
        <div className="flex flex-wrap gap-2">
          {lang === 'ar' && (
            <button type="button" onClick={() => setShowSay((v) => !v)} aria-pressed={showSay} className={btn('ghost', 'sm')}>
              <Icon name="mic" className="size-4" />
              {t('sheet.say')}
            </button>
          )}
          <button type="button" onClick={() => window.print()} className={btn('primary', 'sm')}>
            <Icon name="copy" className="size-4" />
            {t('sheet.print')}
          </button>
        </div>
      </div>

      <h2 className="mb-1 text-2xl font-bold">
        {pick(track.name)} · {t('sheet.title')}
      </h2>
      <p className="mb-6 text-sm text-muted">{t('sheet.count', { n: track.lessons.length })}</p>

      <div className="grid gap-6">
        {sections.map((g) => (
          <section key={g.key || 'all'} className="sheet-block rounded-3xl border border-line bg-card p-5 sm:p-6">
            {g.key && <h3 className="mb-3 text-sm font-bold uppercase tracking-wider text-accent-text">{g.key}</h3>}
            <ol className="grid gap-3">
              {g.lessons.map((l) => {
                const line = l.short ? pick(l.short) : clean((l.points[lang] ?? l.points.en)[0] ?? '');
                return (
                  <li key={l.id} className="sheet-item border-b border-line pb-3 last:border-0 last:pb-0">
                    <button type="button" onClick={() => onOpenLesson(l.id)} className="text-start font-semibold hover:text-accent-text">
                      <bdi>{pick(l.title)}</bdi>
                    </button>
                    <p className="mt-1 text-[0.95rem] leading-relaxed text-muted">
                      <Inline text={line} />
                    </p>
                    {showSay && l.say && (
                      <p dir="ltr" lang="en" className="mt-1 text-start text-sm italic leading-relaxed">
                        “{l.say}”
                      </p>
                    )}
                  </li>
                );
              })}
            </ol>
          </section>
        ))}

        {parts.length > 0 && (
          <section className="sheet-block rounded-3xl border border-line bg-card p-5 sm:p-6">
            <h3 className="mb-4 text-lg font-bold">{t('sheet.course')}</h3>
            <div className="grid gap-5">
              {parts.map((p) => (
                <div key={p.id}>
                  {p.title && <h4 className="mb-2 text-sm font-bold uppercase tracking-wider text-accent-text">{pick(p.title)}</h4>}
                  <ul className="grid gap-3 sm:grid-cols-2">
                    {p.chapters.map((c) => (
                      <li key={c.id} className="sheet-item rounded-2xl bg-card-2 p-3">
                        <button type="button" onClick={() => onOpenChapter(c.id)} className="text-start text-sm font-bold hover:text-accent-text">
                          {pick(c.title)}
                        </button>
                        <ul className="mt-1.5 grid gap-1 text-sm text-muted">
                          {(c.summary?.[lang] ?? c.summary?.en ?? []).map((s, i) => (
                            <li key={i} className="flex gap-2">
                              <span aria-hidden="true" className="mt-[0.6em] size-1 shrink-0 rounded-full bg-accent" />
                              <span>
                                <Inline text={clean(s)} />
                              </span>
                            </li>
                          ))}
                        </ul>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
