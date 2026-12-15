import { rnd } from './inputs.js';

/* ============================================================
   DEADLOCKS
   Three resource types (A, B, C) are used for the matrix-based programs.
   ============================================================ */
const RES = ['A', 'B', 'C'];
const pad = (s, n) => String(s).padEnd(n);
const vec = (a) => `[${a.join(', ')}]`;
const le = (a, b) => a.every((x, i) => x <= b[i]);
const plus = (a, b) => a.map((x, i) => x + b[i]);
const minus = (a, b) => a.map((x, i) => x - b[i]);
const sum = (a) => a.reduce((s, x) => s + x, 0);
const P = (i) => 'P' + i;

const rcols = (pre, lab, rand) =>
  [1, 2, 3].map((i) => ({ key: pre + i, label: `${lab} ${RES[i - 1]}`, min: 0, max: 99, rand }));
const grab = (p, pre) => [1, 2, 3].map((i) => p[pre + i]);
const rows6 = (rs, a, b) => rs.map((r) => ({ [a + 1]: r[0], [a + 2]: r[1], [a + 3]: r[2], [b + 1]: r[3], [b + 2]: r[4], [b + 3]: r[5] }));

const availField = {
  type: 'list', key: 'avail', label: 'Available resources (A, B, C)', def: [3, 3, 2],
  vmin: 0, vmax: 99, minLen: 3, maxLen: 3, hint: 'Exactly 3 numbers: free instances of resource types A, B and C',
  rand: () => [rnd(0, 5), rnd(0, 5), rnd(0, 5)].join(', '),
};

/* ---------- Banker's algorithm ---------- */
const bankTable = {
  type: 'table', key: 'procs', label: 'Current allocation and maximum demand', countLabel: 'Number of processes',
  rowLabel: 'P', start: 0, min: 1, max: 8,
  cols: [...rcols('a', 'Alloc', [0, 3]), ...rcols('m', 'Max', [3, 9])],
  def: rows6([[0, 1, 0, 7, 5, 3], [2, 0, 0, 3, 2, 2], [3, 0, 2, 9, 0, 2], [2, 1, 1, 2, 2, 2], [0, 0, 2, 4, 3, 3]], 'a', 'm'),
};

const bankValidate = (v) => {
  const bad = v.procs.findIndex((p) => !le(grab(p, 'a'), grab(p, 'm')));
  return bad >= 0 ? `${P(bad)}: Max demand must be at least the current allocation for every resource.` : null;
};

const matrices = (v) => {
  const alloc = v.procs.map((p) => grab(p, 'a')), max = v.procs.map((p) => grab(p, 'm'));
  return { alloc, max, need: max.map((m, i) => minus(m, alloc[i])) };
};

/* Safety algorithm: returns { safe, order: [{ i, work }], work, stuck } */
function safety(alloc, need, avail, out) {
  const n = alloc.length;
  let work = [...avail], ptr = 0;
  const done = Array(n).fill(false), order = [];
  out.push(`Work = Available = ${vec(work)}`);
  while (order.length < n) {
    let pick = -1;
    for (let k = 0; k < n; k++) {
      const i = (ptr + k) % n;
      if (!done[i] && le(need[i], work)) { pick = i; break; }
    }
    if (pick < 0) break;
    const before = work;
    work = plus(work, alloc[pick]); done[pick] = true; ptr = (pick + 1) % n;
    order.push({ i: pick, work: [...work] });
    out.push(`${P(pick)}: Need ${vec(need[pick])} <= Work ${vec(before)} -> can finish, releases ${vec(alloc[pick])} -> Work = ${vec(work)}`);
  }
  const stuck = done.map((d, i) => (d ? -1 : i)).filter((i) => i >= 0);
  if (stuck.length) out.push(`⚠ No unfinished process has Need <= Work ${vec(work)}  (stuck: ${stuck.map(P).join(', ')})`);
  return { safe: !stuck.length, order, work, stuck };
}

const seqViz = (label, order, safe) => ({
  label, safe, items: order.map((o) => ({ id: P(o.i), work: 'Work ' + vec(o.work) })),
});

