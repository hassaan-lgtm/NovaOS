import { rnd } from './inputs.js';
import { diskFields, diskValidate, diskRun, diskCompare } from './disk.js';
import { deadlockPrograms } from './deadlock.js';

const pad = (s, n) => String(s).padEnd(n);
const num = (key, label, def, min, max, hint) => ({ type: 'number', key, label, def, min, max, hint });
const randList = (lenLo, lenHi, lo, hi) => () =>
  Array.from({ length: rnd(lenLo, lenHi) }, () => rnd(lo, hi)).join(', ');

/* ============================================================
   SCHEDULING
   ============================================================ */
const procField = (withPr) => ({
  type: 'table', key: 'procs', label: 'Process table', countLabel: 'Number of processes',
  rowLabel: 'P', min: 1, max: 12,
  cols: [
    { key: 'at', label: 'Arrival time', min: 0, max: 99, rand: [0, 6] },
    { key: 'bt', label: 'Burst time', min: 1, max: 50, rand: [1, 9] },
    ...(withPr ? [{ key: 'pr', label: 'Priority', min: 1, max: 20, rand: [1, 5] }] : []),
  ],
  def: [
    { at: 0, bt: 5, pr: 2 }, { at: 1, bt: 3, pr: 1 }, { at: 2, bt: 8, pr: 4 }, { at: 3, bt: 6, pr: 3 },
  ],
});
const schedFields = (withPr, withQ) => [
  procField(withPr),
  ...(withQ ? [num('q', 'Time quantum', 3, 1, 20, 'CPU time each process gets per turn')] : []),
];

const mk = (procs) => procs.map((p, i) => ({ ...p, id: 'P' + (i + 1) }));
const header = (P) =>
  'Process: ' + P.map((p) => `${p.id}(AT=${p.at},BT=${p.bt}${p.pr !== undefined ? `,PR=${p.pr}` : ''})`).join(' ');

const merge = (segs) => segs.reduce((a, s) => {
  const l = a[a.length - 1];
  if (l && l.id === s.id && l.end === s.start) l.end = s.end; else a.push({ ...s });
  return a;
}, []);

function finish(out, done, segs) {
  done.sort((a, b) => a.id.localeCompare(b.id, undefined, { numeric: true }));
  let tt = 0, tw = 0, busy = 0;
  const rows = done.map((p) => {
    const tat = p.ct - p.at, wt = tat - p.bt; tt += tat; tw += wt; busy += p.bt;
    return [p.id, p.at, p.bt, p.ct, tat, wt];
  });
  const total = segs[segs.length - 1].end;
  const avg = `Average TAT = ${(tt / done.length).toFixed(2)} | Average WT = ${(tw / done.length).toFixed(2)}`;
  const extra = `CPU utilization = ${((busy / total) * 100).toFixed(1)}% | Throughput = ${(done.length / total).toFixed(3)} process/unit`;
  return {
    lines: [...out, '', `✔ ${avg}`, `✔ ${extra}`],
    viz: { gantt: merge(segs), table: { head: ['PID', 'AT', 'BT', 'CT', 'TAT', 'WT'], rows } },
  };
}

function nonPre(v, title, key) {
  const P = mk(v.procs);
  const out = [`== ${title} ==`, header(P)];
  let t = 0, left = P.map((p) => ({ ...p })), done = [], segs = [];
  while (left.length) {
    const ready = left.filter((p) => p.at <= t);
    if (!ready.length) {
      const n = Math.min(...left.map((p) => p.at));
      segs.push({ id: 'Idle', start: t, end: n }); t = n; continue;
    }
    ready.sort((a, b) => key(a) - key(b) || a.at - b.at);
    const p = ready[0];
    left = left.filter((x) => x !== p);
    out.push(`t=${t}: ${p.id} starts running (burst ${p.bt})`);
    segs.push({ id: p.id, start: t, end: t + p.bt });
    t += p.bt;
    out.push(`t=${t}: ${p.id} finished`);
    done.push({ ...p, ct: t });
  }
  return finish(out, done, segs);
}

