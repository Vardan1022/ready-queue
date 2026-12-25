// One CPU, integer ticks, one CPU burst per job, free context switches.
export const policies = { fcfs: 'First come, first served', sjf: 'Shortest job first',
  srtf: 'Shortest remaining time', rr: 'Round robin' };

export function simulate(input, policy, quantum = 2) {
  if (!Object.hasOwn(policies, policy)) throw new RangeError('Unknown policy');
  const valid = (x, low) => Number.isInteger(x) && x >= low && x <= 99;
  if (!valid(quantum, 1)) throw new RangeError('Quantum must be 1–99');
  if (!Array.isArray(input) || !input.length || input.length > 8)
    throw new RangeError('Enter 1–8 processes');
  const jobs = input.map(({arrival, burst}, id) => {
    if (!valid(arrival, 0) || !valid(burst, 1))
      throw new RangeError('Arrivals must be 0–99 and bursts 1–99, in whole ticks');
    return { id, arrival, burst, left: burst };
  });
  const pending = [...jobs].sort((a, b) => a.arrival - b.arrival || a.id - b.id);
  const queue = [], slices = [];
  let time = 0;
  function admit() {
    while (pending.length && pending[0].arrival <= time) queue.push(pending.shift());
  }
  function record(id, duration) {
    const last = slices.at(-1);
    if (policy === 'srtf' && last?.id === id) last.end += duration;
    else slices.push({ id, start: time, end: time + duration });
    time += duration;
  }
  while (pending.length || queue.length) {
    if (!queue.length && pending[0].arrival > time)
      record(null, pending[0].arrival - time);
    admit();
    if (policy === 'sjf' || policy === 'srtf')
      queue.sort((a, b) => a.left - b.left || a.arrival - b.arrival || a.id - b.id);
    const job = queue.shift();
    job.first ??= time;
    const limit = policy === 'rr' ? quantum : policy === 'srtf' ? 1 : job.left;
    const duration = Math.min(limit, job.left);
    record(job.id, duration);
    job.left -= duration;
    admit(); // arrivals at a quantum boundary precede the interrupted process
    if (job.left) queue.push(job);
    else job.finish = time;
  }
  const rows = jobs.map(({id, arrival, burst, first, finish}) => ({
    id, finish, wait: finish - arrival - burst, response: first - arrival,
    turnaround: finish - arrival,
  }));
  const mean = key => rows.reduce((sum, row) => sum + row[key], 0) / rows.length;
  return { slices, rows, wait: mean('wait'), response: mean('response'),
    turnaround: mean('turnaround'), duration: time };
}
