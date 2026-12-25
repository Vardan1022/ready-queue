import test from 'node:test';
import assert from 'node:assert/strict';
import { simulate, policies } from '../site/scheduler.mjs';

const jobs = (...pairs) => pairs.map(([arrival, burst]) => ({arrival, burst}));
const order = run => run.slices.map(s => [s.id, s.start, s.end]);
const sample = jobs([0, 8], [1, 4], [2, 2], [3, 1]);

test('first come keeps input order on ties and accounts for idle gaps', () => {
  const run = simulate(jobs([5, 2], [1, 2], [5, 1]), 'fcfs');
  assert.deepEqual(order(run), [[null,0,1], [1,1,3], [null,3,5], [0,5,7], [2,7,8]]);
  assert.equal(run.rows[2].wait, 2);
});
test('SJF finishes its current job even if shorter jobs arrive', () => {
  assert.deepEqual(order(simulate(sample, 'sjf')), [[0,0,8], [3,8,9], [2,9,11], [1,11,15]]);
});
test('SRTF preempts twice, resolving equal remaining times by arrival', () => {
  const run = simulate(sample, 'srtf');
  assert.deepEqual(order(run), [[0,0,1], [1,1,2], [2,2,4], [3,4,5], [1,5,8], [0,8,15]]);
  assert.equal(run.wait, 2.75);
  assert.equal(run.response, 0.25);
  assert.equal(run.turnaround, 6.5);
});
test('RR admits boundary arrivals before requeueing', () => {
  const run = simulate(jobs([0, 5], [2, 2]), 'rr', 2);
  assert.deepEqual(order(run), [[0,0,2], [1,2,4], [0,4,6], [0,6,7]]);
  assert.deepEqual(run.rows[0], {id:0, finish:7, wait:2, response:0, turnaround:7});
});
test('rejects malformed inputs', () => {
  for (const pair of [[-1,1],[1,0],[0,1.5],[100,1],[0,NaN]])
    assert.throws(() => simulate(jobs(pair), 'sjf'), RangeError);
  assert.throws(() => simulate(sample, 'rr', 0), RangeError);
  assert.throws(() => simulate([], 'sjf'), RangeError);
  assert.throws(() => simulate(sample, 'invalid'), RangeError);
});
for (const policy of Object.keys(policies)) {
  test(policy + ' conserves work and never runs a process early', () => {
    for (let i = 1; i <= 100; i++) {
      const input = Array.from({length: 1 + i % 8}, (_, n) => ({
        arrival: i * (n + 1) % 17, burst: (n + i) % 11 + 1
      }));
      const run = simulate(input, policy, i % 5 + 1);
      let clock = 0;
      const work = input.map(() => 0);
      for (const {id, start, end} of run.slices) {
        assert.equal(start, clock);
        assert.ok(end > start);
        if (id !== null) {
          assert.ok(input[id].arrival <= start);
          work[id] += end - start;
        }
        clock = end;
      }
      assert.deepEqual(work, input.map(p => p.burst));
      assert.equal(clock, run.duration);
      assert.ok(run.rows.every(r => r.wait >= r.response && r.response >= 0));
    }
  });
}
