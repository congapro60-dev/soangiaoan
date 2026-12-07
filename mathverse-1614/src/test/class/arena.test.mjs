import test from 'node:test';
import assert from 'node:assert/strict';
import { TEMPLATES, make, next, verify } from '../../class/arena.mjs';

const parsePower = (q) => {
  const m = q.match(/(\d+)\^\[(-?\d+)\] = ([^ ]+)/);
  return m ? { base: BigInt(m[1]), exponent: Number(m[2]), result: m[3] } : null;
};
const exactPower = (base, exponent) => {
  const p = base ** BigInt(Math.abs(exponent));
  if (exponent >= 0) return p.toString();
  return `1/${p}`;
};

test('all templates produce valid, independent exact answers', () => {
  assert.ok(TEMPLATES.length >= 14);
  for (const template of TEMPLATES) for (let seed = 0; seed < 10000; seed += 1) {
    const value = make(template.id, seed);
    assert.equal(verify(value), true, `${template.id}/${seed}`);
    if (value.opts) assert.equal(new Set(value.opts.map((option) => option.v)).size, value.opts.length, `${template.id}/${seed} duplicate options`);
    if (template.id === 'FWD') {
      const p = parsePower(value.q);
      assert.ok(p);
      assert.equal(value.answer, String(p.exponent));
      assert.equal(p.result, exactPower(p.base, p.exponent));
    }
    if (template.id === 'REV') assert.match(value.q, /log\[[^|]+\|[^\]]+\] = -?\d+/);
    if (template.id === 'NEG') assert.ok(Number(value.answer) < 0);
    if (template.id === 'FRAC') assert.equal(value.answer, '1/2');
    if (template.id === 'COND_BASE') assert.equal(value.answer, 'no-base');
    if (template.id === 'COND_ONE') assert.equal(value.answer, 'no-one');
    if (template.id === 'COND_ARG') assert.equal(value.answer, 'no-arg');
  }
});

test('next raises after two correct answers, lowers after a miss, and avoids recent codes', () => {
  const log = { level: 2, events: [] };
  const first = next(log, 1);
  log.events.push({ kind: 'answer', item: first.id, code: first.code, level: 'ind' });
  const second = next(log, 2);
  log.events.push({ kind: 'answer', item: second.id, code: second.code, level: 'ind' });
  const raised = next(log, 3);
  assert.equal(raised.level, 3);
  assert.notEqual(raised.code, first.code);
  log.level = raised.level;
  log.events.push({ kind: 'answer', item: raised.id, code: raised.code, correct: false });
  const lowered = next(log, 4);
  assert.equal(lowered.level, 2);
});

test('1000 simulated students receive no repeated item within twelve turns', () => {
  for (let student = 0; student < 1000; student += 1) {
    const log = { level: 1, events: [] };
    for (let turn = 0; turn < 20; turn += 1) {
      const value = next(log, student * 100 + turn);
      assert.equal(verify(value), true);
      assert.equal(log.events.slice(-12).some((event) => event.item === value.id), false);
      log.events.push({ kind: 'answer', item: value.id, code: value.code, level: turn % 3 === 2 ? 'miss' : 'ind' });
      if (turn % 3 === 2) log.level = Math.max(1, log.level - 1);
      else if (turn % 3 === 1) log.level = Math.min(5, log.level + 1);
    }
  }
});