function preempt(v, title, key) {
  const P = mk(v.procs);
  const out = [`== ${title} ==`, header(P)];
  const rem = {}; P.forEach((p) => (rem[p.id] = p.bt));
  let t = 0, prev = null, segs = [], done = [];
  while (done.length < P.length) {
    const r = P.filter((p) => p.at <= t && rem[p.id] > 0).sort((a, b) => key(a, rem) - key(b, rem) || a.at - b.at);
    if (!r.length) { segs.push({ id: 'Idle', start: t, end: t + 1 }); t++; prev = null; continue; }
    const p = r[0];
    if (prev !== p.id) out.push(`t=${t}: ${p.id} runs (remaining ${rem[p.id]})`);
    prev = p.id; segs.push({ id: p.id, start: t, end: t + 1 }); rem[p.id]--; t++;
    if (rem[p.id] === 0) { out.push(`t=${t}: ${p.id} finished`); done.push({ ...p, ct: t }); }
  }
  return finish(out, done, segs);
}

function rr(v) {
  const q = v.q;
  const P = mk(v.procs);
  const out = [`== Round Robin (quantum = ${q}) ==`, header(P)];
  const ps = P.map((p) => ({ ...p })).sort((a, b) => a.at - b.at);
  const rem = {}; ps.forEach((p) => (rem[p.id] = p.bt));
  let t = 0, i = 0, queue = [], done = [], segs = [];
  const arrive = () => { while (i < ps.length && ps[i].at <= t) queue.push(ps[i++]); };
  arrive();
  while (queue.length || i < ps.length) {
    if (!queue.length) { segs.push({ id: 'Idle', start: t, end: ps[i].at }); t = ps[i].at; arrive(); continue; }
    const p = queue.shift();
    const run = Math.min(q, rem[p.id]);
    out.push(`t=${t}: ${p.id} runs for ${run} (remaining ${rem[p.id] - run})`);
    segs.push({ id: p.id, start: t, end: t + run });
    t += run; rem[p.id] -= run; arrive();
    if (rem[p.id] > 0) queue.push(p);
    else { out.push(`t=${t}: ${p.id} finished`); done.push({ ...p, ct: t }); }
  }
  return finish(out, done, segs);
}

/* ============================================================
   MEMORY MANAGEMENT
   ============================================================ */
const blockField = {
  type: 'table', key: 'blocks', label: 'Free memory blocks', countLabel: 'Number of blocks',
  rowLabel: 'Block ', min: 1, max: 10,
  cols: [{ key: 'size', label: 'Size (KB)', min: 1, max: 5000, rand: [50, 600, 50] }],
  def: [{ size: 100 }, { size: 500 }, { size: 200 }, { size: 300 }, { size: 600 }],
};
const reqField = {
  type: 'table', key: 'reqs', label: 'Process memory requests', countLabel: 'Number of processes',
  rowLabel: 'P', min: 1, max: 10,
  cols: [{ key: 'size', label: 'Request (KB)', min: 1, max: 5000, rand: [50, 450, 25] }],
  def: [{ size: 212 }, { size: 417 }, { size: 112 }, { size: 426 }],
};
const memFields = [blockField, reqField];

function alloc(v, name, pick) {
  const blocks = v.blocks.map((b) => b.size), procs = v.reqs.map((r) => r.size);
  const free = [...blocks], used = blocks.map(() => []), st = { ptr: 0 };
  const out = [`== ${name} ==`, `Free blocks (KB): ${blocks.join(', ')}`, `Requests  (KB): ${procs.join(', ')}`, ''];
  let failed = 0;
  procs.forEach((s, i) => {
    const c = free.map((b, j) => ({ b, j })).filter((x) => x.b >= s);
    if (!c.length) { failed++; out.push(`⚠ P${i + 1} (${s}KB) cannot be allocated - no block large enough`); return; }
    const x = pick(c, st);
    st.ptr = x.j;
    free[x.j] -= s; used[x.j].push({ label: `P${i + 1}`, size: s });
    out.push(`✔ P${i + 1} (${s}KB) -> block ${x.j + 1} (${blocks[x.j]}KB), leftover ${free[x.j]}KB`);
  });
  out.push('', `Remaining free blocks: ${free.join(', ')}`,
    `Total free = ${free.reduce((a, b) => a + b, 0)}KB | Allocated ${procs.length - failed}/${procs.length} processes`);
  return { lines: out, viz: { mem: blocks.map((b, j) => ({ size: b, used: used[j] })) } };
}

