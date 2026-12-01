import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import Icon from '../components/Icon.jsx';
import ProgressBar from '../components/ProgressBar.jsx';
import { btn } from '../components/buttonStyles.js';
import { useChallenges } from '../challenges/data.js';
import { useApp } from '../hooks/useApp.jsx';
import { useDueCount } from '../hooks/useDueCount.js';
import {
  MINUTES,
  ROLES,
  buildToday,
  isTaskDone,
  mostMissed,
  planWork,
  readiness,
  remainingMinutes,
  roleTracks,
  taskLink,
  weakTopics,
} from '../utils/plan.js';
import { tracks, useTracks } from '../utils/quiz.js';
import { addDays, daysBetween, today } from '../utils/review.js';

let learnIndexCache = null;
function useLearnIndex() {
  const [index, setIndex] = useState(learnIndexCache);
  useEffect(() => {
    if (learnIndexCache) return undefined;
    let alive = true;
    import('../data/learn-index.json').then((m) => {
      learnIndexCache = m.default;
      if (alive) setIndex(m.default);
    });
    return () => {
      alive = false;
    };
  }, []);
  return index;
}

const TASK_ICON = { chapter: 'terminal', lesson: 'book', challenge: 'edit', quiz: 'target', review: 'refresh', mock: 'mic', exam: 'flag' };

function scoreTone(score) {
  if (score >= 75) return 'text-ok';
  if (score >= 40) return 'text-accent-text';
  return 'text-bad';
}

function Setup({ initial, onSave, onCancel }) {
  const { t, pick } = useApp();
  const [role, setRole] = useState(initial?.role ?? 'frontend');
  const [custom, setCustom] = useState(initial?.tracks ?? ['js']);
  const [date, setDate] = useState(initial?.date ?? addDays(today(), 14));
  const [minutes, setMinutes] = useState(initial?.minutes ?? 60);
  const chosen = role === 'custom' ? custom : ROLES[role];
  const valid = chosen.length > 0 && (!date || date >= today());

  return (
    <section className="rounded-3xl border border-line bg-card p-5 sm:p-8">
      <h2 className="text-xl font-bold">{t('plan.setupTitle')}</h2>
      <p className="mt-1 text-muted">{t('plan.setupSub')}</p>

      <fieldset className="mt-6">
        <legend className="mb-3 font-semibold">{t('plan.role')}</legend>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {[...Object.keys(ROLES), 'custom'].map((r) => (
            <label
              key={r}
              className={`cursor-pointer rounded-2xl border p-3 transition ${
                role === r ? 'border-accent bg-accent/10' : 'border-line hover:border-line-strong'
              }`}
            >
              <input type="radio" name="role" value={r} checked={role === r} onChange={() => setRole(r)} className="sr-only" />
              <span className="block font-bold">{t(`plan.role.${r}`)}</span>
              <span dir="ltr" className="mt-1 block text-xs text-muted">
                {r === 'custom' ? t('plan.role.customSub') : ROLES[r].filter((id) => id !== 'all').join(' · ')}
              </span>
            </label>
          ))}
        </div>
        {role === 'custom' && (
          <div className="mt-3 flex flex-wrap gap-2">
            {tracks.map((tr) => {
              const on = custom.includes(tr.id);
              return (
                <button
                  key={tr.id}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setCustom((list) => (on ? list.filter((x) => x !== tr.id) : [...list, tr.id]))}
                  className={`rounded-full px-3 py-1.5 text-sm font-medium transition ${
                    on ? 'bg-accent text-accent-fg' : 'border border-line text-muted hover:text-fg'
                  }`}
                >
                  {tr.id === 'all' ? t('plan.general') : pick(tr.name)}
                </button>
              );
            })}
          </div>
        )}
      </fieldset>

      <div className="mt-6 grid gap-6 sm:grid-cols-2">
        <label className="block">
          <span className="mb-2 block font-semibold">{t('plan.date')}</span>
          <input
            type="date"
            value={date}
            min={today()}
            onChange={(e) => setDate(e.target.value)}
            className="w-full rounded-2xl border border-line bg-bg px-4 py-2.5 outline-none focus:border-accent"
          />
          <span className="mt-1 block text-xs text-muted">{t('plan.dateHint')}</span>
        </label>
        <fieldset>
          <legend className="mb-2 font-semibold">{t('plan.minutes')}</legend>
          <div className="flex flex-wrap gap-2">
            {MINUTES.map((m) => (
              <button
                key={m}
                type="button"
                aria-pressed={minutes === m}
                onClick={() => setMinutes(m)}
                className={`rounded-full px-4 py-2 text-sm font-semibold transition ${
                  minutes === m ? 'bg-accent text-accent-fg' : 'border border-line text-muted hover:text-fg'
                }`}
              >
                {t('ch.min', { n: m })}
              </button>
            ))}
          </div>
        </fieldset>
      </div>

      <div className="mt-8 flex flex-wrap gap-3">
        <button
          type="button"
          disabled={!valid}
          onClick={() => onSave({ role, tracks: role === 'custom' ? custom : undefined, date: date || null, minutes })}
          className={btn('primary')}
        >
          <Icon name="flag" className="size-4" />
          {t('plan.save')}
        </button>
        {onCancel && (
          <button type="button" onClick={onCancel} className={btn('ghost')}>
            {t('common.cancel')}
          </button>
        )}
      </div>
    </section>
  );
}

