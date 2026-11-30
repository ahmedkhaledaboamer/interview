import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import Icon from '../components/Icon.jsx';
import RichText, { Inline } from '../components/RichText.jsx';
import { btn } from '../components/buttonStyles.js';
import { useChallenges } from '../challenges/data.js';
import { buildTestProgram, parseTestOutput, runnerLang } from '../challenges/harness.js';
import { useApp } from '../hooks/useApp.jsx';
import { readStorage, writeStorage } from '../hooks/useLocalStorage.js';
import { useRunner } from '../playground/useRunner.js';
import { getTrack } from '../utils/quiz.js';

export const LANG_LABEL = { js: 'JavaScript', ts: 'TypeScript', python: 'Python', php: 'PHP', sql: 'SQL' };
const EXT = { js: 'js', ts: 'ts', python: 'py', php: 'php', sql: 'sql' };
export const LEVEL_STYLE = {
  easy: 'bg-ok/15 text-ok',
  medium: 'bg-accent/15 text-accent-text',
  hard: 'bg-bad/12 text-bad',
};
const LINE_STYLE = { log: 'text-code-fg', warn: 'text-[#febc2e]', error: 'text-[#ff7b72]' };
const codeKey = (id) => `ip.code.${id}`;

const pad = (n) => String(n).padStart(2, '0');
export const fmtTime = (s) => `${pad(Math.floor(s / 60))}:${pad(s % 60)}`;

export function LevelBadge({ level }) {
  const { t } = useApp();
  return <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${LEVEL_STYLE[level]}`}>{t(`ch.level.${level}`)}</span>;
}

export function KindBadge({ kind }) {
  const { t } = useApp();
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold ${
        kind === 'bug' ? 'bg-bad/12 text-bad' : 'bg-card-2 text-muted'
      }`}
    >
      <Icon name={kind === 'bug' ? 'alert' : 'terminal'} className="size-3.5" />
      {t(`ch.kind.${kind}`)}
    </span>
  );
}

/** Counts up from when the page opened; stops once the challenge is solved. */
function useStopwatch(running) {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    if (!running) return undefined;
    const id = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, [running]);
  return seconds;
}

/**
 * Runs the tests for one challenge in the sandbox and reports the outcome.
 * phase: idle | running | finished | crashed | timeout
 */
function useTestRun(challenge) {
  const runner = useRunner(runnerLang(challenge.lang));
  const [phase, setPhase] = useState('idle');
  const parsed = useMemo(() => parseTestOutput(runner.lines), [runner.lines]);
  const { stop } = runner;

  // Finished: every test reported.
  useEffect(() => {
    if (phase === 'running' && parsed.ended) {
      setPhase('finished');
      stop();
    }
  }, [phase, parsed.ended, stop]);

  // Crashed: the program ended (syntax error, top-level exception) before the tests finished.
  useEffect(() => {
    if (phase !== 'running' || parsed.ended) return;
    const signalsDone = challenge.lang === 'python' || challenge.lang === 'php';
    const hasError = runner.lines.some((l) => l.type === 'error');
    if (runner.status === 'done' && (signalsDone || (hasError && parsed.results.length === 0))) {
      setPhase('crashed');
      stop();
    }
  }, [phase, parsed, runner.status, runner.lines, challenge.lang, stop]);

  // Timeout: an infinite loop or a test that never settles.
  useEffect(() => {
    if (phase !== 'running' || runner.status !== 'running') return undefined;
    const id = setTimeout(() => {
      setPhase('timeout');
      stop();
    }, challenge.tests.length * 3000 + 4000);
    return () => clearTimeout(id);
  }, [phase, runner.status, challenge.tests.length, stop]);

  const run = (code) => {
    setPhase('running');
    runner.start(buildTestProgram(challenge.lang, code, challenge.tests, { setup: challenge.setup }));
  };
  const cancel = () => {
    setPhase('idle');
    stop();
  };
  return { run, cancel, phase, parsed, runner };
}