function translate(v) {
  const size = v.pageSize, table = v.table.map((r) => r.frame);
  const out = ['== Paging: Logical -> Physical Address ==', `Page size = ${size} bytes`,
    'Page table: ' + table.map((f, p) => (f < 0 ? `page ${p} -> (not in memory)` : `page ${p} -> frame ${f}`)).join(', '), ''];
  v.addrs.forEach(({ la }) => {
    const pg = Math.floor(la / size), off = la % size, fr = table[pg];
    if (fr === undefined) out.push(`⚠ Logical ${la}: page ${pg} not in page table -> invalid address (trap)`);
    else if (fr < 0) out.push(`⚠ Logical ${la}: page ${pg} not in memory -> page fault`);
    else out.push(`✔ Logical ${la}: page ${pg}, offset ${off} -> frame ${fr} -> physical ${fr * size + off}`);
  });
  return out;
}

/* ============================================================
   VIRTUAL MEMORY
   ============================================================ */
const vmFields = [
  num('frames', 'Number of frames', 3, 1, 8, 'Physical memory frames available'),
  {
    type: 'list', key: 'ref', label: 'Page reference string', def: [7, 0, 1, 2, 0, 3, 0, 4, 2, 3, 0, 3, 2, 1, 2, 0, 1, 7, 0, 1],
    vmin: 0, vmax: 99, minLen: 1, maxLen: 40, hint: 'Numbers separated by spaces or commas (max 40)',
    rand: randList(12, 20, 0, 7),
  },
];

function replace(v, name, policy) {
  const F = v.frames, ref = v.ref;
  const out = [`== ${name} Page Replacement (${F} frames) ==`, 'Reference string: ' + ref.join(' '), ''];
  const frames = [], bits = [], last = {}, freq = {}, loaded = {}, steps = [];
  let faults = 0, hand = 0;
  const score = (p, idx) => ({
    FIFO: loaded[p], LRU: last[p], MRU: -last[p], LFU: freq[p] * 1000 + loaded[p],
    Optimal: ref.indexOf(p, idx + 1) === -1 ? -1e9 : -ref.indexOf(p, idx + 1),
  }[policy]);
  ref.forEach((pg, idx) => {
    let note = 'HIT', fault = false, slot = frames.indexOf(pg);
    if (slot >= 0) { freq[pg]++; bits[slot] = 1; }
    else {
      faults++; fault = true; note = 'PAGE FAULT';
      if (frames.length < F) { slot = frames.length; frames.push(pg); }
      else {
        if (policy === 'Clock') {
          while (bits[hand]) { bits[hand] = 0; hand = (hand + 1) % F; }
          slot = hand; hand = (hand + 1) % F;
        } else slot = frames.reduce((b, p, i) => (score(p, idx) < score(frames[b], idx) ? i : b), 0);
        note += ` (evict ${frames[slot]})`; frames[slot] = pg;
      }
      bits[slot] = 1; loaded[pg] = idx; freq[pg] = 1;
    }
    last[pg] = idx;
    steps.push({ pg, frames: [...frames], fault, slot });
    out.push(`ref ${pad(pg, 3)} -> [${Array.from({ length: F }, (_, i) => frames[i] ?? '-').join(', ')}]  ${note}`);
  });
  const ratio = (((ref.length - faults) / ref.length) * 100).toFixed(1);
  out.push('', `✔ Total page faults = ${faults}, hits = ${ref.length - faults}, hit ratio = ${ratio}%`);
  return { lines: out, faults, ratio, viz: { frames: { F, steps } } };
}

