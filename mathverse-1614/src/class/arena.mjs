// Pure question generator for the logarithm class arena.
// Answers are canonical strings so callers can compare exact values without floats.

const gcd = (a, b) => {
  a = a < 0n ? -a : a;
  b = b < 0n ? -b : b;
  while (b) [a, b] = [b, a % b];
  return a || 1n;
};

const rat = (n, d = 1n) => {
  if (d === 0n) throw new RangeError('division by zero');
  if (d < 0n) { n = -n; d = -d; }
  const g = gcd(n, d);
  return { n: n / g, d: d / g };
};
const add = (a, b) => rat(a.n * b.d + b.n * a.d, a.d * b.d);
const sub = (a, b) => rat(a.n * b.d - b.n * a.d, a.d * b.d);
const mul = (a, b) => rat(a.n * b.n, a.d * b.d);
const div = (a, b) => rat(a.n * b.d, a.d * b.n);
const powInt = (a, e) => {
  if (!Number.isInteger(e)) throw new TypeError('integer exponent required');
  if (e === 0) return rat(1n);
  const p = a.n ** BigInt(Math.abs(e));
  const q = a.d ** BigInt(Math.abs(e));
  return e > 0 ? rat(p, q) : rat(q, p);
};
const parseRat = (value) => {
  if (typeof value === 'bigint') return rat(value);
  const text = String(value).trim().replace('−', '-');
  if (/^-?\d+$/.test(text)) return rat(BigInt(text));
  const m = text.match(/^(-?\d+)\s*\/\s*(\d+)$/);
  if (!m) throw new TypeError(`invalid rational: ${value}`);
  return rat(BigInt(m[1]), BigInt(m[2]));
};
const show = (a) => a.d === 1n ? a.n.toString() : `${a.n}/${a.d}`;
const isPositive = (a) => a.n > 0n;
const equal = (a, b) => a.n === b.n && a.d === b.d;

const makeRng = (seed) => {
  let x = (Number(seed) >>> 0) || 0x9e3779b9;
  return () => {
    x = (Math.imul(x, 1664525) + 1013904223) >>> 0;
    return x / 0x100000000;
  };
};
const pick = (rng, values) => values[Math.floor(rng() * values.length)];
const shuffled = (rng, values) => values.map((v) => [rng(), v]).sort((a, b) => a[0] - b[0]).map(([, v]) => v);
const positiveBases = [2, 3, 4, 5, 6, 7, 8, 9];
const chooseBase = (rng) => pick(rng, positiveBases);
const distinct = (values) => new Set(values.map(String)).size === values.length;
const option = (text, value) => ({ t: text, v: value });

const exactPower = (base, exponent) => show(powInt(rat(BigInt(base)), exponent));
const item = (id, code, level, q, answer, why, hints, extra = {}) => ({
  id, code, level, q, answer, why, hints, ...extra,
});