function Editor({ value, onChange, onRun, label, lang }) {
  const lines = value.split('\n').length;
  const onKeyDown = (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      onRun();
      return;
    }
    if (e.key === 'Tab' && !e.shiftKey) {
      e.preventDefault();
      const el = e.currentTarget;
      const { selectionStart: s, selectionEnd: end } = el;
      const indent = lang === 'python' || lang === 'php' ? '    ' : '  ';
      onChange(value.slice(0, s) + indent + value.slice(end));
      requestAnimationFrame(() => {
        el.selectionStart = el.selectionEnd = s + indent.length;
      });
    }
  };
  return (
    <textarea
      aria-label={label}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      onKeyDown={onKeyDown}
      rows={Math.min(Math.max(lines + 2, 12), 30)}
      spellCheck={false}
      autoCapitalize="off"
      autoComplete="off"
      autoCorrect="off"
      className="block w-full resize-y bg-transparent p-4 font-mono text-[13px] leading-relaxed text-code-fg caret-accent outline-none focus-visible:bg-white/[0.03] sm:text-sm"
    />
  );
}

function Results({ challenge, phase, parsed, status, langLabel }) {
  const { t } = useApp();
  const passed = parsed.results.filter((r) => r?.ok).length;
  const total = challenge.tests.length;
  const allPass = phase === 'finished' && passed === total;
  const loading = status === 'loading';

  return (
    <div className="mt-3 overflow-hidden rounded-2xl border border-line" aria-live="polite" data-phase={phase} data-passed={passed}>
      <div className="flex items-center justify-between gap-3 border-b border-line bg-card-2 px-4 py-2.5 text-sm font-semibold">
        <span className="flex items-center gap-2">
          <Icon name="target" className="size-4 text-accent-text" />
          {t('ch.tests')}
        </span>
        {phase === 'running' ? (
          <span className="text-xs text-muted motion-safe:animate-pulse">
            {loading ? t(`pg.loading.${challenge.lang}`) : t('ch.running')}
          </span>
        ) : (
          phase !== 'idle' && (
            <span className={allPass ? 'text-ok' : 'text-bad'}>
              <bdi dir="ltr">{`${passed} / ${total}`}</bdi> {t('ch.passed')}
            </span>
          )
        )}
      </div>

      {phase === 'crashed' && (
        <p className="flex gap-2 border-b border-line bg-bad/8 px-4 py-3 text-sm font-medium text-bad">
          <Icon name="alert" className="mt-0.5 size-4 shrink-0" />
          {t('ch.crashed', { lang: langLabel })}
        </p>
      )}
      {phase === 'timeout' && (
        <p className="flex gap-2 border-b border-line bg-bad/8 px-4 py-3 text-sm font-medium text-bad">
          <Icon name="clock" className="mt-0.5 size-4 shrink-0" />
          {t('ch.timeout')}
        </p>
      )}

      <ul className="divide-y divide-line bg-card">
        {challenge.tests.map((test, i) => {
          const r = parsed.results[i];
          const state = r ? (r.ok ? 'ok' : 'bad') : phase === 'running' ? 'wait' : 'none';
          return (
            <li key={i} data-state={state} className="flex gap-3 px-4 py-2.5 text-sm">
              <span
                className={`mt-0.5 grid size-5 shrink-0 place-items-center rounded-full ${
                  state === 'ok' ? 'bg-ok/15 text-ok' : state === 'bad' ? 'bg-bad/15 text-bad' : 'bg-card-2 text-muted'
                }`}
              >
                {state === 'ok' ? (
                  <Icon name="check" className="size-3.5" strokeWidth={3} />
                ) : state === 'bad' ? (
                  <Icon name="x" className="size-3.5" strokeWidth={3} />
                ) : (
                  <span className={`size-1.5 rounded-full bg-current ${state === 'wait' ? 'motion-safe:animate-pulse' : ''}`} />
                )}
              </span>
              <span className="min-w-0 flex-1">
                <span dir="ltr" className="block break-words font-mono text-[13px]">
                  {test.name}
                </span>
                {r && !r.ok && (
                  <span dir="ltr" className="mt-1 block break-words font-mono text-xs text-bad">
                    {r.msg}
                  </span>
                )}
              </span>
            </li>
          );
        })}
      </ul>

      {parsed.logs.length > 0 && (
        <div className="border-t border-line">
          <p className="bg-card-2 px-4 py-1.5 text-xs font-semibold text-muted">{t('ch.console')}</p>
          <pre dir="ltr" className="max-h-56 overflow-auto bg-code-bg p-4 font-mono text-[13px] leading-relaxed">
            {parsed.logs.map((l, i) => (
              <div key={i} className={`whitespace-pre-wrap break-words ${LINE_STYLE[l.type] ?? LINE_STYLE.log}`}>
                {l.type === 'error' ? '✖ ' : l.type === 'warn' ? '⚠ ' : ''}
                {l.text}
              </div>
            ))}
          </pre>
        </div>
      )}
    </div>
  );
}

