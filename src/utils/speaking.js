// Helpers for the English speaking trainer: splitting text into sentences and scoring what was said.

const NUM = { 0: 'zero', 1: 'one', 2: 'two', 3: 'three', 4: 'four', 5: 'five', 6: 'six', 7: 'seven', 8: 'eight', 9: 'nine', 10: 'ten' };
const CONTRACTIONS = {
  "i'm": 'i am', "i've": 'i have', "i'd": 'i would', "i'll": 'i will', "you're": 'you are', "we're": 'we are', "we've": 'we have',
  "they're": 'they are', "it's": 'it is', "that's": 'that is', "there's": 'there is', "what's": 'what is', "let's": 'let us',
  "don't": 'do not', "doesn't": 'does not', "didn't": 'did not', "isn't": 'is not', "aren't": 'are not', "wasn't": 'was not',
  "haven't": 'have not', "hasn't": 'has not', "can't": 'can not', "cannot": 'can not', "won't": 'will not', "wouldn't": 'would not',
  "shouldn't": 'should not', "couldn't": 'could not', "here's": 'here is', "we'll": 'we will', "you'll": 'you will',
};

/** Lower-case words without punctuation; contractions expanded, hyphens split, small numbers spelled out. */
export function words(text) {
  return String(text)
    .toLowerCase()
    .replace(/[’`]/g, "'")
    .replace(/[^a-z0-9'+#.\s-]/g, ' ')
    .split(/[\s-]+/)
    .map((w) => w.replace(/^[.']+|[.']+$/g, ''))
    .filter(Boolean)
    .flatMap((w) => (CONTRACTIONS[w] ?? NUM[w] ?? w).split(' '));
}

/** Splits a paragraph into sentences that are comfortable to say in one breath. */
export function sentences(text) {
  return String(text)
    .split(/(?<=[.!?])\s+(?=[A-Z0-9"“])/)
    .map((s) => s.trim())
    .filter((s) => words(s).length >= 3);
}

/**
 * Aligns the target sentence with what was heard (longest common subsequence on words).
 * Returns the displayed tokens with `ok` flags and the share of target words that were said.
 */
export function compare(target, heard) {
  const display = String(target).split(/\s+/).filter(Boolean);
  // Flatten to words, remembering which displayed token each word came from.
  const t = [];
  const owner = [];
  display.forEach((d, k) => {
    for (const w of words(d)) {
      t.push(w);
      owner.push(k);
    }
  });
  const h = words(heard);
  const n = t.length;
  const m = h.length;
  const dp = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      dp[i][j] = t[i] === h[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }
  const ok = new Array(n).fill(false);
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (t[i] === h[j]) {
      ok[i] = true;
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) i++;
    else j++;
  }
  const tokenOk = display.map((_, k) => owner.every((o, x) => o !== k || ok[x]));
  return {
    tokens: display.map((text, k) => ({ text, ok: tokenOk[k] })),
    score: n ? Math.round((ok.filter(Boolean).length / n) * 100) : 0,
  };
}
