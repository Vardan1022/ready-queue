# Ready Queue

**[Open the interactive lab](https://vardan1022.github.io/ready-queue/)** · [Try a round robin boundary case](https://vardan1022.github.io/ready-queue/#p=rr&q=2&jobs=0-5,2-2) · [Test runs](https://github.com/Vardan1022/ready-queue/actions)

What happens if a short process arrives just as another process uses up its CPU quantum? Change arrival times, burst lengths or the quantum, then compare four scheduling policies on the same workload.

[![Four CPU timelines for a workload with three late arrivals. Shortest remaining time has a mean wait of 2.75 ticks.](preview.png)](https://vardan1022.github.io/ready-queue/)

## A two-minute experiment

1. Start with **Short jobs arrive late**. First come, first served makes P4 wait until tick 14, even though it only needs one tick.
2. Select **SRTF**. At tick 3, P3 and P4 each have one tick left. P3 arrived first, so P4 runs at tick 4. Check the trace below the table.
3. Set the round robin quantum to 8. Why does its timeline now match FCFS? Reduce it to 1 and compare response times.
4. Use **Copy experiment link** to share the inputs and selected policy, or export the table as CSV. Computation stays in the browser.

## Model

One CPU, integer ticks, one burst per process, zero context-switch cost. Equal arrival times follow table order. The simulator supports 1–8 processes, arrivals of 0–99, bursts of 1–99 and a quantum of 1–99.

| Policy | Decision |
| --- | --- |
| FCFS | Run the earliest arrival to completion. |
| SJF | When free, choose the shortest waiting job. |
| SRTF | At each tick, choose the least work remaining. Break ties by arrival, then input order. |
| RR | Run for at most one quantum. At the boundary, enqueue arrivals before reinserting the running job. |

The [scheduler](site/scheduler.mjs) has no browser dependencies. The [tests](tests/scheduler.test.mjs) check hand-worked traces and verify conservation of CPU time over 400 generated workloads.

## Run locally

```sh
git clone https://github.com/Vardan1022/ready-queue.git
cd ready-queue
node --test tests/*.mjs
python3 -m http.server 8000 --bind 127.0.0.1 --directory site
```

Use Node 22+ for tests and Python 3.9+ for the local server. Open <http://127.0.0.1:8000>. No build or package installation is required.

If your trace differs, [open an issue](https://github.com/Vardan1022/ready-queue/issues/new) with the experiment link and the first tick where the results diverge. For algorithm changes, include a small hand-checked trace in the tests.

MIT licensed. Built with assistance from OpenAI Codex.