function bankSafety(v) {
  const { alloc, max, need } = matrices(v);
  const out = ["== Banker's Algorithm: Safety Check ==", `Resource types A, B, C | Available = ${vec(v.avail)}`, '', 'Need = Max - Allocation:'];
  alloc.forEach((a, i) => out.push(`${pad(P(i), 4)} Alloc ${pad(vec(a), 11)} Max ${pad(vec(max[i]), 11)} Need ${vec(need[i])}`));
  out.push('');
  const r = safety(alloc, need, v.avail, out);
  out.push('', r.safe
    ? `✔ SAFE state. One safe sequence: ${r.order.map((o) => P(o.i)).join(' -> ')}`
    : '⚠ UNSAFE state - the system may deadlock. No safe sequence exists.');
  return {
    lines: out,
    viz: {
      table: { head: ['PID', 'Allocation', 'Max', 'Need'], rows: alloc.map((a, i) => [P(i), vec(a), vec(max[i]), vec(need[i])]) },
      seq: seqViz(r.safe ? 'Safe sequence' : 'Processes that could finish before getting stuck', r.order, r.safe),
    },
  };
}

function bankRequest(v) {
  const { alloc, max, need } = matrices(v);
  const i = v.pid, rq = v.req;
  const out = ["== Banker's Algorithm: Resource Request ==", `${P(i)} requests ${vec(rq)} | Available = ${vec(v.avail)}`,
    `${P(i)}: Need = ${vec(need[i])}`, ''];
  const result = (granted) => ({
    lines: out,
    viz: { table: { head: ['PID', 'Allocation', 'Max', 'Need'], rows: alloc.map((a, j) => [P(j), vec(a), vec(max[j]), vec(need[j])]) } , ...(granted ? { seq: granted } : {}) },
  });
  if (!le(rq, need[i])) {
    out.push(`⚠ Request ${vec(rq)} exceeds ${P(i)}'s maximum claim (Need ${vec(need[i])}) -> ERROR, request rejected`);
    return result();
  }
  out.push(`Step 1: Request <= Need  ${vec(rq)} <= ${vec(need[i])}  OK`);
  if (!le(rq, v.avail)) {
    out.push(`⚠ Step 2: Request <= Available fails (${vec(rq)} vs ${vec(v.avail)}) -> ${P(i)} must WAIT`);
    return result();
  }
  out.push(`Step 2: Request <= Available  ${vec(rq)} <= ${vec(v.avail)}  OK`, '', 'Step 3: pretend to allocate, then test safety:');
  const avail2 = minus(v.avail, rq), alloc2 = alloc.map((a, j) => (j === i ? plus(a, rq) : a)), need2 = need.map((nd, j) => (j === i ? minus(nd, rq) : nd));
  out.push(`   Available = ${vec(avail2)}, ${P(i)} Alloc = ${vec(alloc2[i])}, ${P(i)} Need = ${vec(need2[i])}`);
  const r = safety(alloc2, need2, avail2, out);
  out.push('');
  if (r.safe) {
    out.push(`✔ Resulting state is SAFE (${r.order.map((o) => P(o.i)).join(' -> ')}) -> request GRANTED`);
    return {
      lines: out,
      viz: {
        table: { head: ['PID', 'Allocation (after)', 'Max', 'Need (after)'], rows: alloc2.map((a, j) => [P(j), vec(a), vec(max[j]), vec(need2[j])]) },
        seq: seqViz('Safe sequence after granting', r.order, true),
      },
    };
  }
  out.push('⚠ Resulting state is UNSAFE -> request DENIED, allocation rolled back, process waits');
  return result();
}

/* ---------- Deadlock detection + recovery ---------- */
const detTable = {
  type: 'table', key: 'procs', label: 'Current allocation and outstanding requests', countLabel: 'Number of processes',
  rowLabel: 'P', start: 0, min: 1, max: 8,
  cols: [...rcols('a', 'Alloc', [0, 3]), ...rcols('r', 'Request', [0, 3])],
  def: rows6([[0, 1, 0, 0, 0, 0], [2, 0, 0, 2, 0, 2], [3, 0, 3, 0, 0, 1], [2, 1, 1, 1, 0, 0], [0, 0, 2, 0, 0, 2]], 'a', 'r'),
};
const detAvail = { ...availField, def: [0, 0, 0], rand: () => [rnd(0, 2), rnd(0, 2), rnd(0, 2)].join(', ') };