const generators = {
  FWD: (rng, level) => {
    const base = chooseBase(rng);
    const exponent = pick(rng, [-3, -2, -1, 1, 2, 3, 4]);
    const result = exactPower(base, exponent);
    return item('', 'FWD', level, `Đổi ${base}^[${exponent}] = ${result} sang dạng lôgarit.`, show(rat(BigInt(exponent))),
      `log[${base}|${result}] = ${exponent}.`, ['Số mũ trở thành giá trị của lôgarit.', 'Giữ nguyên cơ số và kết quả.', 'Viết đủ ba vị trí trong log[a|b].'], {
        fields: [{ l: 'Cơ số', v: String(base) }, { l: 'Số trong log', v: result }, { l: 'Giá trị', v: String(exponent) }],
      });
  },
  REV: (rng, level) => {
    const base = chooseBase(rng);
    const exponent = pick(rng, [-2, -1, 1, 2, 3]);
    const result = exactPower(base, exponent);
    return item('', 'REV', level, `Đổi log[${base}|${result}] = ${exponent} sang dạng lũy thừa.`, result,
      `${base}^[${exponent}] = ${result}.`, ['Giá trị lôgarit trở thành số mũ.', 'Cơ số giữ nguyên.', 'Số trong log trở thành kết quả.'], {
        fields: [{ l: 'Cơ số', v: String(base) }, { l: 'Số mũ', v: String(exponent) }, { l: 'Kết quả', v: result }],
      });
  },
  POS: (rng, level) => {
    const base = chooseBase(rng);
    const exponent = pick(rng, [1, 2, 3, 4]);
    const result = exactPower(base, exponent);
    return item('', 'POS', level, `Tính log[${base}|${result}].`, String(exponent),
      `Vì ${base}^[${exponent}] = ${result}.`, ['Đặt log bằng x.', 'Đổi sang phương trình lũy thừa.', 'Tìm số mũ của cơ số.']);
  },
  NEG: (rng, level) => {
    const base = chooseBase(rng);
    const exponent = pick(rng, [-1, -2, -3, -4]);
    const result = exactPower(base, exponent);
    return item('', 'NEG', level, `Tính log[${base}|${result}].`, String(exponent),
      `Vì ${base}^[${exponent}] = ${result}.`, ['Số trong log là nghịch đảo của lũy thừa dương.', 'a^[−n] = 1/a^[n].', 'Kiểm tra bằng cách nâng cơ số lên đáp án.']);
  },
  FRAC: (rng, level) => {
    const base = pick(rng, [4, 9, 16, 25, 36, 49, 64, 81]);
    const root = Math.round(Math.sqrt(base));
    return item('', 'FRAC', level, `Tính log[${base}|${root}].`, '1/2',
      `Vì ${base}^[1/2] = ${root}.`, ['Số mũ 1/2 là căn bậc hai.', 'Tìm căn bậc hai của cơ số.', 'Kiểm tra ${base}^[1/2] bằng ${root}.']);
  },
  COND_BASE: (rng, level) => {
    const base = pick(rng, [0, -2, -3, -5]);
    const value = pick(rng, [2, 4, 8, 9, 16]);
    const opts = ['Có nghĩa', 'Không có nghĩa vì a ≤ 0', 'Không có nghĩa vì b ≤ 0'];
    return item('', 'COND_BASE', level, `log[${base}|${value}] có nghĩa không?`, 'no-base',
      `Không có nghĩa vì cơ số ${base} không dương.`, ['Kiểm tra a > 0.', 'Cơ số âm chỉ cho vài lũy thừa riêng lẻ.', 'Lôgarit cần lũy thừa xác định với mọi số mũ thực.'], {
        opts: shuffled(rng, opts.map((t) => option(t, t === 'Không có nghĩa vì a ≤ 0' ? 'no-base' : t === 'Có nghĩa' ? 'yes' : 'no-arg'))),
      });
  },
  COND_ONE: (rng, level) => {
    const value = pick(rng, [2, 4, 5, 8, 16]);
    const opts = ['Có nghĩa', 'Không có nghĩa vì a = 1', 'Không có nghĩa vì b ≤ 0'];
    return item('', 'COND_ONE', level, `log[1|${value}] có nghĩa không?`, 'no-one',
      'Không có nghĩa vì cơ số 1 không cho một số mũ duy nhất.', ['Kiểm tra a ≠ 1.', '1^[x] = 1 với mọi x.', 'Vì vậy 1 không phải cơ số lôgarit hợp lệ.'], {
        opts: shuffled(rng, opts.map((t) => option(t, t === 'Không có nghĩa vì a = 1' ? 'no-one' : t === 'Có nghĩa' ? 'yes' : 'no-arg'))),
      });
  },
  COND_ARG: (rng, level) => {
    const base = chooseBase(rng);
    const value = pick(rng, [0, -1, -2, -4]);
    const opts = ['Có nghĩa', 'Không có nghĩa vì a ≤ 0', 'Không có nghĩa vì b ≤ 0'];
    return item('', 'COND_ARG', level, `log[${base}|${value}] có nghĩa không?`, 'no-arg',
      `Không có nghĩa vì số trong log ${value} không dương.`, ['Kiểm tra b > 0.', 'a^[x] > 0 với a > 0.', 'Giá trị 0 không thể là kết quả của lũy thừa cơ số dương.'], {
        opts: shuffled(rng, opts.map((t) => option(t, t === 'Không có nghĩa vì b ≤ 0' ? 'no-arg' : t === 'Có nghĩa' ? 'yes' : 'no-base'))),
      });
  },
  PROP_ONE: (rng, level) => {
    const base = chooseBase(rng);
    return item('', 'PROP_ONE', level, `Tính log[${base}|1].`, '0', 'Vì vậy ${base}^[0] = 1.', ['Số mũ nào cho kết quả 1?', 'Dùng a^[0] = 1.', 'Giá trị lôgarit là số mũ.']);
  },
  PROP_SELF: (rng, level) => {
    const base = chooseBase(rng);
    return item('', 'PROP_SELF', level, `Tính log[${base}|${base}].`, '1', `Vì ${base}^[1] = ${base}.`, ['Số mũ nào giữ nguyên cơ số?', 'Dùng a^[1] = a.', 'Giá trị lôgarit là số mũ.']);
  },
  FIND_BASE: (rng, level) => {
    const exponent = pick(rng, [2, 3, 4]);
    const base = chooseBase(rng);
    const result = exactPower(base, exponent);
    return item('', 'FIND_BASE', level, `Tìm cơ số dương a khác 1 biết a^[${exponent}] = ${result}.`, String(base),
      `Cơ số được chọn là ${base}, vì ${base}^[${exponent}] = ${result}.`, ['Đổi về dạng lôgarit nếu cần.', 'Cơ số là số được nâng lên lũy thừa.', 'Kiểm tra bằng phép tính ngược.']);
  },
  FIND_B: (rng, level) => {
    const base = chooseBase(rng);
    const exponent = pick(rng, [-3, -1, 2, 3]);
    const result = exactPower(base, exponent);
    return item('', 'FIND_B', level, `Tìm b biết log[${base}|b] = ${exponent}.`, result,
      `Đổi sang ${base}^[${exponent}] = b nên b = ${result}.`, ['Giá trị lôgarit là số mũ.', 'Đổi sang dạng lũy thừa.', 'Tính đúng cả số mũ âm.']);
  },
  COMPARE: (rng, level) => {
    const base = pick(rng, [2, 3, 5, 10]);
    const a = pick(rng, [1, 2, 3]);
    const b = a + pick(rng, [1, 2]);
    const va = exactPower(base, a);
    const vb = exactPower(base, b);
    return item('', 'COMPARE', level, `So sánh log[${base}|${va}] và log[${base}|${vb}].`, '<',
      `${va} < ${vb} nên log[${base}|${va}] < log[${base}|${vb}].`, ['Cùng cơ số lớn hơn 1.', 'So sánh hai số trong log.', 'Lũy thừa của cơ số tăng theo số mũ.'], {
        opts: shuffled(rng, ['<', '=', '>'].map((v) => option(v, v))),
      });
  },
  ERROR: (rng, level) => {
    const cases = [
      { q: 'Bạn nói: log[−2|4] = 2 vì (−2)^[2] = 4. Nhận xét đúng?', answer: 'wrong-base', why: 'Lôgarit cần a > 0, dù phép tính riêng lẻ đúng.' },
      { q: 'Bạn nói: log[1|5] = 0 vì 1^[0] = 1. Nhận xét đúng?', answer: 'wrong-one', why: 'Cơ số 1 không cho số mũ duy nhất.' },
      { q: 'Bạn nói: log[2|0] = −1 vì 2^[−1] gần 0. Nhận xét đúng?', answer: 'wrong-zero', why: '2^[x] luôn dương và không bằng 0.' },
      { q: 'Bạn nói: log[4|2] = 2 vì 4^[2] = 16. Nhận xét đúng?', answer: 'wrong-exp', why: '4^[1/2] = 2 nên đáp án đúng là 1/2.' },
    ];
    const c = pick(rng, cases);
    const opts = ['Đúng', 'Sai, vì điều kiện hoặc phép đổi dạng bị vi phạm', 'Chưa đủ dữ kiện'];
    return item('', 'ERROR', level, c.q, c.answer, c.why, ['Kiểm tra a > 0, a ≠ 1, b > 0.', 'Đổi về a^[x] = b.', 'So sánh với dữ kiện ban đầu.'], {
      opts: shuffled(rng, opts.map((t) => option(t, t === 'Sai, vì điều kiện hoặc phép đổi dạng bị vi phạm' ? c.answer : t === 'Đúng' ? 'ok' : 'unknown'))),
    });
  },
  DESIGN: (rng, level) => item('', 'DESIGN', level, 'Tự ra một câu lôgarit hợp lệ, ghi đề và lời giải vào vở.', 'written',
    'Câu tự ra phải có a > 0, a ≠ 1 và b > 0.', ['Chọn cơ số dương khác 1.', 'Tạo b bằng một lũy thừa của cơ số.', 'Viết đáp án và kiểm tra ngược.'], { fields: [{ l: 'Bài làm', v: 'written' }] }),
};