function compare(v) {
  const pol = [['FIFO', 'FIFO'], ['LRU', 'LRU'], ['Optimal', 'Optimal'], ['MRU', 'MRU'], ['LFU', 'LFU'], ['Second Chance (Clock)', 'Clock']];
  const rows = pol.map(([n, p]) => { const r = replace(v, n, p); return [n, r.faults, v.ref.length - r.faults, r.ratio + '%']; });
  const best = rows.reduce((a, b) => (b[1] < a[1] ? b : a));
  return {
    lines: ['== Page Replacement Policy Comparison ==', 'Reference string: ' + v.ref.join(' '), `Frames: ${v.frames}`, '',
      ...rows.map((r) => `${pad(r[0], 24)} faults=${r[1]}  hits=${r[2]}  hit ratio=${r[3]}`), '', `✔ Best policy here: ${best[0]} (${best[1]} faults)`],
    viz: { table: { head: ['Policy', 'Faults', 'Hits', 'Hit ratio'], rows } },
  };
}

/* ============================================================
   SYNCHRONIZATION
   ============================================================ */
const raceFields = (withMode) => [
  num('threads', 'Number of threads', 2, 2, 6),
  num('incs', 'Increments per thread', 2, 1, 5, 'Each thread does counter = counter + 1 this many times'),
  ...(withMode ? [{
    type: 'select', key: 'mode', label: 'Thread interleaving', def: 'worst',
    options: [['worst', 'Worst case (every thread reads first)'], ['random', 'Random interleaving (differs each run)']],
  }] : []),
];

function race(v, locked) {
  const T = v.threads, K = v.incs, exp = T * K;
  const out = [`== Shared Counter ${locked ? 'WITH' : 'WITHOUT'} Mutex ==`,
    `${T} threads, each increments the counter ${K} time(s). Expected = ${exp}`, ''];
  let c = 0;
  if (locked) {
    for (let t = 1; t <= T; t++) for (let k = 0; k < K; k++) {
      out.push(`T${t}: lock()   -> read ${c}, write ${c + 1}, unlock()`); c++;
    }
    out.push('', `✔ Final counter = ${c} (correct)`);
    return out;
  }
  const sched = [];
  if (v.mode === 'random') {
    const left = Array(T).fill(K * 2);
    while (left.some((x) => x > 0)) {
      const live = left.map((x, i) => (x > 0 ? i : -1)).filter((i) => i >= 0);
      const t = live[Math.floor(Math.random() * live.length)];
      sched.push([t + 1, (K * 2 - left[t]) % 2 === 0 ? 'r' : 'w']); left[t]--;
    }
  } else {
    for (let k = 0; k < K; k++) {
      for (let t = 1; t <= T; t++) sched.push([t, 'r']);
      for (let t = 1; t <= T; t++) sched.push([t, 'w']);
    }
  }
  const r = {};
  sched.forEach(([t, op]) => {
    if (op === 'r') { r[t] = c; out.push(`T${t}: reads counter = ${c}`); }
    else { c = r[t] + 1; out.push(`T${t}: writes counter = ${c}`); }
  });
  out.push('');
  out.push(c === exp
    ? `✔ Final counter = ${c} - no update was lost this time (still unsafe without a lock!)`
    : `⚠ Final counter = ${c} (expected ${exp}) - lost update = RACE CONDITION`);
  return out;
}

function prodCons(v) {
  const N = v.bufSize, seq = v.seq.toUpperCase().replace(/[^PC]/g, '');
  const out = ['== Producer-Consumer (Semaphores) ==', `Buffer size = ${N} | empty=${N}, full=0, mutex=1`, `Operations: ${seq.split('').join(' ')}`, ''];
  let empty = N, full = 0, item = 0;
  const q = [];
  seq.split('').forEach((a) => {
    if (a === 'P') {
      if (empty === 0) { out.push('⚠ Producer: wait(empty) -> BLOCKED (buffer full)'); return; }
      empty--; q.push(++item); full++;
      out.push(`Producer: produced item ${item}   | buffer=[${q}] empty=${empty} full=${full}`);
    } else {
      if (full === 0) { out.push('⚠ Consumer: wait(full) -> BLOCKED (buffer empty)'); return; }
      full--; const x = q.shift(); empty++;
      out.push(`Consumer: consumed item ${x}   | buffer=[${q}] empty=${empty} full=${full}`);
    }
  });
  out.push('', '✔ Producer and consumer stayed synchronized');
  return out;
}

