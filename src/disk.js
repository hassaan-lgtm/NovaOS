import { rnd } from './inputs.js';

/* ============================================================
   DISK SCHEDULING
   Cylinders are numbered 0 .. cyl-1. "Up" = towards higher cylinders.
   ============================================================ */
const pad = (s, n) => String(s).padEnd(n);

export const diskFields = (withDir = true, withJump = false) => [
  { type: 'number', key: 'cyl', label: 'Total cylinders', def: 200, min: 10, max: 5000, hint: 'Disk has cylinders 0 to (N − 1)' },
  { type: 'number', key: 'head', label: 'Initial head position', def: 53, min: 0, max: 4999, hint: 'Must be less than total cylinders' },
  {
    type: 'list', key: 'reqs', label: 'Request queue (cylinder numbers)',
    def: [98, 183, 37, 122, 14, 124, 65, 67], vmin: 0, vmax: 4999, minLen: 1, maxLen: 30,
    hint: 'Numbers separated by spaces or commas (max 30)',
    rand: () => Array.from({ length: rnd(6, 10) }, () => rnd(0, 199)).join(', '),
  },
  ...(withDir ? [{
    type: 'select', key: 'dir', label: 'Initial head direction', def: 'up',
    options: [['up', 'Towards higher cylinders (↑)'], ['down', 'Towards lower cylinders (↓)']],
  }] : []),
  ...(withJump ? [{
    type: 'select', key: 'jump', label: 'Return jump counted in total seek?', def: 'yes',
    options: [['yes', 'Yes - count the jump'], ['no', 'No - ignore the jump']],
  }] : []),
];

export const diskValidate = (v) =>
  v.head >= v.cyl ? `Head position must be less than total cylinders (${v.cyl}).`
  : v.reqs.some((r) => r >= v.cyl) ? `Every request must be less than total cylinders (${v.cyl}).`
  : null;

/* Build the sequence of stops: { pos, kind: 'start' | 'req' | 'edge' | 'jump' } */
function route(algo, v) {
  const { cyl, head } = v, dir = v.dir ?? 'up', last = cyl - 1;
  const stops = [{ pos: head, kind: 'start' }];
  const R = (p) => ({ pos: p, kind: 'req' });
  const asc = [...v.reqs].sort((a, b) => a - b);
  const upper = asc.filter((r) => r >= head), lower = asc.filter((r) => r < head).reverse(); // lower: descending

  if (algo === 'FCFS') v.reqs.forEach((r) => stops.push(R(r)));

  if (algo === 'SSTF') {
    const left = [...v.reqs]; let cur = head;
    while (left.length) {
      let b = 0;
      left.forEach((r, i) => { if (Math.abs(r - cur) < Math.abs(left[b] - cur)) b = i; });
      cur = left.splice(b, 1)[0]; stops.push(R(cur));
    }
  }

  if (algo === 'SCAN' || algo === 'LOOK') {
    const edge = algo === 'SCAN';
    const first = dir === 'up' ? upper : lower, second = dir === 'up' ? lower : upper;
    first.forEach((r) => stops.push(R(r)));
    if (second.length || edge) {
      if (edge) stops.push({ pos: dir === 'up' ? last : 0, kind: 'edge' });
      second.forEach((r) => stops.push(R(r)));
    }
  }

  if (algo === 'C-SCAN' || algo === 'C-LOOK') {
    const edge = algo === 'C-SCAN';
    const first = dir === 'up' ? upper : lower;               // served in sweep direction
    const second = dir === 'up' ? asc.filter((r) => r < head) : [...asc].filter((r) => r >= head).reverse();
    first.forEach((r) => stops.push(R(r)));
    if (edge) {
      stops.push({ pos: dir === 'up' ? last : 0, kind: 'edge' });
      if (second.length) stops.push({ pos: dir === 'up' ? 0 : last, kind: 'jump' });
    } else if (second.length) {
      stops.push({ pos: second[0], kind: 'jump' });
      second.shift();
    }
    second.forEach((r) => stops.push(R(r)));
  }
  return stops;
}

const NAMES = {
  FCFS: 'FCFS (First Come First Served)', SSTF: 'SSTF (Shortest Seek Time First)', SCAN: 'SCAN (Elevator)',
  'C-SCAN': 'C-SCAN (Circular SCAN)', LOOK: 'LOOK', 'C-LOOK': 'C-LOOK (Circular LOOK)',
};

export function diskRun(algo, v) {
  const stops = route(algo, v);
  const countJump = (v.jump ?? 'yes') === 'yes';
  const dirTxt = ['FCFS', 'SSTF'].includes(algo) ? '' : ` | direction: ${v.dir === 'down' ? 'down ↓' : 'up ↑'}`;
  const out = [`== ${NAMES[algo]} ==`, `Cylinders: 0-${v.cyl - 1} | head starts at ${v.head}${dirTxt}`,
    `Request queue: ${v.reqs.join(', ')}`, ''];
  let total = 0, served = 0;
  const path = [stops[0]];
  for (let i = 1; i < stops.length; i++) {
    const a = stops[i - 1].pos, b = stops[i].pos, d = Math.abs(b - a), k = stops[i].kind;
    const counted = !(k === 'jump' && !countJump);
    if (counted) total += d;
    if (k === 'req') served++;
    const tag = k === 'edge' ? '  (reached disk end)' : k === 'jump' ? `  (return jump${counted ? '' : ', not counted'})` : '';
    out.push(`${pad(a, 5)} -> ${pad(b, 5)} seek = ${pad(counted ? d : 0, 4)}${tag}`);
    path.push(stops[i]);
  }
  const avg = (total / v.reqs.length).toFixed(2);
  out.push('', `✔ Total head movement = ${total} cylinders`, `✔ Average seek per request = ${avg} (${served} requests served)`);
  return { lines: out, total, avg, viz: { disk: { cyl: v.cyl, path, total, countJump, algo } } };
}

export function diskCompare(v) {
  const rows = Object.keys(NAMES).map((a) => {
    const r = diskRun(a, v); return [a, r.total, r.avg];
  });
  const best = rows.reduce((a, b) => (b[1] < a[1] ? b : a));
  return {
    lines: ['== Disk Scheduling Comparison ==', `Cylinders: 0-${v.cyl - 1} | head = ${v.head} | direction: ${v.dir === 'down' ? 'down ↓' : 'up ↑'}`,
      `Request queue: ${v.reqs.join(', ')}`, '',
      ...rows.map((r) => `${pad(r[0], 8)} total = ${pad(r[1], 6)} avg = ${r[2]}`), '',
      `✔ Least head movement: ${best[0]} (${best[1]} cylinders)`],
    viz: {
      bars: { rows: rows.map((r) => [r[0], r[1]]), best: best[0] },
      table: { head: ['Algorithm', 'Total seek', 'Avg per request'], rows },
    },
  };
}
