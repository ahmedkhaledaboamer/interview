// Builds the code that runs a challenge: the user's code followed by a small test runner.
// Each test reports one marker line `__T__{json}`; the run ends with `__T__END`.
// The same builders are used by the app (inside the sandbox) and by the content checker (Node/Python).

export const MARK = '__T__';
export const CHALLENGE_LANGS = ['js', 'ts', 'python', 'php', 'sql'];
const SQLJS = 'https://cdn.jsdelivr.net/npm/sql.js@1.13.0/dist/';

/** The sandbox runtime a challenge language runs on (SQL tests are driven from JavaScript). */
export const runnerLang = (lang) => (lang === 'sql' ? 'js' : lang);
const TEST_TIMEOUT_MS = 3000;

const indent = (code, pad) =>
  code
    .split('\n')
    .map((l) => pad + l)
    .join('\n');

// Mini Jest-style `expect` for JS/TS tests.
const JS_RUNNER = `
const __fmt = (v) => { try { return typeof window !== 'undefined' && window.__pgFmt ? window.__pgFmt(v, 1) : JSON.stringify(v); } catch { return String(v); } };
const __eq = (a, b) => {
  if (Object.is(a, b)) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  if (a instanceof Map && b instanceof Map) return a.size === b.size && [...a].every(([k, v]) => b.has(k) && __eq(v, b.get(k)));
  if (a instanceof Set && b instanceof Set) return a.size === b.size && [...a].every((v) => b.has(v));
  if (a instanceof Date && b instanceof Date) return a.getTime() === b.getTime();
  const ka = Object.keys(a).filter((k) => a[k] !== undefined);
  const kb = Object.keys(b).filter((k) => b[k] !== undefined);
  return ka.length === kb.length && ka.every((k) => __eq(a[k], b[k]));
};
class __Fail extends Error {}
const __matchers = (actual, neg) => {
  const check = (pass, msg) => { if (pass === neg) throw new __Fail((neg ? 'not: ' : '') + msg); };
  const m = {
    toBe: (e) => check(Object.is(actual, e), 'expected ' + __fmt(e) + ', got ' + __fmt(actual)),
    toEqual: (e) => check(__eq(actual, e), 'expected ' + __fmt(e) + ', got ' + __fmt(actual)),
    toBeTruthy: () => check(!!actual, 'expected a truthy value, got ' + __fmt(actual)),
    toBeFalsy: () => check(!actual, 'expected a falsy value, got ' + __fmt(actual)),
    toBeNull: () => check(actual === null, 'expected null, got ' + __fmt(actual)),
    toBeUndefined: () => check(actual === undefined, 'expected undefined, got ' + __fmt(actual)),
    toBeDefined: () => check(actual !== undefined, 'expected a defined value'),
    toBeGreaterThan: (n) => check(actual > n, 'expected ' + __fmt(actual) + ' > ' + n),
    toBeGreaterThanOrEqual: (n) => check(actual >= n, 'expected ' + __fmt(actual) + ' >= ' + n),
    toBeLessThan: (n) => check(actual < n, 'expected ' + __fmt(actual) + ' < ' + n),
    toBeLessThanOrEqual: (n) => check(actual <= n, 'expected ' + __fmt(actual) + ' <= ' + n),
    toBeCloseTo: (n, d = 2) => check(Math.abs(actual - n) < Math.pow(10, -d) / 2, 'expected ' + __fmt(actual) + ' to be close to ' + n),
    toContain: (x) => check(actual != null && actual.includes(x), 'expected ' + __fmt(actual) + ' to contain ' + __fmt(x)),
    toHaveLength: (n) => check(actual != null && actual.length === n, 'expected length ' + n + ', got ' + (actual == null ? actual : actual.length)),
    toBeInstanceOf: (C) => check(actual instanceof C, 'expected an instance of ' + (C && C.name)),
    toMatch: (re) => check(typeof actual === 'string' && (re instanceof RegExp ? re.test(actual) : actual.includes(re)), 'expected ' + __fmt(actual) + ' to match ' + String(re)),
    toThrow: (want) => {
      let err = null;
      try { actual(); } catch (e) { err = e; }
      const ok = err !== null && (want === undefined || (typeof want === 'string' ? String(err && err.message).includes(want) : want instanceof RegExp ? want.test(String(err && err.message)) : err instanceof want));
      check(ok, err ? 'threw the wrong error: ' + (err && err.message) : 'expected the function to throw');
    },
  };
  return m;
};
const expect = (actual) => {
  const m = __matchers(actual, false);
  m.not = __matchers(actual, true);
  const settle = (wantReject) => new Proxy({}, { get: (_, name) => async (...args) => {
    let value, rejected = false;
    try { value = await actual; } catch (e) { value = e; rejected = true; }
    if (rejected !== wantReject) throw new __Fail(wantReject ? 'expected the promise to reject' : 'the promise rejected: ' + (value && value.message));
    if (wantReject && name === 'toThrow') {
      const want = args[0];
      const ok = want === undefined || (typeof want === 'string' ? String(value && value.message).includes(want) : want instanceof RegExp ? want.test(String(value && value.message)) : value instanceof want);
      if (!ok) throw new __Fail('rejected with the wrong error: ' + (value && value.message));
      return;
    }
    return __matchers(value, false)[name](...args);
  } });
  m.resolves = settle(false);
  m.rejects = settle(true);
  return m;
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const __report = (o) => {
  const line = ${JSON.stringify(MARK)} + JSON.stringify(o);
  if (typeof window !== 'undefined' && window.__pgPost) window.__pgPost('log', line); else console.log(line);
};
`;