function ChallengeView({ challenge, list }) {
  const { t, pick, challenges, recordChallenge } = useApp();
  const navigate = useNavigate();
  const progress = challenges[challenge.id];
  const [code, setCode] = useState(() => readStorage(codeKey(challenge.id), null) ?? challenge.starter);
  const [hintsShown, setHintsShown] = useState(() => progress?.hints ?? 0);
  const [showSolution, setShowSolution] = useState(false);
  const [confirm, setConfirm] = useState(null); // 'solution' | 'reset'
  const solved = !!progress?.solved;
  const seconds = useStopwatch(!solved);
  const { run, cancel, phase, parsed, runner } = useTestRun(challenge);
  const recorded = useRef(false);
  const track = getTrack(challenge.track);
  const langLabel = LANG_LABEL[challenge.lang];
  const target = challenge.minutes * 60;

  // Keep the user's code between visits.
  useEffect(() => {
    const id = setTimeout(() => {
      if (code === challenge.starter) localStorage.removeItem(codeKey(challenge.id));
      else writeStorage(codeKey(challenge.id), code);
    }, 400);
    return () => clearTimeout(id);
  }, [code, challenge]);

  // Record the result of each finished run once.
  useEffect(() => {
    if (phase === 'running') recorded.current = false;
    if (recorded.current || !['finished', 'crashed', 'timeout'].includes(phase)) return;
    recorded.current = true;
    const passed = parsed.results.filter((r) => r?.ok).length;
    const allPass = phase === 'finished' && passed === challenge.tests.length;
    recordChallenge(challenge.id, (prev) => ({
      ...prev,
      attempts: prev.attempts + 1,
      lastRun: { at: Date.now(), passed, total: challenge.tests.length },
      ...(allPass && !prev.solved
        ? { solved: true, solvedAt: Date.now(), seconds, hints: hintsShown, sawSolution: prev.sawSolution }
        : {}),
    }));
  }, [phase, parsed.results, challenge, recordChallenge, seconds, hintsShown]);

  const allPass = phase === 'finished' && parsed.results.filter((r) => r?.ok).length === challenge.tests.length;
  const idx = list.findIndex((c) => c.id === challenge.id);
  const next = list.slice(idx + 1).find((c) => !challenges[c.id]?.solved) ?? list[idx + 1];
  const busy = phase === 'running';

  const revealHint = () => {
    const n = hintsShown + 1;
    setHintsShown(n);
    recordChallenge(challenge.id, (prev) => ({ ...prev, hints: Math.max(prev.hints ?? 0, n) }));
  };
  const revealSolution = () => {
    setShowSolution(true);
    if (!solved) recordChallenge(challenge.id, { sawSolution: true });
  };

  return (
    <div className="mx-auto max-w-7xl px-4 pt-8 pb-20 sm:px-6">
      <nav className="mb-4 flex flex-wrap items-center gap-2 text-sm text-muted">
        <Link to="/challenges" className="inline-flex items-center gap-1.5 hover:text-fg">
          <Icon name="arrowLeft" className="size-4 rtl:rotate-180" />
          {t('ch.all')}
        </Link>
        <span aria-hidden="true">/</span>
        <Link to={`/challenges?track=${challenge.track}`} className="hover:text-fg">
          {pick(track?.name)}
        </Link>
      </nav>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
        {/* Problem */}
        <article className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <LevelBadge level={challenge.level} />
            <KindBadge kind={challenge.kind} />
            <span className="rounded-full border border-line bg-card-2 px-2.5 py-0.5 text-xs font-semibold">
              {pick(challenge.topic)}
            </span>
            {solved && (
              <span className="inline-flex items-center gap-1 rounded-full bg-ok/15 px-2.5 py-0.5 text-xs font-bold text-ok">
                <Icon name="check" className="size-3.5" strokeWidth={3} />
                {t('ch.solved')}
              </span>
            )}
          </div>
          <h1 className="mt-3 text-2xl font-bold leading-snug sm:text-3xl">{pick(challenge.title)}</h1>

          <div className="mt-4 rounded-3xl border border-line bg-card p-5 leading-relaxed sm:p-6">
            {challenge.kind === 'bug' && (
              <p className="mb-3 flex gap-2 rounded-2xl bg-bad/8 p-3 text-sm font-medium text-bad">
                <Icon name="alert" className="mt-0.5 size-4 shrink-0" />
                {t('ch.bugIntro')}
              </p>
            )}
            <RichText blocks={pick(challenge.prompt)} />
            {challenge.setup && (
              <details className="group mt-4 overflow-hidden rounded-2xl border border-line" open>
                <summary className="cursor-pointer list-none bg-card-2 px-4 py-2.5 text-sm font-semibold marker:hidden">
                  <span className="inline-flex items-center gap-2">
                    <Icon name="chevronDown" className="size-4 transition group-open:rotate-180" />
                    {t('ch.schema')}
                  </span>
                </summary>
                <pre dir="ltr" className="max-h-80 overflow-auto bg-code-bg p-4 font-mono text-[12.5px] leading-relaxed text-code-fg">
                  <code>{challenge.setup}</code>
                </pre>
              </details>
            )}
            <p className="mt-4 flex items-center gap-2 text-sm text-muted">
              <Icon name="clock" className="size-4" />
              {t('ch.target', { n: challenge.minutes })}
            </p>
          </div>

          {/* Hints */}
          <section className="mt-4 rounded-3xl border border-line bg-card p-5 sm:p-6">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-bold">{t('ch.hints')}</h2>
              <span className="text-sm text-muted">
                <bdi dir="ltr">{`${hintsShown} / 3`}</bdi>
              </span>
            </div>
            {hintsShown > 0 && (
              <ol className="mt-3 grid gap-2">
                {pick(challenge.hints)
                  .slice(0, hintsShown)
                  .map((h, i) => (
                    <li key={i} className="flex gap-3 rounded-2xl bg-card-2 p-3 text-sm motion-safe:animate-fade-up">
                      <span className="grid size-6 shrink-0 place-items-center rounded-full bg-accent/15 text-xs font-bold text-accent-text">
                        {i + 1}
                      </span>
                      <span>
                        <Inline text={h} />
                      </span>
                    </li>
                  ))}
              </ol>
            )}
            <div className="mt-3 flex flex-wrap gap-2">
              {hintsShown < 3 && (
                <button type="button" onClick={revealHint} className={btn('ghost', 'sm')}>
                  <Icon name="search" className="size-4" />
                  {hintsShown === 0 ? t('ch.hint') : t('ch.nextHint')}
                </button>
              )}
              {!showSolution && (
                <button
                  type="button"
                  onClick={() => (solved ? revealSolution() : setConfirm('solution'))}
                  className={btn('subtle', 'sm')}
                >
                  <Icon name="book" className="size-4" />
                  {t('ch.showSolution')}
                </button>
              )}
            </div>
          </section>

          {(showSolution || allPass) && (
            <section className="mt-4 rounded-3xl border border-accent/40 bg-accent/5 p-5 motion-safe:animate-fade-up sm:p-6">
              <h2 className="flex items-center gap-2 font-bold text-accent-text">
                <Icon name="trophy" className="size-5" />
                {t('ch.explain')}
              </h2>
              <RichText blocks={pick(challenge.explain)} className="mt-3 leading-relaxed" />
              <p className="mt-3 text-sm">
                <span className="font-bold">{t('ch.complexity')}: </span>
                <Inline text={pick(challenge.complexity)} />
              </p>
              <div dir="ltr" className="mt-4 overflow-hidden rounded-2xl border border-line bg-code-bg">
                <p className="border-b border-white/10 px-4 py-2 font-mono text-xs text-white/50">
                  {t('ch.modelSolution')} · solution.{EXT[challenge.lang]}
                </p>
                <pre className="max-h-[28rem] overflow-auto p-4 font-mono text-[13px] leading-relaxed text-code-fg">
                  <code>{challenge.solution}</code>
                </pre>
              </div>
            </section>
          )}
        </article>

        {/* Editor + tests */}
        <section className="min-w-0 lg:sticky lg:top-20 lg:self-start" aria-label={t('ch.editor')}>
          <div dir="ltr" className="overflow-hidden rounded-2xl border border-line bg-code-bg text-code-fg">
            <div className="flex items-center justify-between gap-2 border-b border-white/10 px-4 py-2.5">
              <div className="flex min-w-0 items-center gap-2">
                <span className="size-2.5 rounded-full bg-[#ff5f57]" />
                <span className="size-2.5 rounded-full bg-[#febc2e]" />
                <span className="size-2.5 rounded-full bg-[#28c840]" />
                <span className="ms-2 truncate font-mono text-xs text-white/45">
                  {challenge.kind === 'bug' ? 'buggy' : 'solution'}.{EXT[challenge.lang]} · {langLabel}
                </span>
              </div>
              <span
                className={`rounded-full px-2.5 py-0.5 font-mono text-xs font-semibold ${
                  solved ? 'bg-ok/20 text-[#7ee2a8]' : seconds > target ? 'bg-bad/25 text-[#ff9b94]' : 'bg-white/10 text-white/70'
                }`}
                title={t('ch.timer')}
              >
                {solved && progress?.seconds != null ? fmtTime(progress.seconds) : fmtTime(seconds)} / {fmtTime(target)}
              </span>
            </div>
            <Editor value={code} onChange={setCode} onRun={() => !busy && run(code)} label={t('ch.editor')} lang={challenge.lang} />
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            {busy ? (
              <button type="button" onClick={cancel} className={btn('ghost', 'sm')}>
                <Icon name="stop" className="size-4" />
                {t('pg.stop')}
              </button>
            ) : (
              <button type="button" onClick={() => run(code)} className={btn('primary', 'sm')}>
                <Icon name="play" className="size-4" />
                {t('ch.run')}
              </button>
            )}
            {code !== challenge.starter && (
              <button type="button" onClick={() => setConfirm('reset')} className={btn('subtle', 'sm')}>
                <Icon name="refresh" className="size-4" />
                {t('pg.reset')}
              </button>
            )}
            <span className="text-xs text-muted">{t('pg.shortcut')}</span>
          </div>

          {phase !== 'idle' && (
            <Results challenge={challenge} phase={phase} parsed={parsed} status={runner.status} langLabel={langLabel} />
          )}
          {runner.iframeProps && <iframe key={runner.runId} title="tests" {...runner.iframeProps} className="hidden" />}

          {allPass && (
            <div className="mt-4 rounded-3xl border border-ok/40 bg-ok/10 p-5 text-center motion-safe:animate-fade-up">
              <p className="text-lg font-bold text-ok">{t('ch.allPass')}</p>
              <p className="mt-1 text-sm text-muted">
                {t('ch.yourTime', { time: fmtTime(progress?.seconds ?? seconds), target: challenge.minutes })}
              </p>
              {next && (
                <button type="button" onClick={() => navigate(`/challenges/${next.id}`)} className={btn('primary', 'md', 'mt-4')}>
                  {t('ch.next')}
                  <Icon name="arrowRight" className="size-4 rtl:rotate-180" />
                </button>
              )}
            </div>
          )}
        </section>
      </div>

      <ConfirmDialog
        open={confirm !== null}
        title={confirm === 'reset' ? t('ch.resetTitle') : t('ch.solutionTitle')}
        body={confirm === 'reset' ? t('ch.resetBody') : t('ch.solutionBody')}
        confirmLabel={confirm === 'reset' ? t('pg.reset') : t('ch.showSolution')}
        cancelLabel={t('common.cancel')}
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          if (confirm === 'reset') setCode(challenge.starter);
          else revealSolution();
          setConfirm(null);
        }}
      />
    </div>
  );
}

export default function Challenge() {
  const { id } = useParams();
  const { t } = useApp();
  const { status, list } = useChallenges();
  const challenge = list.find((c) => c.id === id);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [id]);

  if (status === 'loading') {
    return <p className="mx-auto max-w-3xl px-4 py-24 text-center text-muted motion-safe:animate-pulse">{t('ch.loading')}</p>;
  }
  if (!challenge) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-24 text-center sm:px-6">
        <h1 className="text-3xl font-bold">{t('ch.notFound')}</h1>
        <Link to="/challenges" className={btn('primary', 'md', 'mt-8')}>
          {t('ch.all')}
        </Link>
      </div>
    );
  }
  return <ChallengeView key={challenge.id} challenge={challenge} list={list} />;
}