function philosophers(v) {
  const n = v.n;
  const out = ['== Dining Philosophers (resource ordering) ==',
    `${n} philosophers, ${n} forks, ${v.meals} meal(s) each. Each picks the lower-numbered fork first -> no deadlock`, ''];
  const left = Array(n).fill(v.meals);
  let round = 0;
  while (left.some((x) => x > 0)) {
    out.push(`-- Round ${++round} --`);
    const busy = new Set();
    for (let p = 0; p < n; p++) {
      if (!left[p]) continue;
      const a = Math.min(p, (p + 1) % n), b = Math.max(p, (p + 1) % n);
      if (busy.has(a) || busy.has(b)) { out.push(`   Philosopher ${p}: waits (fork ${busy.has(a) ? a : b} in use)`); continue; }
      busy.add(a); busy.add(b); left[p]--;
      out.push(`Philosopher ${p}: picks fork ${a}, fork ${b} -> EATING -> puts both down`);
    }
  }
  out.push('', `✔ All philosophers ate in ${round} round(s), no deadlock occurred`);
  return out;
}

/* ============================================================
   PCB
   ============================================================ */
const nameRule = { pattern: /^[\w .-]{1,20}$/, error: 'Process name: 1-20 letters, digits, spaces, _ . - only.' };
const hexRule = { pattern: /^(0x)?[0-9a-fA-F]{1,8}$/, error: 'Register values must be hex, e.g. 0x4000.' };
const hex = (s) => '0x' + s.replace(/^0x/i, '').toUpperCase();

const pcbFields = [{
  type: 'table', key: 'procs', label: 'Processes to create', countLabel: 'Number of processes',
  rowLabel: 'PID ', start: 101, min: 1, max: 10,
  cols: [
    { key: 'name', label: 'Name', type: 'text', fill: (i) => `process${i + 1}` },
    { key: 'pri', label: 'Priority', min: 0, max: 99, rand: [1, 5] },
    { key: 'mem', label: 'Memory (MB)', min: 1, max: 4096, rand: [10, 200, 10] },
  ],
  def: [
    { name: 'browser', pri: 2, mem: 120 }, { name: 'editor', pri: 3, mem: 40 }, { name: 'music', pri: 1, mem: 25 },
  ],
}];

function pcbView(v) {
  const out = ['== Process Creation & PCB Table ==', ''];
  v.procs.forEach((p, i) => {
    out.push(`✔ Created PCB for "${p.name}"`,
      `   PID=${101 + i} | State=READY | Priority=${p.pri}`,
      `   Program Counter=0x${(0x4000 + i * 0x1010).toString(16).toUpperCase()} | Memory=${p.mem}MB`);
  });
  out.push('', `Total processes in system: ${v.procs.length}`);
  return out;
}

function states(v) {
  const out = [`== Process State Transitions (PID ${v.pid}, "${v.name}") ==`];
  const steps = [['NEW', 'READY', 'admitted by long-term scheduler'], ['READY', 'RUNNING', 'dispatcher gives CPU']];
  for (let i = 1; i <= v.io; i++) {
    steps.push(['RUNNING', 'WAITING', `process requests I/O (#${i})`], ['WAITING', 'READY', 'I/O completed (interrupt)'],
      ['READY', 'RUNNING', 'dispatcher gives CPU again']);
  }
  steps.push(['RUNNING', 'TERMINATED', 'process calls exit()']);
  steps.forEach(([a, b, why], i) => out.push(`${i + 1}. ${pad(a, 8)} -> ${pad(b, 11)} (${why})`));
  out.push('', '✔ PCB state field updated at every transition');
  return out;
}

function ctxSwitch(v) {
  return [`== Context Switch: PID ${v.from} -> PID ${v.to} ==`, `Timer interrupt fired (quantum of ${v.quantum}ms expired)`,
    `1. Save CPU registers of PID ${v.from} into its PCB (PC=${hex(v.pc1)}, SP=${hex(v.sp1)})`,
    `2. PID ${v.from} state: RUNNING -> READY (moved to ready queue)`,
    `3. Scheduler picks PID ${v.to} from ready queue`,
    `4. Load registers from PCB of PID ${v.to} (PC=${hex(v.pc2)}, SP=${hex(v.sp2)})`,
    `5. PID ${v.to} state: READY -> RUNNING`, '', `✔ Context switch complete. CPU now executing PID ${v.to}`];
}