function detectCore(alloc, req, avail, removed, out, verbose) {
  const n = alloc.length;
  let work = [...avail];
  removed.forEach((i) => { work = plus(work, alloc[i]); });
  const fin = alloc.map((a, i) => removed.has(i) || sum(a) === 0);
  const order = [];
  if (verbose) {
    out.push(`Work = Available = ${vec(avail)}`);
    alloc.forEach((a, i) => { if (!removed.has(i) && sum(a) === 0) out.push(`${P(i)} holds nothing -> cannot be part of a deadlock, marked finished`); });
  }
  let ptr = 0;
  for (;;) {
    let pick = -1;
    for (let k = 0; k < n; k++) {
      const i = (ptr + k) % n;
      if (!fin[i] && le(req[i], work)) { pick = i; break; }
    }
    if (pick < 0) break;
    const before = work;
    work = plus(work, alloc[pick]); fin[pick] = true; ptr = (pick + 1) % n;
    order.push({ i: pick, work: [...work] });
    if (verbose) out.push(`${P(pick)}: Request ${vec(req[pick])} <= Work ${vec(before)} -> can finish, reclaim ${vec(alloc[pick])} -> Work = ${vec(work)}`);
  }
  return { order, dead: fin.map((f, i) => (f ? -1 : i)).filter((i) => i >= 0), work };
}

function detect(v) {
  const alloc = v.procs.map((p) => grab(p, 'a')), req = v.procs.map((p) => grab(p, 'r'));
  const out = ['== Deadlock Detection ==', `Available = ${vec(v.avail)} | Recovery: ${v.recover === 'terminate' ? 'terminate victims' : 'none (detect only)'}`, ''];
  alloc.forEach((a, i) => out.push(`${pad(P(i), 4)} Alloc ${pad(vec(a), 11)} Request ${vec(req[i])}`));
  out.push('');
  const removed = new Set(), victims = [];
  let r = detectCore(alloc, req, v.avail, removed, out, true);
  if (!r.dead.length) {
    out.push('', `✔ No deadlock. Every process can finish: ${r.order.map((o) => P(o.i)).join(' -> ')}`);
  } else {
    out.push('', `⚠ DEADLOCK detected among: ${r.dead.map(P).join(', ')}`);
    if (v.recover === 'terminate') {
      out.push('', '-- Recovery: terminate one deadlocked process at a time (victim = holds the most resources) --');
      while (r.dead.length) {
        const vi = r.dead.reduce((b, i) => (sum(alloc[i]) > sum(alloc[b]) ? i : b), r.dead[0]);
        removed.add(vi); victims.push(vi);
        out.push(`Terminate ${P(vi)} (holds ${vec(alloc[vi])}) -> resources returned to the pool`);
        r = detectCore(alloc, req, v.avail, removed, out, false);
        out.push(r.dead.length ? `   Still deadlocked: ${r.dead.map(P).join(', ')}` : `   No deadlock remains. Remaining order: ${r.order.map((o) => P(o.i)).join(' -> ')}`);
      }
      out.push('', `✔ Deadlock resolved by terminating ${victims.map(P).join(', ')}`);
    } else {
      out.push('⚠ Choose "Terminate victims" in the inputs to watch recovery.');
    }
  }
  const status = (i) => (removed.has(i) ? 'Terminated (victim)' : r.dead.includes(i) ? 'DEADLOCKED' : 'Can finish');
  return {
    lines: out,
    viz: {
      table: { head: ['PID', 'Allocation', 'Request', 'Status'], rows: alloc.map((a, i) => [P(i), vec(a), vec(req[i]), status(i)]) },
      seq: seqViz(r.dead.length ? 'Processes that can finish' : 'Completion order', r.order, !r.dead.length),
    },
  };
}

/* ---------- Wait-for graph ---------- */
const wfgField = {
  type: 'table', key: 'procs', label: 'Who is each process waiting for?', countLabel: 'Number of processes',
  rowLabel: 'P', start: 1, min: 2, max: 8,
  cols: [{ key: 'w', label: 'Waits for (0 = nobody)', min: 0, max: 8 }],
  def: [{ w: 2 }, { w: 3 }, { w: 1 }, { w: 1 }, { w: 0 }],
};