export const TEMPLATES = [
  ['FWD', 1], ['REV', 1], ['POS', 1], ['NEG', 2], ['FRAC', 2],
  ['COND_BASE', 2], ['COND_ONE', 2], ['COND_ARG', 2], ['PROP_ONE', 2], ['PROP_SELF', 2],
  ['FIND_BASE', 3], ['FIND_B', 3], ['COMPARE', 3], ['ERROR', 5], ['DESIGN', 5],
].map(([id, level]) => ({ id, code: id, level }));

const templateById = new Map(TEMPLATES.map((t) => [t.id, t]));

export function make(templateId, seed = 1) {
  const template = templateById.get(templateId) || TEMPLATES.find((t) => t.code === templateId);
  if (!template) throw new RangeError(`Unknown arena template: ${templateId}`);
  const rng = makeRng(seed);
  const generated = generators[template.id](rng, template.level);
  generated.id = `${template.id}-${(Number(seed) >>> 0).toString(36)}`;
  generated.code = template.code;
  generated.level = template.level;
  if (generated.opts && !distinct(generated.opts.map((x) => x.v))) throw new Error('duplicate options');
  return generated;
}

const answerFor = (itemValue) => {
  const id = String(itemValue.code || '').toUpperCase();
  const q = String(itemValue.q || '');
  if (id === 'FWD') {
    const m = q.match(/Đổi (\d+)\^\[(-?\d+)\] = ([^ ]+)/);
    return m ? String(m[2]) : null;
  }
  if (id === 'REV') {
    const m = q.match(/log\[(\d+)\|([^\]]+)\] = (-?\d+)/);
    return m ? m[2] : null;
  }
  if (id === 'POS' || id === 'NEG' || id === 'FRAC' || id === 'PROP_ONE' || id === 'PROP_SELF') {
    const m = q.match(/log\[[^|]+\|([^\]]+)\]/);
    if (!m) return null;
    if (id === 'PROP_ONE') return '0';
    if (id === 'PROP_SELF') return '1';
    const base = q.match(/log\[([^|]+)\|/);
    if (!base) return null;
    const b = parseRat(base[1]);
    const value = parseRat(m[1]);
    for (let e = -8; e <= 8; e += 1) if (equal(powInt(b, e), value)) return String(e);
    if (id === 'FRAC') return '1/2';
    return null;
  }
  if (id === 'COND_BASE') return 'no-base';
  if (id === 'COND_ONE') return 'no-one';
  if (id === 'COND_ARG') return 'no-arg';
  if (id === 'FIND_B') {
    const m = q.match(/log\[(\d+)\|b\] = (-?\d+)/);
    return m ? exactPower(Number(m[1]), Number(m[2])) : null;
  }
  if (id === 'COMPARE') return '<';
  if (id === 'DESIGN') return 'written';
  if (id === 'ERROR') {
    if (q.includes('log[−2|4]')) return 'wrong-base';
    if (q.includes('log[1|5]')) return 'wrong-one';
    if (q.includes('log[2|0]')) return 'wrong-zero';
    if (q.includes('log[4|2]')) return 'wrong-exp';
    return null;
  }
  if (id === 'FIND_BASE') {
    const m = q.match(/a\^\[(\d+)\] = ([-\d/]+)/);
    if (!m) return null;
    const exponent = Number(m[1]);
    const result = parseRat(m[2]);
    for (let base = 2; base <= 20; base += 1) if (equal(powInt(rat(BigInt(base)), exponent), result)) return String(base);
    return null;
  }
  return null;
};