function buildJs(code, tests, prelude = '') {
  const list = tests
    .map((t, i) => `  [${JSON.stringify(t.name)}, async () => {\n${indent(t.code, '    ')}\n  }], // ${i}`)
    .join('\n');
  return `${code}
;
${JS_RUNNER}
;(async () => {
  try {
${prelude}
  } catch (e) {
    __report({ i: 0, name: 'setup', ok: false, msg: 'Setup failed: ' + (e && e.message) });
    __report('END');
    return;
  }
  const __tests = [
${list}
  ];
  for (let i = 0; i < __tests.length; i++) {
    const [name, fn] = __tests[i];
    const t0 = Date.now();
    try {
      await Promise.race([fn(), new Promise((_, rej) => setTimeout(() => rej(new __Fail('timed out after ${TEST_TIMEOUT_MS / 1000}s')), ${TEST_TIMEOUT_MS}))]);
      __report({ i, name, ok: true, ms: Date.now() - t0 });
    } catch (e) {
      const msg = e instanceof __Fail ? e.message : (e && e.name ? e.name + ': ' : '') + (e && e.message !== undefined ? e.message : String(e));
      __report({ i, name, ok: false, msg });
    }
  }
  __report('END');
})();
`;
}

const PY_RUNNER = `
import json as __json, time as __time

class __Fail(Exception):
    pass

def assert_eq(actual, expected):
    if actual != expected:
        raise __Fail(f"expected {expected!r}, got {actual!r}")

def assert_true(value, msg="expected a truthy value"):
    if not value:
        raise __Fail(msg)

def assert_raises(exc, fn, *args, **kwargs):
    try:
        fn(*args, **kwargs)
    except exc:
        return
    except Exception as e:
        raise __Fail(f"expected {exc.__name__}, got {type(e).__name__}: {e}")
    raise __Fail(f"expected {exc.__name__} to be raised")

def __report(o):
    print(${JSON.stringify(MARK)} + __json.dumps(o, ensure_ascii=False), flush=True)
`;

function buildPython(code, tests) {
  const defs = tests.map((t, i) => `def __test_${i}():\n${indent(t.code, '    ')}\n    pass`).join('\n\n');
  const names = JSON.stringify(tests.map((t) => t.name));
  return `${code}

${PY_RUNNER}
${defs}

def __run_tests():
    names = ${names}
    for i, name in enumerate(names):
        t0 = __time.time()
        try:
            globals()["__test_%d" % i]()
            __report({"i": i, "name": name, "ok": True, "ms": int((__time.time() - t0) * 1000)})
        except __Fail as e:
            __report({"i": i, "name": name, "ok": False, "msg": str(e)})
        except AssertionError as e:
            __report({"i": i, "name": name, "ok": False, "msg": str(e) or "assertion failed"})
        except Exception as e:
            __report({"i": i, "name": name, "ok": False, "msg": f"{type(e).__name__}: {e}"})
    __report("END")

__run_tests()
`;
}

const PHP_RUNNER = `
class __Fail extends Exception {}
function __show($v) { return str_replace("\\n", ' ', var_export($v, true)); }
function assert_eq($actual, $expected) {
    if ($actual !== $expected) throw new __Fail('expected ' . __show($expected) . ', got ' . __show($actual));
}
function assert_true($value, $msg = 'expected a truthy value') {
    if (!$value) throw new __Fail($msg);
}
function assert_throws($class, callable $fn) {
    try { $fn(); } catch (Throwable $e) {
        if ($e instanceof $class) return;
        throw new __Fail('expected ' . $class . ', got ' . get_class($e) . ': ' . $e->getMessage());
    }
    throw new __Fail('expected ' . $class . ' to be thrown');
}
function __report($o) { echo ${JSON.stringify(MARK)} . json_encode($o, JSON_UNESCAPED_UNICODE) . "\\n"; }
`;