/* ============================================================
   TOPICS
   ============================================================ */
const sched = (name, desc, fields, run) => ({ name, desc, fields, run });
const bestFit = (c) => c.reduce((a, b) => (b.b < a.b ? b : a));
const worstFit = (c) => c.reduce((a, b) => (b.b > a.b ? b : a));

export const topics = [
  { id: 'sync', icon: '🔒', name: 'Synchronization', desc: 'Semaphores, mutexes and race conditions',
    programs: [
      { name: 'Producer-Consumer', desc: 'Bounded buffer with semaphores',
        fields: [
          num('bufSize', 'Buffer size', 3, 1, 10),
          { type: 'text', key: 'seq', label: 'Operation sequence', def: 'PPPPCPCCCC', pattern: /^[PCpc\s,]{1,60}$/,
            error: 'Sequence may only contain P (produce) and C (consume), up to 60 characters.',
            hint: 'P = producer acts, C = consumer acts',
            rand: () => Array.from({ length: rnd(10, 16) }, () => (Math.random() < 0.55 ? 'P' : 'C')).join('') },
        ], run: prodCons },
      { name: 'Dining Philosophers', desc: 'Deadlock-free fork picking',
        fields: [num('n', 'Number of philosophers', 5, 2, 10), num('meals', 'Meals per philosopher', 1, 1, 3)], run: philosophers },
      { name: 'Race Condition (No Lock)', desc: 'Lost update demo', fields: raceFields(true), run: (v) => race(v, false) },
      { name: 'Mutex Counter (Fixed)', desc: 'Same counter, protected by a lock', fields: raceFields(false), run: (v) => race(v, true) },
    ] },
  { id: 'dead', icon: '⛓️', name: 'Deadlocks', desc: 'Avoidance, detection and recovery',
    programs: deadlockPrograms },
  { id: 'pcb', icon: '🧾', name: 'PCB', desc: 'Process Control Block and process states',
    programs: [
      { name: 'Create Processes & View PCB', desc: 'PCB fields for each process', fields: pcbFields, run: pcbView },
      { name: 'State Transitions', desc: 'New, Ready, Running, Waiting, Terminated',
        fields: [
          { type: 'text', key: 'name', label: 'Process name', def: 'browser', ...nameRule },
          num('pid', 'PID', 101, 1, 99999),
          num('io', 'Number of I/O requests', 1, 0, 4, 'How many times the process waits for I/O before exiting'),
        ], run: states },
      { name: 'Context Switch', desc: 'Save and restore CPU state',
        fields: [
          num('from', 'Outgoing PID', 101, 1, 99999), num('to', 'Incoming PID', 102, 1, 99999),
          num('quantum', 'Time quantum (ms)', 10, 1, 1000),
          { type: 'text', key: 'pc1', label: 'Outgoing PC', def: '0x4000', ...hexRule },
          { type: 'text', key: 'sp1', label: 'Outgoing SP', def: '0xFF10', ...hexRule },
          { type: 'text', key: 'pc2', label: 'Incoming PC', def: '0x5A10', ...hexRule },
          { type: 'text', key: 'sp2', label: 'Incoming SP', def: '0xEE20', ...hexRule },
        ],
        validate: (v) => (v.from === v.to ? 'Outgoing and incoming PID must be different.' : null), run: ctxSwitch },
    ] },
  { id: 'mem', icon: '🧠', name: 'Memory Management', desc: 'Allocation strategies and paging',
    programs: [
      { name: 'First Fit', desc: 'First block big enough', fields: memFields, run: (v) => alloc(v, 'First Fit', (c) => c[0]) },
      { name: 'Next Fit', desc: 'First fit, resuming from last allocation', fields: memFields,
        run: (v) => alloc(v, 'Next Fit', (c, st) => c.find((x) => x.j >= st.ptr) ?? c[0]) },
      { name: 'Best Fit', desc: 'Smallest block that fits', fields: memFields, run: (v) => alloc(v, 'Best Fit', bestFit) },
      { name: 'Worst Fit', desc: 'Largest block available', fields: memFields, run: (v) => alloc(v, 'Worst Fit', worstFit) },
      { name: 'Paging Address Translation', desc: 'Logical to physical address',
        fields: [
          num('pageSize', 'Page size (bytes)', 1024, 1, 65536),
          { type: 'table', key: 'table', label: 'Page table', countLabel: 'Number of pages', rowLabel: 'Page ', start: 0, min: 1, max: 16,
            cols: [{ key: 'frame', label: 'Frame (-1 = not in memory)', min: -1, max: 255, rand: [0, 15], unique: true, fill: (i) => i }],
            def: [{ frame: 5 }, { frame: 2 }, { frame: 7 }, { frame: 0 }] },
          { type: 'table', key: 'addrs', label: 'Logical addresses to translate', countLabel: 'Number of addresses', rowLabel: 'Address ', min: 1, max: 10,
            cols: [{ key: 'la', label: 'Logical address', min: 0, max: 10000000, rand: [0, 6000] }],
            def: [{ la: 100 }, { la: 1500 }, { la: 3000 }, { la: 5000 }] },
        ], run: translate },
    ] },
  { id: 'vm', icon: '💾', name: 'Virtual Memory', desc: 'Page replacement policies',
    programs: [
      ['FIFO', 'Evict the oldest loaded page', 'FIFO'], ['LRU', 'Evict the least recently used page', 'LRU'],
      ['Optimal', 'Evict the page used farthest in future', 'Optimal'], ['MRU', 'Evict the most recently used page', 'MRU'],
      ['LFU', 'Evict the least frequently used page', 'LFU'], ['Second Chance (Clock)', 'Reference bit + clock hand', 'Clock'],
    ].map(([name, desc, p]) => ({ name, desc, fields: vmFields, run: (v) => replace(v, name, p) }))
      .concat([{ name: 'Compare All Policies', desc: 'Faults and hit ratio table', fields: vmFields, run: compare }]) },
  { id: 'disk', icon: '💿', name: 'Disk Scheduling', desc: 'Head movement and seek time algorithms',
    programs: [
      ['FCFS', 'Serve requests in arrival order', false, false], ['SSTF', 'Closest request first', false, false],
      ['SCAN', 'Elevator - sweep to the disk end, then reverse', true, false], ['C-SCAN', 'Sweep one way, jump back to the start', true, true],
      ['LOOK', 'Like SCAN but reverses at the last request', true, false], ['C-LOOK', 'Like C-SCAN but jumps to the first request', true, true],
    ].map(([a, desc, dir, jump]) => ({ name: a, desc, fields: diskFields(dir, jump), validate: diskValidate, run: (v) => diskRun(a, v) }))
      .concat([{ name: 'Compare All Algorithms', desc: 'Total seek distance table', fields: diskFields(true, true), validate: diskValidate, run: diskCompare }]) },
  { id: 'sched', icon: '⏱️', name: 'Scheduling', desc: 'CPU scheduling with Gantt charts',
    programs: [
      sched('FCFS', 'First come, first served', schedFields(false), (v) => nonPre(v, 'FCFS', (p) => p.at)),
      sched('SJF (Non-preemptive)', 'Shortest burst first', schedFields(false), (v) => nonPre(v, 'SJF', (p) => p.bt)),
      sched('SRTF (Preemptive SJF)', 'Shortest remaining time first', schedFields(false),
        (v) => preempt(v, 'SRTF (Preemptive SJF)', (p, rem) => rem[p.id])),
      sched('Priority (Non-preemptive)', 'Lower number = higher priority', schedFields(true), (v) => nonPre(v, 'Priority', (p) => p.pr)),
      sched('Priority (Preemptive)', 'Higher-priority arrival preempts CPU', schedFields(true),
        (v) => preempt(v, 'Priority (Preemptive)', (p) => p.pr)),
      sched('Round Robin', 'You choose the time quantum', schedFields(false, true), rr),
    ] },
];