export function verify(value) {
  if (!value || typeof value !== 'object' || !value.code || !value.q) return false;
  if (value.code === 'DESIGN') return value.answer === 'written';
  const expected = answerFor(value);
  if (expected === null) return false;
  return String(value.answer) === String(expected) && (!value.opts || distinct(value.opts.map((x) => x.v)));
}

const eventsOf = (log) => Array.isArray(log) ? log : Array.isArray(log?.events) ? log.events : [];
const answerCorrect = (ev) => ev.correct === true || ev.ok === true || ev.result === 'correct' || ev.status === 'correct' || ev.level === 'ind' || ev.level === 'retry' || ev.level === 'hint' || ev.level === 'peer' || ev.level === 'teacher';
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));

export function next(log, seed = 1) {
  const events = eventsOf(log);
  const answers = events.filter((e) => e.kind === 'answer' || e.kind === 'self');
  let level = Number(log?.level || 1);
  let streak = 0;
  for (let i = answers.length - 1; i >= 0 && streak < 2; i -= 1) {
    if (answerCorrect(answers[i])) streak += 1;
    else break;
  }
  if (streak >= 2) level += 1;
  else if (answers.length && !answerCorrect(answers.at(-1))) level -= 1;
  level = clamp(level, 1, 5);
  const recent = new Set(events.slice(-12).flatMap((e) => [e.item, e.code]).filter(Boolean).map(String));
  const candidates = TEMPLATES.filter((t) => (t.level === level || (level === 5 && t.level >= 5) || (level < 5 && t.level === Math.max(1, level))) && !recent.has(t.code));
  const pool = candidates.length ? candidates : TEMPLATES.filter((t) => !recent.has(t.code));
  const chosen = (pool.length ? pool : TEMPLATES)[(Number(seed) >>> 0) % (pool.length || TEMPLATES.length)];
  return make(chosen.id, seed);
}

export const _rational = Object.freeze({ rat, add, sub, mul, div, powInt, parseRat, show });