function waitFor(v) {
  const n = v.procs.length, w = v.procs.map((p) => p.w - 1);
  const out = ['== Wait-For Graph: Cycle Detection ==', 'Edge Pi -> Pj means Pi is waiting for a resource held by Pj', ''];
  w.forEach((t, i) => out.push(t < 0 ? `${P(i + 1)} waits for nobody` : `${P(i + 1)} -> ${P(t + 1)}`));
  out.push('', 'Following the edges from each process:');
  const state = Array(n).fill(0), cyc = new Set();
  for (let s = 0; s < n; s++) {
    if (state[s]) continue;
    const path = []; let u = s;
    while (u >= 0 && state[u] === 0) { state[u] = 1; path.push(u); u = w[u]; }
    const chain = path.map((x) => P(x + 1)).join(' -> ');
    if (u >= 0 && state[u] === 1) {
      path.slice(path.indexOf(u)).forEach((x) => cyc.add(x));
      out.push(`From ${P(s + 1)}: ${chain} -> ${P(u + 1)}   <- cycle found!`);
    } else out.push(`From ${P(s + 1)}: ${chain}${u >= 0 ? ` -> ${P(u + 1)} (already checked)` : ' (ends at a running process)'} - no cycle`);
    path.forEach((x) => { state[x] = 2; });
  }
  const blocked = new Set();
  for (let i = 0; i < n; i++) {
    if (cyc.has(i)) continue;
    let u = w[i], steps = 0;
    while (u >= 0 && !cyc.has(u) && steps++ < n) u = w[u];
    if (u >= 0 && cyc.has(u)) blocked.add(i);
  }
  out.push('');
  if (cyc.size) {
    out.push(`⚠ DEADLOCK: processes in a cycle = ${[...cyc].sort((a, b) => a - b).map((x) => P(x + 1)).join(', ')}`);
    if (blocked.size) out.push(`⚠ Also stuck forever (waiting on a deadlocked process): ${[...blocked].sort((a, b) => a - b).map((x) => P(x + 1)).join(', ')}`);
    out.push('✔ Fix: break the cycle by terminating or pre-empting one process in it');
  } else out.push('✔ No cycle in the wait-for graph -> no deadlock');
  const state2 = (i) => (cyc.has(i) ? 'DEADLOCKED' : blocked.has(i) ? 'Blocked by deadlock' : w[i] >= 0 ? 'Waiting (will proceed)' : 'Running / free');
  return {
    lines: out,
    viz: {
      wfg: { n, w, cyc: [...cyc], blocked: [...blocked] },
      table: { head: ['Process', 'Waits for', 'State'], rows: w.map((t, i) => [P(i + 1), t < 0 ? '-' : P(t + 1), state2(i)]) },
    },
  };
}

/* ---------- Programs ---------- */
export const deadlockPrograms = [
  { name: "Banker's Safety Check", desc: 'Is the current state safe? Find a safe sequence',
    fields: [bankTable, availField], validate: bankValidate, run: bankSafety },
  { name: "Banker's Resource Request", desc: 'Grant or deny a request using the safety test',
    fields: [bankTable, availField,
      { type: 'number', key: 'pid', label: 'Requesting process (index)', def: 1, min: 0, max: 7, hint: 'P0 is index 0' },
      { type: 'list', key: 'req', label: 'Request vector (A, B, C)', def: [1, 0, 2], vmin: 0, vmax: 99, minLen: 3, maxLen: 3,
        hint: 'Exactly 3 numbers', rand: () => [rnd(0, 3), rnd(0, 2), rnd(0, 3)].join(', ') }],
    validate: (v) => bankValidate(v) ?? (v.pid >= v.procs.length ? `Requesting process must be between 0 and ${v.procs.length - 1}.` : null),
    run: bankRequest },
  { name: 'Deadlock Detection & Recovery', desc: 'Find deadlocked processes, then terminate victims',
    fields: [detTable, detAvail,
      { type: 'select', key: 'recover', label: 'Recovery strategy', def: 'terminate',
        options: [['terminate', 'Terminate victims one by one'], ['none', 'Detect only']] }],
    run: detect },
  { name: 'Wait-For Graph', desc: 'Detect a circular wait with an animated graph',
    fields: [wfgField],
    validate: (v) => {
      const n = v.procs.length, bad = v.procs.findIndex((p) => p.w > n);
      if (bad >= 0) return `${P(bad + 1)}: "Waits for" must be 0 or a process number from 1 to ${n}.`;
      const self = v.procs.findIndex((p, i) => p.w === i + 1);
      return self >= 0 ? `${P(self + 1)} cannot wait for itself.` : null;
    },
    run: waitFor },
];
