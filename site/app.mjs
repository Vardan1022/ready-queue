import { policies, simulate } from './scheduler.mjs';

const $ = id => document.getElementById(id);
const colors = ['#9ddfcd','#ffca85','#b6cafe','#f6aeaa','#d8bbef','#e4e78d','#9ddded','#e4c7ae'];
const examples = [
  [[0,8],[1,4],[2,2],[3,1]],
  [[0,7],[0,2],[0,5],[0,1]],
  [[1,2],[5,4],[6,1],[13,2]]
];
const rules = {
  fcfs: 'Run jobs in arrival order until each finishes. Equal arrivals keep table order.',
  sjf: 'When the CPU becomes free, run the shortest available job to completion.',
  srtf: 'Reconsider at each tick. The smallest remaining burst wins. Ties favor earlier arrivals, then table order.',
  rr: 'Give each job up to one quantum. New arrivals join before a job whose turn just ended.'
};
const name = id => id === null ? 'Idle' : 'P' + (id + 1);
const chip = id => `<span style="--color:${colors[id]}">${name(id)}</span>`;
let selected = 'srtf';
let jobs;
let run;

function load(pairs) {
  jobs = pairs.map(([arrival, burst]) => ({arrival, burst}));
  form();
  render();
}

function form() {
  $('inputs').innerHTML = jobs.map((job, i) => `<tr><td>${chip(i)}</td>
    ${['arrival','burst'].map(key => `<td><input type="number" min="${key === 'burst' ? 1 : 0}" max="99"
      aria-label="${name(i)} ${key}" data-key="${key}" value="${job[key]}"></td>`).join('')}
    <td><button aria-label="Remove ${name(i)}" ${jobs.length === 1 ? 'disabled' : ''}>×</button></td></tr>`).join('');
  $('add').disabled = jobs.length >= 8;
}

function render() {
  const quantum = $('quantum').valueAsNumber;
  let runs;
  try {
    runs = Object.keys(policies).map(key => [key, simulate(jobs, key, quantum)]);
  } catch (error) {
    $('error').textContent = error.message;
    $('results').hidden = $('share').disabled = true;
    return;
  }
  $('error').textContent = '';
  $('results').hidden = $('share').disabled = false;
  $('share').textContent = 'Copy experiment link';
  $('tracks').innerHTML = runs.map(([key, result]) => {
    if (key === selected) run = result;
    const blocks = result.slices.map(({id, start, end}) => {
      const width = (end - start) / result.duration * 100;
      return `<span class="block ${id === null ? 'idle' : ''}" style="width:${width}%;--color:${colors[id] || '#eee'}"
        title="${name(id)} · ${start}–${end}"><span>${name(id)}</span></span>`;
    }).join('');
    return `<button class="track" data-id="${key}" aria-pressed="${key === selected}"
      aria-label="${policies[key]}, average wait ${result.wait.toFixed(2)} ticks">
      ${key.toUpperCase()}<span class="bar">${blocks}</span><b>${result.wait.toFixed(2)} wait</b></button>`;
  }).join('');
  $('length').textContent = `0 – ${run.duration} TICKS`;
  $('detail').textContent = policies[selected];
  $('rule').textContent = rules[selected];
  $('metrics').innerHTML = run.rows.map(r => `<tr><td>${chip(r.id)}</td>
    <td>${r.finish}</td><td>${r.wait}</td><td>${r.response}</td><td>${r.turnaround}</td></tr>`).join('') +
    `<tr><td>Mean</td><td>—</td><td>${run.wait.toFixed(2)}</td><td>${run.response.toFixed(2)}</td>
      <td>${run.turnaround.toFixed(2)}</td></tr>`;
  $('trace').textContent = run.slices.map(s => name(s.id) + ' [' + s.start + ', ' + s.end + ')').join(' → ');
}

$('inputs').oninput = ({target}) => {
  jobs[target.closest('tr').sectionRowIndex][target.dataset.key] = target.valueAsNumber;
  $('preset').selectedIndex = 3;
  render();
};
$('inputs').onclick = ({target}) => {
  if (target.tagName !== 'BUTTON') return;
  jobs.splice(target.closest('tr').sectionRowIndex, 1);
  $('preset').selectedIndex = 3;
  form();
  render();
};
$('add').onclick = () => {
  jobs.push({arrival: 0, burst: 3});
  $('preset').selectedIndex = 3;
  form();
  render();
  $('inputs').lastElementChild.querySelector('input').focus();
};
$('tracks').onclick = ({target}) => {
  const button = target.closest('button');
  if (!button) return;
  selected = button.dataset.id;
  render();
  document.querySelector('[aria-pressed=true]').focus({preventScroll: true});
};
$('quantum').oninput = render;
$('preset').onchange = () => load(examples[$('preset').selectedIndex]);
$('share').onclick = async () => {
  const url = new URL(location.href);
  url.hash = new URLSearchParams({p: selected, q: $('quantum').valueAsNumber,
    jobs: jobs.map(j => j.arrival + '-' + j.burst).join(',')}).toString();
  history.replaceState(null, '', url);
  try {
    await navigator.clipboard.writeText(url.href);
    $('share').textContent = 'Link copied ✓';
  } catch {
    window.prompt('Copy this experiment link', url.href);
  }
};
$('export').onclick = () => {
  const rows = run.rows.map(r => [name(r.id), jobs[r.id].arrival, jobs[r.id].burst,
    r.finish, r.wait, r.response, r.turnaround, selected, selected === 'rr' ? $('quantum').valueAsNumber : '']);
  const csv = ['job,arrival,burst,finish,wait,response,turnaround,policy,quantum',
    ...rows.map(r => r.join(','))].join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], {type:'text/csv'}));
  a.download = 'ready-queue-' + selected + '.csv';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};

function restore() {
  const params = new URLSearchParams(location.hash.slice(1));
  const raw = params.get('jobs') || '';
  const policy = params.get('p');
  const quantum = Number(params.get('q'));
  if (/^\d{1,2}-[1-9]\d?(,\d{1,2}-[1-9]\d?){0,7}$/.test(raw)
      && Object.hasOwn(policies, policy) && Number.isInteger(quantum) && quantum >= 1 && quantum <= 99) {
    selected = policy;
    $('quantum').value = quantum;
    $('preset').selectedIndex = 3;
    load(raw.split(',').map(pair => pair.split('-').map(Number)));
  } else {
    $('preset').selectedIndex = 0;
    $('quantum').value = 2;
    selected = 'srtf';
    load(examples[0]);
    if (location.hash) $('error').textContent = 'Invalid experiment link. Showing the default example.';
  }
}
window.onhashchange = restore;
restore();