function TodayCard({ plan, setPlan, state, learnIndex, list, due, onEdit }) {
  const { t, pick } = useApp();
  const tasks = plan.today?.tasks ?? [];
  const done = tasks.filter((task) => isTaskDone(task, state, plan, due)).length;
  const left = plan.date ? daysBetween(today(), plan.date) : null;
  const work = planWork(plan, state, learnIndex, list);
  const remaining = remainingMinutes(work);
  const available = left === null ? null : Math.max(1, left) * plan.minutes;
  const needed = left === null ? null : Math.ceil(remaining / Math.max(1, left) / 5) * 5;
  const pace = available === null ? null : remaining <= available ? 'ok' : remaining <= available * 1.5 ? 'tight' : 'behind';

  const toggle = (id) =>
    setPlan((p) => {
      const checked = p.today.checked ?? [];
      return { ...p, today: { ...p.today, checked: checked.includes(id) ? checked.filter((x) => x !== id) : [...checked, id] } };
    });
  const regenerate = () => setPlan((p) => ({ ...p, today: buildToday(p, state, learnIndex, list, due) }));

  return (
    <section className="rounded-3xl border border-line bg-card p-5 sm:p-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-accent-text">
            {t(`plan.role.${plan.role}`)} · {t('ch.min', { n: plan.minutes })} {t('plan.perDay')}
          </p>
          <h2 className="mt-1 text-2xl font-bold">
            {left === null
              ? t('plan.noDate')
              : left === 0
                ? t('plan.dayOf')
                : left < 0
                  ? t('plan.past')
                  : t('plan.daysLeft', { n: left })}
          </h2>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={regenerate} className={btn('ghost', 'sm')}>
            <Icon name="refresh" className="size-4" />
            {t('plan.refresh')}
          </button>
          <button type="button" onClick={onEdit} className={btn('subtle', 'sm')}>
            <Icon name="edit" className="size-4" />
            {t('plan.edit')}
          </button>
        </div>
      </div>

      {pace && left > 0 && (
        <p
          className={`mt-4 flex gap-2 rounded-2xl p-3 text-sm font-medium ${
            pace === 'ok' ? 'bg-ok/10 text-ok' : pace === 'tight' ? 'bg-accent/12 text-accent-text' : 'bg-bad/10 text-bad'
          }`}
        >
          <Icon name={pace === 'ok' ? 'check' : 'alert'} className="mt-0.5 size-4 shrink-0" />
          {pace === 'ok'
            ? t('plan.paceOk', { h: Math.round(remaining / 60) })
            : t('plan.paceBehind', { h: Math.round(remaining / 60), n: needed })}
        </p>
      )}

      <div className="mt-6 flex items-center justify-between gap-3">
        <h3 className="font-bold">{t('plan.today')}</h3>
        <span className="text-sm text-muted">
          <bdi dir="ltr">{`${done} / ${tasks.length}`}</bdi>
        </span>
      </div>
      <ProgressBar value={tasks.length ? (done / tasks.length) * 100 : 0} label={t('plan.today')} className="mt-2" />

      {tasks.length === 0 ? (
        <p className="mt-4 text-muted">{t('plan.nothing')}</p>
      ) : (
        <ul className="mt-4 grid gap-2">
          {tasks.map((task) => {
            const ok = isTaskDone(task, state, plan, due);
            const trackName = task.track ? (task.track === 'all' ? t('plan.general') : pick(tracks.find((x) => x.id === task.track)?.name)) : '';
            return (
              <li
                key={task.id}
                className={`flex items-center gap-3 rounded-2xl border p-3 transition ${ok ? 'border-ok/30 bg-ok/5' : 'border-line'}`}
              >
                <button
                  type="button"
                  onClick={() => toggle(task.id)}
                  aria-pressed={ok}
                  aria-label={t('plan.markDone')}
                  className={`grid size-7 shrink-0 place-items-center rounded-full border-2 transition ${
                    ok ? 'border-ok bg-ok text-white' : 'border-line hover:border-accent'
                  }`}
                >
                  {ok && <Icon name="check" className="size-4" strokeWidth={3} />}
                </button>
                <Icon name={TASK_ICON[task.type]} className="size-4 shrink-0 text-accent-text" />
                <Link to={taskLink(task)} className={`min-w-0 flex-1 hover:text-accent-text ${ok ? 'text-muted line-through' : ''}`}>
                  <span className="block text-xs font-semibold text-muted no-underline">
                    {t(`plan.task.${task.type}`, { n: task.count ?? '' })}
                    {trackName ? ` · ${trackName}` : ''}
                  </span>
                  <span className="block truncate font-medium">{task.title ? pick(task.title) : trackName || t(`plan.task.${task.type}`)}</span>
                </Link>
                <span className="shrink-0 text-xs text-muted">{t('ch.min', { n: task.minutes })}</span>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

export default function Plan() {
  const app = useApp();
  const { t, pick, plan, setPlan, reviewQueue, challenges } = app;
  const learnIndex = useLearnIndex();
  const { status, list } = useChallenges();
  const due = useDueCount();
  const [editing, setEditing] = useState(false);
  const ready = learnIndex && status !== 'loading';
  const state = app;

  // Freeze a fresh task list once per day.
  useEffect(() => {
    if (!ready || !plan || plan.today?.day === today()) return;
    setPlan((p) => (p && p.today?.day !== today() ? { ...p, today: buildToday(p, state, learnIndex, list, due) } : p));
  }, [ready, plan, setPlan, state, learnIndex, list, due]);

  const scores = useMemo(() => (ready ? readiness(state, learnIndex, list) : []), [ready, state, learnIndex, list]);
  const planIds = plan ? roleTracks(plan) : [];
  const shownScores = plan ? [...scores].sort((a, b) => planIds.includes(b.track.id) - planIds.includes(a.track.id)) : scores;
  const topics = useMemo(() => weakTopics(list, challenges), [list, challenges]);
  // Quiz questions need their track's full content to show the question text.
  const missedTrackIds = useMemo(
    () => mostMissed(reviewQueue).filter((m) => m.entry.kind === 'quiz').map((m) => m.entry.track.id),
    [reviewQueue],
  );
  const { data: missedTracks } = useTracks(missedTrackIds);
  const missed = useMemo(
    () => mostMissed(reviewQueue).filter((m) => m.entry.kind !== 'quiz' || m.entry.full),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [reviewQueue, missedTracks],
  );
  const focus = planIds.length ? scores.filter((s) => planIds.includes(s.track.id)) : scores;
  // On a tie, point at a real track before the general questions.
  const weakest = [...focus].sort((a, b) => a.score - b.score || (a.track.id === 'all') - (b.track.id === 'all'))[0];
  const overall = focus.length ? Math.round(focus.reduce((n, s) => n + s.score, 0) / focus.length) : 0;

  const save = (settings) => {
    const next = { ...settings };
    next.today = buildToday(next, state, learnIndex, list, due);
    setPlan(next);
    setEditing(false);
  };

  return (
    <div className="mx-auto max-w-5xl px-4 pt-10 pb-20 sm:px-6">
      <header className="mb-8">
        <p className="text-sm font-medium text-accent-text">{t('plan.kicker')}</p>
        <h1 className="mt-2 text-3xl font-bold sm:text-4xl">{t('plan.title')}</h1>
        <p className="mt-2 max-w-2xl text-muted">{t('plan.sub')}</p>
      </header>

      {!ready ? (
        <p className="text-muted motion-safe:animate-pulse">{t('ch.loading')}</p>
      ) : (
        <div className="grid gap-6">
          {!plan || editing ? (
            <Setup initial={plan} onSave={save} onCancel={plan ? () => setEditing(false) : null} />
          ) : (
            <TodayCard
              plan={plan}
              setPlan={setPlan}
              state={state}
              learnIndex={learnIndex}
              list={list}
              due={due}
              onEdit={() => setEditing(true)}
            />
          )}

          {/* Readiness */}
          <section className="rounded-3xl border border-line bg-card p-5 sm:p-8">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <h2 className="text-xl font-bold">{t('plan.readiness')}</h2>
                <p className="mt-1 text-sm text-muted">{t('plan.readinessSub')}</p>
              </div>
              <p className={`font-display text-4xl font-bold ${scoreTone(overall)}`}>
                <bdi dir="ltr">{overall}%</bdi>
              </p>
            </div>
            {weakest && weakest.score < 75 && (
              <p className="mt-4 flex flex-wrap items-center gap-2 rounded-2xl bg-accent/10 p-3 text-sm">
                <Icon name="target" className="size-4 text-accent-text" />
                <span>
                  {t('plan.startHere', {
                    name: weakest.track.id === 'all' ? t('plan.general') : pick(weakest.track.name),
                  })}
                </span>
                <Link to={`/track/${weakest.track.id}`} className="font-bold text-accent-text underline-offset-4 hover:underline">
                  {t('plan.open')}
                </Link>
              </p>
            )}
            <ul className="mt-6 grid gap-3 sm:grid-cols-2">
              {shownScores.map(({ track, score, parts, open }) => (
                <li
                  key={track.id}
                  className={`rounded-2xl border p-4 ${planIds.includes(track.id) ? 'border-accent/40' : 'border-line'}`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <Link to={`/track/${track.id}`} className="font-bold hover:text-accent-text">
                      {track.id === 'all' ? t('plan.general') : pick(track.name)}
                    </Link>
                    <span className={`font-display text-xl font-bold ${scoreTone(score)}`}>
                      <bdi dir="ltr">{score}%</bdi>
                    </span>
                  </div>
                  <ProgressBar value={score} label={pick(track.name)} className="mt-2" />
                  <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1 text-xs text-muted">
                    {parts.map((p) => (
                      <div key={p.key} className="flex justify-between gap-2">
                        <dt>{t(`plan.part.${p.key}`)}</dt>
                        <dd>
                          <bdi dir="ltr">{p.key === 'quiz' ? `${p.done}%` : `${p.done}/${p.total}`}</bdi>
                        </dd>
                      </div>
                    ))}
                    {open > 0 && (
                      <div className="flex justify-between gap-2 text-bad">
                        <dt>{t('plan.part.open')}</dt>
                        <dd>{open}</dd>
                      </div>
                    )}
                  </dl>
                </li>
              ))}
            </ul>
          </section>

          {/* Weak spots */}
          <section className="rounded-3xl border border-line bg-card p-5 sm:p-8">
            <h2 className="text-xl font-bold">{t('plan.weak')}</h2>
            <p className="mt-1 text-sm text-muted">{t('plan.weakSub')}</p>
            {topics.length === 0 && missed.length === 0 ? (
              <p className="mt-6 rounded-2xl border border-dashed border-line p-6 text-center text-muted">{t('plan.weakEmpty')}</p>
            ) : (
              <div className="mt-6 grid gap-6 md:grid-cols-2">
                <div>
                  <h3 className="mb-3 text-sm font-bold uppercase tracking-wider text-accent-text">{t('plan.weakTopics')}</h3>
                  {topics.length === 0 ? (
                    <p className="text-sm text-muted">{t('plan.noWeakTopics')}</p>
                  ) : (
                    <ul className="grid gap-2">
                      {topics.slice(0, 8).map((row) => (
                        <li key={row.key} className="flex items-center justify-between gap-3 rounded-2xl bg-card-2 p-3">
                          <span className="min-w-0">
                            <span className="block font-semibold">{pick(row.topic)}</span>
                            <span className="text-xs text-muted">
                              <span dir="ltr" className="font-mono uppercase">
                                {row.track}
                              </span>{' '}
                              · {t('plan.topicStats', { s: row.solved, n: row.total, x: row.struggled })}
                            </span>
                          </span>
                          {row.next && (
                            <Link to={`/challenges/${row.next.id}`} className={btn('ghost', 'sm', 'shrink-0')}>
                              {t('plan.practice')}
                            </Link>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
                <div>
                  <h3 className="mb-3 text-sm font-bold uppercase tracking-wider text-accent-text">{t('plan.missed')}</h3>
                  {missed.length === 0 ? (
                    <p className="text-sm text-muted">{t('plan.noMissed')}</p>
                  ) : (
                    <ul className="grid gap-2">
                      {missed.map(({ entry, misses }) => {
                        const text = entry.kind === 'quiz' ? pick(entry.item.question) : pick(entry.lesson.title);
                        const to =
                          entry.kind === 'quiz' ? `/track/${entry.track.id}?tab=quiz` : `/track/${entry.track.id}?lesson=${entry.lesson.id}`;
                        return (
                          <li key={entry.key}>
                            <Link to={to} className="flex items-start gap-3 rounded-2xl bg-card-2 p-3 hover:text-accent-text">
                              <span className="grid size-6 shrink-0 place-items-center rounded-full bg-bad/15 text-xs font-bold text-bad">
                                {misses}
                              </span>
                              <span className="min-w-0 text-sm">
                                <span className="line-clamp-2">
                                  <bdi>{text}</bdi>
                                </span>
                                <span className="text-xs text-muted">
                                  {entry.track.id === 'all' ? t('plan.general') : pick(entry.track.name)} · {t(`plan.kind.${entry.kind}`)}
                                </span>
                              </span>
                            </Link>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