function buildPhp(code, tests) {
  let src = code.trim();
  if (!src.startsWith('<?php')) src = `<?php\n${src}`;
  src = src.replace(/\?>\s*$/, '');
  const list = tests
    .map((t) => `  [${JSON.stringify(t.name)}, function () {\n${indent(t.code, '    ')}\n  }],`)
    .join('\n');
  return `${src}
${PHP_RUNNER}
$__tests = [
${list}
];
foreach ($__tests as $__i => [$__name, $__fn]) {
  $__t0 = microtime(true);
  try {
    $__fn();
    __report(['i' => $__i, 'name' => $__name, 'ok' => true, 'ms' => (int) ((microtime(true) - $__t0) * 1000)]);
  } catch (__Fail $e) {
    __report(['i' => $__i, 'name' => $__name, 'ok' => false, 'msg' => $e->getMessage()]);
  } catch (Throwable $e) {
    __report(['i' => $__i, 'name' => $__name, 'ok' => false, 'msg' => get_class($e) . ': ' . $e->getMessage()]);
  }
}
__report('END');
`;
}

// SQL: the user's query runs on a fresh SQLite database (sql.js) for every call.
// Tests use: await runQuery(extraSql?) → { columns, rows } of the user's last statement,
//            await runAfter(checkSql, extraSql?) → runs the user's SQL, then returns checkSql's result (for INSERT/UPDATE/DELETE),
//            sortRows(rows) for order-insensitive comparisons.
function buildSql(code, tests, setup = '') {
  const helpers = `
const __SQL_SETUP = ${JSON.stringify(setup)};
const __SQL_USER = ${JSON.stringify(code)};
let __sqlLib = null;
const __lastResult = (res) => { const last = res[res.length - 1]; return last ? { columns: last.columns, rows: last.values } : { columns: [], rows: [] }; };
const __withDb = (fn) => { const db = new __sqlLib.Database(); try { db.run(__SQL_SETUP); return fn(db); } finally { db.close(); } };
async function runQuery(extra = '') {
  return __withDb((db) => { if (extra) db.run(extra); if (!__SQL_USER.trim()) throw new Error('Write a query first'); return __lastResult(db.exec(__SQL_USER)); });
}
async function runAfter(check, extra = '') {
  return __withDb((db) => { if (extra) db.run(extra); if (!__SQL_USER.trim()) throw new Error('Write a query first'); db.exec(__SQL_USER); return __lastResult(db.exec(check)); });
}
const sortRows = (rows) => [...rows].sort((a, b) => (JSON.stringify(a) < JSON.stringify(b) ? -1 : JSON.stringify(a) > JSON.stringify(b) ? 1 : 0));
`;
  const prelude = `
    let init = globalThis.initSqlJs;
    if (!init) {
      await new Promise((res, rej) => { const s = document.createElement('script'); s.src = ${JSON.stringify(SQLJS + 'sql-wasm.js')}; s.onload = res; s.onerror = () => rej(new Error('Could not load SQLite. Check your internet connection.')); document.head.appendChild(s); });
      init = globalThis.initSqlJs;
    }
    __sqlLib = await init(typeof window !== 'undefined' ? { locateFile: (f) => ${JSON.stringify(SQLJS)} + f } : undefined);`;
  return buildJs(helpers, tests, prelude);
}

/** Returns the full program (user code + tests) for one challenge language. `opts.setup` is the SQL schema/data. */
export function buildTestProgram(lang, code, tests, opts = {}) {
  if (lang === 'sql') return buildSql(code, tests, opts.setup);
  if (lang === 'python') return buildPython(code, tests);
  if (lang === 'php') return buildPhp(code, tests);
  return buildJs(code, tests); // js and ts (Babel strips the types)
}

/**
 * Splits runner output into test results and the user's own console lines.
 * Returns { results: [{i,name,ok,msg,ms}], logs: [{type,text}], ended }.
 */
export function parseTestOutput(lines) {
  const results = [];
  const logs = [];
  let ended = false;
  for (const line of lines) {
    const text = String(line.text ?? '');
    const at = text.indexOf(MARK);
    if (line.type === 'log' && at !== -1) {
      // Python/PHP may batch several lines together.
      for (const part of text.split('\n')) {
        const k = part.indexOf(MARK);
        if (k === -1) {
          if (part.trim()) logs.push({ type: 'log', text: part });
          continue;
        }
        try {
          const o = JSON.parse(part.slice(k + MARK.length));
          if (o === 'END') ended = true;
          else results[o.i] = o;
        } catch {
          logs.push({ type: 'log', text: part });
        }
      }
    } else {
      logs.push(line);
    }
  }
  return { results, logs, ended };
}
