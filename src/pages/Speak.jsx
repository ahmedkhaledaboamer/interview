import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import Icon from '../components/Icon.jsx';
import ProgressBar from '../components/ProgressBar.jsx';
import { btn } from '../components/buttonStyles.js';
import phrases from '../data/phrases.json';
import { useApp } from '../hooks/useApp.jsx';
import { readStorage, useLocalStorage } from '../hooks/useLocalStorage.js';
import { speak, useSpeech } from '../hooks/useSpeech.js';
import { speechSupport } from '../utils/interview.js';
import Loading from '../components/Loading.jsx';
import { fullTrack, tracks, useTracks } from '../utils/quiz.js';
import { compare, sentences } from '../utils/speaking.js';

const EMPTY = {};

// ---------------------------------------------------------------------------------------------
// "Your story": fill a few fields, get an English answer to practise.

const INTRO_FIELDS = ['name', 'jobTitle', 'years', 'stack', 'company', 'achievement', 'enjoy', 'looking'];
const PROJECT_FIELDS = ['project', 'what', 'role', 'stack', 'challenge', 'action', 'result', 'learned'];

// Lower-cases the first letter to continue a sentence, but keeps "I", "I'm" and acronyms (API, AWS) as they are.
const lower = (s) => (!s || /^(I\b|I'|[A-Z]{2})/.test(s) ? s : s.charAt(0).toLowerCase() + s.slice(1));
const end = (s) => (/[.!?]$/.test(s) ? s : `${s}.`);

export function buildIntro(f) {
  const v = (k) => (f[k] ?? '').trim();
  const out = [];
  if (v('name')) out.push(`Hi, I'm ${v('name')}.`);
  if (v('jobTitle')) {
    let s = `I'm a ${v('jobTitle')}`;
    if (v('years')) s += ` with ${v('years')} years of experience`;
    if (v('stack')) s += `, mainly working with ${v('stack')}`;
    out.push(end(s));
  } else if (v('stack')) out.push(end(`I mainly work with ${v('stack')}`));
  if (v('company')) out.push(end(`Right now I work at ${v('company')}${v('achievement') ? `, where ${lower(v('achievement'))}` : ''}`));
  else if (v('achievement')) out.push(end(`Recently, ${lower(v('achievement'))}`));
  if (v('enjoy')) out.push(end(`What I enjoy most is ${lower(v('enjoy'))}`));
  if (v('looking')) out.push(end(`Now I'm looking for ${lower(v('looking'))}, and that's why this role caught my attention`));
  return out.join(' ');
}

export function buildProject(f) {
  const v = (k) => (f[k] ?? '').trim();
  const out = [];
  if (v('project')) out.push(end(`One project I'm proud of is ${v('project')}${v('what') ? `, ${lower(v('what'))}` : ''}`));
  if (v('role')) out.push(end(`I was the ${lower(v('role'))}${v('stack') ? `, and we built it with ${v('stack')}` : ''}`));
  else if (v('stack')) out.push(end(`We built it with ${v('stack')}`));
  if (v('challenge')) out.push(end(`The biggest challenge was ${lower(v('challenge'))}`));
  if (v('action')) out.push(end(`To solve it, I ${lower(v('action')).replace(/^i\s+/, '')}`));
  if (v('result')) out.push(end(`As a result, ${lower(v('result'))}`));
  if (v('learned')) out.push(end(`Looking back, ${lower(v('learned'))}`));
  return out.join(' ');
}

function StoryForm({ kind, fields, values, onChange }) {
  const { t } = useApp();
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {fields.map((k) => (
        <label key={k} className={`block ${['achievement', 'challenge', 'action', 'result', 'what'].includes(k) ? 'sm:col-span-2' : ''}`}>
          <span className="mb-1 block text-sm font-semibold">{t(`story.${kind}.${k}`)}</span>
          <input
            dir="ltr"
            lang="en"
            value={values[k] ?? ''}
            onChange={(e) => onChange({ ...values, [k]: e.target.value })}
            placeholder={t(`story.${kind}.${k}.ph`)}
            className="w-full rounded-2xl border border-line bg-bg px-4 py-2.5 text-start text-sm outline-none focus:border-accent"
          />
        </label>
      ))}
    </div>
  );
}

function StoryOutput({ text, onPractice }) {
  const { t } = useApp();
  const [copied, setCopied] = useState(false);
  if (!text) return <p className="rounded-2xl border border-dashed border-line p-5 text-center text-sm text-muted">{t('story.empty')}</p>;
  return (
    <div className="rounded-2xl border-s-4 border-s-accent bg-card-2 p-4 sm:p-5">
      <p dir="ltr" lang="en" className="text-start text-base leading-relaxed sm:text-lg">
        {text}
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" onClick={() => speak(text)} className={btn('ghost', 'sm')}>
          <Icon name="volume" className="size-4" />
          {t('speak.listen')}
        </button>
        <button
          type="button"
          onClick={() => {
            navigator.clipboard?.writeText(text);
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          }}
          className={btn('ghost', 'sm')}
        >
          <Icon name={copied ? 'check' : 'copy'} className="size-4" />
          {copied ? t('code.copied') : t('code.copy')}
        </button>
        <button type="button" onClick={onPractice} className={btn('primary', 'sm')}>
          <Icon name="mic" className="size-4" />
          {t('story.practice')}
        </button>
      </div>
    </div>
  );
}

function StoryTab({ onPractice }) {
  const { t } = useApp();
  const [story, setStory] = useLocalStorage('ip.story', { intro: {}, project: {} });
  const intro = buildIntro(story.intro);
  const project = buildProject(story.project);
  return (
    <div className="grid gap-6">
      <section className="rounded-3xl border border-line bg-card p-5 sm:p-8">
        <h2 className="text-xl font-bold">{t('story.intro.title')}</h2>
        <p className="mt-1 text-sm text-muted">{t('story.intro.sub')}</p>
        <div className="mt-5">
          <StoryForm kind="intro" fields={INTRO_FIELDS} values={story.intro} onChange={(intro) => setStory((s) => ({ ...s, intro }))} />
        </div>
        <div className="mt-5">
          <StoryOutput text={intro} onPractice={onPractice} />
        </div>
      </section>
      <section className="rounded-3xl border border-line bg-card p-5 sm:p-8">
        <h2 className="text-xl font-bold">{t('story.project.title')}</h2>
        <p className="mt-1 text-sm text-muted">{t('story.project.sub')}</p>
        <div className="mt-5">
          <StoryForm kind="project" fields={PROJECT_FIELDS} values={story.project} onChange={(project) => setStory((s) => ({ ...s, project }))} />
        </div>
        <div className="mt-5">
          <StoryOutput text={project} onPractice={onPractice} />
        </div>
      </section>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------
// Pronunciation practice.

function useSources(custom, loadedId) {
  const { pick, t } = useApp();
  return useMemo(() => {
    const list = [
      {
        id: 'phrases',
        label: t('speak.phrases'),
        items: phrases.flatMap((g) => g.items.map((it) => ({ text: it.en, hint: it, group: g.group }))),
      },
    ];
    if (custom.length) list.push({ id: 'story', label: t('speak.story'), items: custom.map((text) => ({ text })) });
    for (const meta of tracks) {
      if (!meta.lessons.some((l) => l.hasSay)) continue;
      // null until the track's full content has loaded.
      const tr = fullTrack(meta.id);
      const items = tr
        ? tr.lessons.flatMap((l) => (l.say ? sentences(l.say).map((text) => ({ text, title: l.title })) : []))
        : null;
      list.push({ id: meta.id, label: meta.id === 'all' ? t('plan.general') : pick(meta.name), items });
    }
    return list;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [custom, pick, t, loadedId]);
}

function Practice({ item, onNext, onPrev, index, total, best, onScore }) {
  const { t, pick, lang } = useApp();
  const support = useMemo(speechSupport, []);
  const sp = useSpeech({ lang: 'en-US' });
  const heard = `${sp.finalText} ${sp.interim}`.trim();
  const result = !sp.listening && sp.finalText ? compare(item.text, sp.finalText) : null;

  useEffect(() => {
    if (result) onScore(result.score);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [result?.score]);

  return (
    <section className="rounded-3xl border border-line bg-card p-5 sm:p-8">
      <div className="flex items-center justify-between gap-3 text-sm text-muted">
        <span>
          {item.group ? pick(item.group) : item.title ? <bdi>{pick(item.title)}</bdi> : ''}
        </span>
        <span>
          <bdi dir="ltr">{`${index + 1} / ${total}`}</bdi>
          {best != null && <span className="ms-3 font-semibold text-ok">{t('speak.best', { n: best })}</span>}
        </span>
      </div>

      <p dir="ltr" lang="en" className="mt-5 text-start text-2xl font-semibold leading-relaxed sm:text-3xl">
        {result
          ? result.tokens.map((tok, i) => (
              <span key={i} className={tok.ok ? 'text-ok' : 'rounded bg-bad/15 text-bad underline decoration-wavy underline-offset-4'}>
                {tok.text}{' '}
              </span>
            ))
          : item.text}
      </p>
      {item.hint && lang === 'ar' && <p className="mt-2 text-muted">{item.hint.ar}</p>}

      <div className="mt-6 flex flex-wrap gap-2">
        {support.synthesis && (
          <>
            <button type="button" onClick={() => speak(item.text)} className={btn('ghost', 'sm')}>
              <Icon name="volume" className="size-4" />
              {t('speak.listen')}
            </button>
            <button type="button" onClick={() => speak(item.text, { rate: 0.7 })} className={btn('ghost', 'sm')}>
              <Icon name="volume" className="size-4" />
              {t('speak.slow')}
            </button>
          </>
        )}
        {support.recognition ? (
          sp.listening ? (
            <button type="button" onClick={sp.stop} className={btn('danger', 'sm')}>
              <Icon name="stop" className="size-4" />
              {t('speak.stop')}
            </button>
          ) : (
            <button type="button" onClick={sp.start} className={btn('primary', 'sm')}>
              <Icon name="mic" className="size-4" />
              {sp.finalText ? t('speak.again') : t('speak.say')}
            </button>
          )
        ) : (
          <p className="flex items-center gap-2 text-sm text-muted">
            <Icon name="alert" className="size-4" />
            {t('speak.noMic')}
          </p>
        )}
      </div>

      {sp.listening && (
        <p dir="ltr" className="mt-4 min-h-6 text-start text-muted motion-safe:animate-pulse">
          {heard || t('speak.listening')}
        </p>
      )}
      {sp.error && <p className="mt-3 text-sm text-bad">{t(`mock.err.${sp.error}`)}</p>}

      {result && (
        <div className="mt-5 rounded-2xl bg-card-2 p-4" aria-live="polite">
          <div className="flex items-center justify-between gap-3">
            <p className="font-bold">
              {result.score >= 90 ? t('speak.great') : result.score >= 70 ? t('speak.good') : t('speak.tryAgain')}
            </p>
            <p className={`font-display text-2xl font-bold ${result.score >= 90 ? 'text-ok' : result.score >= 70 ? 'text-accent-text' : 'text-bad'}`}>
              <bdi dir="ltr">{result.score}%</bdi>
            </p>
          </div>
          <ProgressBar value={result.score} label={t('speak.score')} className="mt-2" />
          <p className="mt-3 text-sm text-muted">
            {t('speak.heard')}{' '}
            <span dir="ltr" lang="en" className="text-fg">
              “{sp.finalText}”
            </span>
          </p>
          {sp.audioUrl && <audio controls src={sp.audioUrl} className="mt-3 w-full" />}
        </div>
      )}

      <div className="mt-6 flex justify-between gap-2 border-t border-line pt-5">
        <button type="button" onClick={onPrev} disabled={index === 0} className={btn('ghost', 'sm')}>
          <Icon name="arrowLeft" className="size-4" />
          {t('study.prev')}
        </button>
        <button type="button" onClick={onNext} disabled={index >= total - 1} className={btn('ghost', 'sm')}>
          {t('study.next')}
          <Icon name="arrowRight" className="size-4" />
        </button>
      </div>
    </section>
  );
}

function PracticeTab({ initialSource }) {
  const { t } = useApp();
  // The sentences of the user's own story (saved on the "Your story" tab).
  const custom = useMemo(() => {
    const story = readStorage('ip.story', { intro: {}, project: {} });
    return [...sentences(buildIntro(story.intro ?? {})), ...sentences(buildProject(story.project ?? {}))];
  }, []);
  const [sourceId, setSourceId] = useState(initialSource ?? 'phrases');
  const isTrack = tracks.some((tr) => tr.id === sourceId);
  const { data, error, retry } = useTracks(isTrack ? [sourceId] : []);
  const sources = useSources(custom, data ? sourceId : null);
  const source = sources.find((s) => s.id === sourceId) ?? sources[0];
  const [index, setIndex] = useState(0);
  const [scores, setScores] = useLocalStorage('ip.speak', EMPTY);
  const items = source.items ?? [];
  const item = items[Math.min(index, items.length - 1)];
  const practised = items.filter((it) => scores[it.text] >= 80).length;

  useEffect(() => setIndex(0), [sourceId]);

  return (
    <div className="grid gap-5">
      <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
        {sources.map((s) => (
          <button
            key={s.id}
            type="button"
            aria-pressed={s.id === source.id}
            onClick={() => setSourceId(s.id)}
            className={`shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 text-sm font-medium transition ${
              s.id === source.id ? 'bg-accent text-accent-fg' : 'border border-line bg-card text-muted hover:text-fg'
            }`}
          >
            {s.label}
          </button>
        ))}
      </div>
      {!source.items ? (
        <Loading error={error} onRetry={retry} />
      ) : (
      <>
      <div className="flex items-center gap-3 text-sm text-muted">
        <span>{t('speak.progress', { n: practised, total: source.items.length })}</span>
        <ProgressBar value={(practised / source.items.length) * 100} label={t('speak.progress', { n: practised, total: source.items.length })} className="max-w-xs" />
      </div>
      <Practice
        key={`${source.id}-${index}`}
        item={item}
        index={index}
        total={source.items.length}
        best={scores[item.text]}
        onScore={(score) => setScores((s) => (score > (s[item.text] ?? -1) ? { ...s, [item.text]: score } : s))}
        onNext={() => setIndex((i) => Math.min(i + 1, source.items.length - 1))}
        onPrev={() => setIndex((i) => Math.max(i - 1, 0))}
      />
      </>
      )}
    </div>
  );
}

export default function Speak() {
  const { t } = useApp();
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') === 'story' ? 'story' : 'practice';
  const [fromStory, setFromStory] = useState(false);

  return (
    <div className="mx-auto max-w-4xl px-4 pt-10 pb-20 sm:px-6">
      <header className="mb-6">
        <p className="text-sm font-medium text-accent-text">{t('speak.kicker')}</p>
        <h1 className="mt-2 text-3xl font-bold sm:text-4xl">{t('speak.title')}</h1>
        <p className="mt-2 max-w-2xl text-muted">{t('speak.sub')}</p>
      </header>
      <div role="tablist" className="mb-6 inline-flex rounded-full border border-line bg-card p-1">
        {['practice', 'story'].map((name) => (
          <button
            key={name}
            type="button"
            role="tab"
            aria-selected={tab === name}
            onClick={() => setParams(name === 'story' ? { tab: 'story' } : {}, { replace: true })}
            className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition ${
              tab === name ? 'bg-accent text-accent-fg' : 'text-muted hover:text-fg'
            }`}
          >
            <Icon name={name === 'story' ? 'edit' : 'mic'} className="size-4" />
            {t(`speak.tab.${name}`)}
          </button>
        ))}
      </div>
      {tab === 'story' ? (
        <StoryTab
          onPractice={() => {
            setFromStory(true);
            setParams({}, { replace: true });
          }}
        />
      ) : (
        <PracticeTab initialSource={fromStory ? 'story' : undefined} />
      )}
    </div>
  );
}
