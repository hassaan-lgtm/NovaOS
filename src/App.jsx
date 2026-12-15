import { Fragment, useState, useEffect, useRef, useMemo } from 'react';
import { topics } from './data.js';
import { initialRaw, parseParams, resizeRows, randomRows, rowLabel } from './inputs.js';

const cls = (l) => (l.startsWith('==') ? 'hd' : l.startsWith('✔') ? 'ok' : l.startsWith('⚠') ? 'warn' : '');

const colorOf = (id) => (id === 'Idle' ? 'idle' : 'c' + (parseInt(id.slice(1), 10) % 6));

function DiskAnim({ d }) {
  const { cyl, path, total, countJump = true } = d;
  const n = path.length;
  const geo = useMemo(() => {
    const L = [0], cum = [0];
    for (let i = 1; i < n; i++) {
      const dist = Math.abs(path[i].pos - path[i - 1].pos);
      L[i] = path[i].kind === 'jump' ? cyl * 0.05 : Math.max(dist, cyl * 0.02);
      cum[i] = cum[i - 1] + L[i];
    }
    return { L, cum, end: cum[n - 1], reqTotal: path.filter((p) => p.kind === 'req').length };
  }, [d]);

  const sRef = useRef(0);
  const [s, setS] = useState(0);
  const [play, setPlay] = useState(true);
  const [speed, setSpeed] = useState(1);
  const setTo = (v) => { sRef.current = v; setS(v); };

  useEffect(() => {
    if (!play) return;
    let last = performance.now(), id;
    const tick = (now) => {
      const dt = Math.min(0.1, (now - last) / 1000); last = now;
      sRef.current = Math.min(geo.end, sRef.current + dt * cyl * 0.4 * speed);
      setS(sRef.current);
      if (sRef.current >= geo.end) setPlay(false); else id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [play, speed, geo, cyl]);

  const finished = s >= geo.end - 1e-9;
  let k = 0;
  while (k < n - 1 && geo.cum[k + 1] <= s + 1e-9) k++;
  const moving = k < n - 1;
  const frac = moving ? Math.min(1, (s - geo.cum[k]) / geo.L[k + 1]) : 0;
  const pos = moving ? path[k].pos + (path[k + 1].pos - path[k].pos) * frac : path[k].pos;
  const counts = (j) => !(path[j].kind === 'jump' && !countJump);
  let moved = 0;
  for (let j = 1; j <= k; j++) if (counts(j)) moved += Math.abs(path[j].pos - path[j - 1].pos);
  if (moving && counts(k + 1)) moved += Math.abs(path[k + 1].pos - path[k].pos) * frac;
  const served = path.slice(0, k + 1).filter((p) => p.kind === 'req').length;
  const nextKind = moving ? path[k + 1].kind : null;

  const togglePlay = () => {
    if (!play && finished) setTo(0);
    setPlay(!play);
  };
  const stepFwd = () => { setPlay(false); const i = geo.cum.findIndex((c) => c > s + 1e-6); if (i >= 0) setTo(geo.cum[i]); };
  const stepBack = () => {
    setPlay(false);
    let i = -1;
    geo.cum.forEach((c, j) => { if (c < s - 1e-6) i = j; });
    setTo(i >= 0 ? geo.cum[i] : 0);
  };

  /* ---- linear track + trace geometry ---- */
  const W = 720, Lm = 24, Rm = 24, trackY = 46, top = 96;
  const gap = Math.max(14, Math.min(32, 380 / Math.max(1, n - 1)));
  const H = top + (n - 1) * gap + 26;
  const x = (p) => Lm + (p / (cyl - 1)) * (W - Lm - Rm);
  const ys = (i) => top + i * gap;
  const hx = x(pos), hy = top + (k + frac) * gap;
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => Math.round(f * (cyl - 1)));

  /* ---- platter geometry ---- */
  const C = 120, Rout = 104, Rin = 30, theta = (-150 * Math.PI) / 180;
  const rad = (c) => Rout - (c / (cyl - 1)) * (Rout - Rin);
  const tip = [C + rad(pos) * Math.cos(theta), C + rad(pos) * Math.sin(theta)];

  return (
    <div className="disk">
      <div className="dtop">
        <svg className="platter" viewBox="0 0 240 240" width="240" height="240">
          <circle cx={C} cy={C} r={Rout + 4} className="pl-body" />
          {[0.25, 0.5, 0.75].map((f) => <circle key={f} cx={C} cy={C} r={Rin + f * (Rout - Rin)} className="pl-ring" />)}
          <g className="spin" style={{ animationPlayState: play ? 'running' : 'paused' }}>
            {[0, 60, 120, 180, 240, 300].map((a) => (
              <line key={a} x1={C} y1={C} x2={C + (Rout + 4) * Math.cos((a * Math.PI) / 180)} y2={C + (Rout + 4) * Math.sin((a * Math.PI) / 180)} className="pl-spoke" />
            ))}
            {path.map((p, i) => p.kind === 'req' && (
              <circle key={i} cx={C + rad(p.pos) * Math.cos(i * 2.4)} cy={C + rad(p.pos) * Math.sin(i * 2.4)} r="5"
                className={'pl-req' + (i <= k ? ' served' : '')} />
            ))}
          </g>
          <circle cx={C} cy={C} r={Rin - 10} className="pl-hub" />
          <circle cx={C} cy={C} r={rad(pos)} className="pl-head-ring" />
          <line x1="228" y1="228" x2={tip[0]} y2={tip[1]} className="pl-arm" />
          <circle cx="228" cy="228" r="7" className="pl-pivot" />
          <circle cx={tip[0]} cy={tip[1]} r="5" className={'pl-tip' + (nextKind === 'jump' ? ' jmp' : '')} />
        </svg>
        <div className="dstats">
          <div><small>Head position</small><b>{Math.round(pos)}</b></div>
          <div><small>Head movement so far</small><b>{Math.round(moved)} <em>/ {total}</em></b></div>
          <div><small>Requests served</small><b>{served} <em>/ {geo.reqTotal}</em></b></div>
          <div className="wide"><small>Now</small>
            <span>{finished ? '✔ All requests served'
              : nextKind === 'jump' ? `↷ Return jump to ${path[k + 1].pos}${countJump ? '' : ' (not counted)'}`
              : nextKind === 'edge' ? `→ Sweeping to disk end (${path[k + 1].pos})`
              : `→ Seeking to ${path[k + 1].pos} (distance ${Math.abs(path[k + 1].pos - path[k].pos)})`}</span>
          </div>
          <div className="wide"><div className="pbar"><i style={{ width: `${(s / geo.end) * 100}%` }} /></div></div>
        </div>
      </div>

      <div className="dctl">
        <button onClick={() => { setPlay(false); setTo(0); }} title="Restart">⏮</button>
        <button onClick={stepBack} title="Previous stop">⏪</button>
        <button className="pp" onClick={togglePlay}>{play ? '⏸ Pause' : finished ? '↻ Replay' : '▶ Play'}</button>
        <button onClick={stepFwd} title="Next stop">⏩</button>
        <select className="in" value={speed} onChange={(e) => setSpeed(Number(e.target.value))}>
          {[0.25, 0.5, 1, 2, 4].map((v) => <option key={v} value={v}>{v}× speed</option>)}
        </select>
        <input type="range" className="scrub" min="0" max={geo.end} step={geo.end / 400} value={s}
          onChange={(e) => { setPlay(false); setTo(Number(e.target.value)); }} />
      </div>

      <div className="gl">Head movement over time (total = {total} cylinders)</div>
      <div className="scrollx">
        <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H}>
          <rect x={Lm} y={trackY - 5} width={W - Lm - Rm} height="10" rx="5" className="dtrack" />
          {ticks.map((t) => (
            <g key={t}>
              <line x1={x(t)} x2={x(t)} y1={trackY + 8} y2={H - 10} className="dgrid" />
              <text x={x(t)} y={trackY + 24} textAnchor="middle" className="dtick">{t}</text>
            </g>
          ))}
          {path.map((p, i) => p.kind === 'req' && (
            <circle key={'r' + i} cx={x(p.pos)} cy={trackY} r="5" className={'dreq' + (i <= k ? ' served' : '')} />
          ))}
          {path.map((p, i) => i > 0 && i <= k && (
            <line key={'s' + i} x1={x(path[i - 1].pos)} y1={ys(i - 1)} x2={x(p.pos)} y2={ys(i)}
              className={'dseg' + (p.kind === 'jump' ? ' jump' : '')} />
          ))}
          {moving && <line x1={x(path[k].pos)} y1={ys(k)} x2={hx} y2={hy} className={'dseg live' + (nextKind === 'jump' ? ' jump' : '')} />}
          {path.map((p, i) => (
            <g key={'p' + i} className={i <= k ? 'dpt on' : 'dpt'}>
              <circle cx={x(p.pos)} cy={ys(i)} r={i <= k ? 4.5 : 2.5} className={'dc ' + p.kind} />
              {i <= k && <text x={x(p.pos) + (x(p.pos) > W - 70 ? -9 : 9)} y={ys(i) + 4} textAnchor={x(p.pos) > W - 70 ? 'end' : 'start'} className="dl">{p.pos}</text>}
            </g>
          ))}
          <line x1={hx} x2={hx} y1={trackY + 8} y2={hy} className="dguide" />
          <polygon points={`${hx - 8},20 ${hx + 8},20 ${hx},37`} className="dhead" />
          <circle cx={hx} cy={hy} r="6" className="dnow" />
        </svg>
      </div>
      <div className="dleg"><i className="start" /> start <i className="req" /> request <i className="edge" /> disk end <i className="jump" /> jump</div>
    </div>
  );
}

function WaitGraph({ g }) {
  const { n, w, cyc, blocked } = g;
  const cx = 150, cy = 130, R = 92, r = 21;
  const pts = Array.from({ length: n }, (_, i) => {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / n;
    return [cx + R * Math.cos(a), cy + R * Math.sin(a)];
  });
  const edge = (i, j) => {
    const [x1, y1] = pts[i], [x2, y2] = pts[j];
    const len = Math.hypot(x2 - x1, y2 - y1), ux = (x2 - x1) / len, uy = (y2 - y1) / len;
    const sx = x1 + ux * r, sy = y1 + uy * r, ex = x2 - ux * (r + 5), ey = y2 - uy * (r + 5);
    return `M${sx} ${sy} Q${(sx + ex) / 2 - uy * 26} ${(sy + ey) / 2 + ux * 26} ${ex} ${ey}`;
  };
  return (
    <div className="wfg">
      <div className="gl">Wait-for graph (red = circular wait)</div>
      <svg viewBox="0 0 300 260" width="300" height="260">
        <defs>
          {[['arw', '#94a3b8'], ['arwr', '#f87171']].map(([id, c]) => (
            <marker key={id} id={id} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
              <path d="M0 0L10 5L0 10z" fill={c} />
            </marker>
          ))}
        </defs>
        {w.map((t, i) => t >= 0 && (
          <path key={i} d={edge(i, t)} className={'wedge' + (cyc.includes(i) ? ' red' : '')}
            markerEnd={`url(#${cyc.includes(i) ? 'arwr' : 'arw'})`} style={{ animationDelay: `${0.2 + i * 0.25}s` }} />
        ))}
        {pts.map(([px, py], i) => (
          <g key={i} className="wnode" style={{ animationDelay: `${i * 0.1}s` }}>
            <circle cx={px} cy={py} r={r} className={cyc.includes(i) ? 'dead' : blocked.includes(i) ? 'blk' : ''} />
            <text x={px} y={py + 4} textAnchor="middle">P{i + 1}</text>
          </g>
        ))}
      </svg>
    </div>
  );
}

function Viz({ v }) {
  return (
    <div className="viz">
      <div className="vt">📊 Simulation</div>
      {v.gantt && (
        <div className="gantt">
          <div className="gl">Gantt Chart</div>
          <div className="gin">
          <div className="bars">
            {v.gantt.map((s, i) => (
              <div key={i} className={'bar ' + colorOf(s.id)} style={{ flex: s.end - s.start, animationDelay: `${i * 0.28}s` }}>{s.id}</div>
            ))}
          </div>
          <div className="ticks">
            {v.gantt.map((s, i) => (
              <div key={i} style={{ flex: s.end - s.start }}>
                <span>{s.start}</span>
                {i === v.gantt.length - 1 && <span className="end">{s.end}</span>}
              </div>
            ))}
          </div>
          </div>
        </div>
      )}
      {v.table && (
        <table className="tbl">
          <thead><tr>{v.table.head.map((h) => <th key={h}>{h}</th>)}</tr></thead>
          <tbody>
            {v.table.rows.map((r, i) => (
              <tr key={i} style={{ animationDelay: `${i * 0.1}s` }}>{r.map((c, j) => <td key={j}>{c}</td>)}</tr>
            ))}
          </tbody>
        </table>
      )}
      {v.frames && (
        <div className="scrollx">
          <table className="ft">
            <tbody>
              <tr><th>Ref</th>{v.frames.steps.map((s, i) => <td key={i} className="rf" style={{ animationDelay: `${i * 0.12}s` }}>{s.pg}</td>)}</tr>
              {Array.from({ length: v.frames.F }, (_, r) => (
                <tr key={r}><th>Frame {r + 1}</th>
                  {v.frames.steps.map((s, i) => (
                    <td key={i} className={'fc' + (s.fault && s.slot === r ? ' new' : '')} style={{ animationDelay: `${i * 0.12}s` }}>{s.frames[r] ?? ''}</td>
                  ))}
                </tr>
              ))}
              <tr><th>Result</th>{v.frames.steps.map((s, i) => <td key={i} className={s.fault ? 'f' : 'h'} style={{ animationDelay: `${i * 0.12}s` }}>{s.fault ? 'Fault' : 'Hit'}</td>)}</tr>
            </tbody>
          </table>
        </div>
      )}
      {v.disk && <DiskAnim d={v.disk} />}
      {v.wfg && <WaitGraph g={v.wfg} />}
      {v.seq && (
        <div className="seq">
          <div className="gl">{v.seq.label}</div>
          <div className="chips">
            {v.seq.items.map((it, i) => (
              <Fragment key={i}>
                <div className={'chip ' + colorOf(it.id)} style={{ animationDelay: `${i * 0.35}s` }}><b>{it.id}</b><small>{it.work}</small></div>
                {i < v.seq.items.length - 1 && <span className="arr" style={{ animationDelay: `${i * 0.35 + 0.2}s` }}>→</span>}
              </Fragment>
            ))}
            {!v.seq.safe && <div className="chip bad" style={{ animationDelay: `${v.seq.items.length * 0.35}s` }}><b>✖</b><small>stuck</small></div>}
          </div>
        </div>
      )}
      {v.bars && (
        <div className="bars2">
          <div className="gl">Total head movement (cylinders) - shorter is better</div>
          {v.bars.rows.map(([name, val], i) => (
            <div className="brow" key={name}>
              <span className="bl">{name}</span>
              <div className="btrack"><div className={'bfill' + (name === v.bars.best ? ' best' : '')}
                style={{ width: `${(val / Math.max(...v.bars.rows.map((r) => r[1]), 1)) * 100}%`, animationDelay: `${i * 0.12}s` }} /></div>
              <span className="bv">{val}</span>
            </div>
          ))}
        </div>
      )}
      {v.mem && (
        <div className="mem">
          {v.mem.map((b, i) => (
            <div className="mrow" key={i}>
              <span className="ml">Block {i + 1} ({b.size}KB)</span>
              <div className="mbar" style={{ width: `${(b.size / Math.max(...v.mem.map((m) => m.size))) * 70}%` }}>
                {b.used.map((u, j) => <div key={j} className={'seg ' + colorOf(u.label)} style={{ width: `${(u.size / b.size) * 100}%`, animationDelay: `${i * 0.15}s` }}>{u.label} · {u.size}</div>)}
                <div className="free" />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}


function InputForm({ prog, raw, setRaw, error, onRun, onClose, onReset }) {
  const set = (k, v) => setRaw((r) => ({ ...r, [k]: v }));
  const setCell = (f, i, key, val) =>
    set(f.key, raw[f.key].map((row, j) => (j === i ? { ...row, [key]: val } : row)));

  return (
    <div className="overlay" onClick={onClose}>
      <div className="formbox" onClick={(e) => e.stopPropagation()}>
        <div className="fhead">
          <div><h3>⚙ {prog.name}</h3><small>{prog.desc} — enter your inputs, then run</small></div>
          <button className="x" onClick={onClose}>✕</button>
        </div>
        <div className="fbody">
          {prog.fields.map((f) => (
            <div className="fld" key={f.key}>
              {f.type === 'number' && (
                <label className="row">
                  <span className="fl">{f.label}{f.hint && <small>{f.hint}</small>}</span>
                  <input type="number" className="in sm" min={f.min} max={f.max} value={raw[f.key]}
                    onChange={(e) => set(f.key, e.target.value)} />
                  <span className="rng">{f.min}–{f.max}</span>
                </label>
              )}
              {f.type === 'select' && (
                <label className="row">
                  <span className="fl">{f.label}</span>
                  <select className="in" value={raw[f.key]} onChange={(e) => set(f.key, e.target.value)}>
                    {f.options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                  </select>
                </label>
              )}
              {f.type === 'text' && (
                <label className="row">
                  <span className="fl">{f.label}{f.hint && <small>{f.hint}</small>}</span>
                  <input className="in" value={raw[f.key]} onChange={(e) => set(f.key, e.target.value)} />
                  {f.rand && <button className="dice" title="Random" onClick={() => set(f.key, f.rand(raw))}>🎲</button>}
                </label>
              )}
              {f.type === 'list' && (
                <div>
                  <div className="fl">{f.label}{f.hint && <small>{f.hint}</small>}</div>
                  <div className="row">
                    <input className="in" value={raw[f.key]} onChange={(e) => set(f.key, e.target.value)} />
                    {f.rand && <button className="dice" title="Random" onClick={() => set(f.key, f.rand())}>🎲</button>}
                  </div>
                </div>
              )}
              {f.type === 'table' && (
                <div>
                  <div className="thead">
                    <b>{f.label}</b>
                    <span className="stepper">
                      <span>{f.countLabel}</span>
                      <button disabled={raw[f.key].length <= f.min} onClick={() => set(f.key, resizeRows(f, raw[f.key], raw[f.key].length - 1))}>−</button>
                      <em>{raw[f.key].length}</em>
                      <button disabled={raw[f.key].length >= f.max} onClick={() => set(f.key, resizeRows(f, raw[f.key], raw[f.key].length + 1))}>+</button>
                      {f.cols.some((c) => c.rand) && <button className="dice" title="Randomize values" onClick={() => set(f.key, randomRows(f, raw[f.key]))}>🎲</button>}
                    </span>
                  </div>
                  <div className="scrollx">
                    <table className="itbl">
                      <thead><tr><th /> {f.cols.map((c) => <th key={c.key}>{c.label}</th>)}</tr></thead>
                      <tbody>
                        {raw[f.key].map((row, i) => (
                          <tr key={i}>
                            <th>{rowLabel(f, i)}</th>
                            {f.cols.map((c) => (
                              <td key={c.key}>
                                <input className="in cell" type={c.type === 'text' ? 'text' : 'number'} min={c.min} max={c.max}
                                  value={row[c.key]} onChange={(e) => setCell(f, i, c.key, e.target.value)} />
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          ))}
          {error && <div className="err">⚠ {error}</div>}
        </div>
        <div className="tfoot">
          <button onClick={onReset}>Reset to default</button>
          <button onClick={onClose}>Cancel</button>
          <button className="go" onClick={onRun}>▶ Run simulation</button>
        </div>
      </div>
    </div>
  );
}

export default function App() {
  const [menu, setMenu] = useState(false);
  const [topic, setTopic] = useState(null);
  const [prog, setProg] = useState(null);
  const [lines, setLines] = useState([]);
  const [viz, setViz] = useState(null);
  const [running, setRunning] = useState(false);
  const [runId, setRunId] = useState(0);
  const [stage, setStage] = useState('input');
  const [raw, setRaw] = useState({});
  const [vals, setVals] = useState(null);
  const [error, setError] = useState('');
  const saved = useRef({});
  const endRef = useRef(null);

  const openProg = (p) => {
    setProg(p); setRaw(saved.current[p.name] ?? initialRaw(p.fields)); setError(''); setStage('input');
  };
  const runProg = () => {
    const r = parseParams(prog.fields, raw);
    const err = !r.ok ? r.error : prog.validate?.(r.value);
    if (err) { setError(err); return; }
    saved.current[prog.name] = raw;
    setError(''); setVals(r.value); setStage('run'); setRunId((n) => n + 1);
  };

  useEffect(() => {
    if (!prog || stage !== 'run') return;
    let r;
    try { r = prog.run(vals); } catch (e) { r = { lines: ['⚠ Error: ' + e.message] }; }
    const all = Array.isArray(r) ? r : r.lines;
    setViz(r.viz || null);
    setLines([]); setRunning(true);
    let i = 0;
    const id = setInterval(() => {
      const line = all[i++];
      setLines((l) => [...l, line]);
      if (i >= all.length) { clearInterval(id); setRunning(false); }
    }, 150);
    return () => clearInterval(id);
  }, [prog, stage, runId]);

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }); }, [lines, running]);
  useEffect(() => {
    const k = (e) => e.key === 'Escape' && (prog ? setProg(null) : setMenu(false));
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [prog]);

  return (
    <div className="desktop">
      <header className="topbar">
        <button className={'brand' + (menu ? ' open' : '')} onClick={() => setMenu(!menu)}>
          <span className="logo">◈</span> NovaOS <span className="caret">▾</span>
        </button>
        <span className="crumb">{topic ? `/ ${topic.name}` : ''}</span>
        <span className="status"><i /> System running</span>
      </header>

      {menu && <div className="scrim" onClick={() => setMenu(false)} />}
      <nav className={'menu' + (menu ? ' show' : '')}>
        {topics.map((t) => (
          <button key={t.id} className={'item' + (topic?.id === t.id ? ' active' : '')}
            onClick={() => { setTopic(t); setMenu(false); }}>
            <span className="ic">{t.icon}</span>
            <span><b>{t.name}</b><small>{t.desc}</small></span>
          </button>
        ))}
      </nav>

      <main className="content">
        {!topic ? (
          <div className="hero">
            <div className="big">◈</div>
            <h1>Welcome to NovaOS</h1>
            <p>Click <b>NovaOS</b> at the top-left to open the OS topics.</p>
          </div>
        ) : (
          <section key={topic.id} className="fade">
            <h2>{topic.icon} {topic.name}</h2>
            <p className="sub">Choose a program to execute</p>
            <div className="grid">
              {topic.programs.map((p, i) => (
                <button key={p.name} className="card" style={{ animationDelay: `${i * 60}ms` }}
                  onClick={() => openProg(p)}>
                  <span className="play">▶</span>
                  <b>{p.name}</b><small>{p.desc}</small>
                </button>
              ))}
            </div>
          </section>
        )}
      </main>

      {prog && stage === 'input' && (
        <InputForm prog={prog} raw={raw} setRaw={setRaw} error={error} onRun={runProg}
          onClose={() => setProg(null)} onReset={() => { setRaw(initialRaw(prog.fields)); setError(''); }} />
      )}

      {prog && stage === 'run' && (
        <div className="overlay" onClick={() => setProg(null)}>
          <div className="term" onClick={(e) => e.stopPropagation()}>
            <div className="tbar">
              <span className="dots"><i onClick={() => setProg(null)} /><i /><i /></span>
              <span>{topic.name} — {prog.name}</span>
              <span className={'badge' + (running ? ' on' : '')}>{running ? 'Running…' : 'Finished'}</span>
            </div>
            <div className="out">
              <div className="cmd">$ ./run "{prog.name}"</div>
              {lines.map((l, i) => <div key={i} className={'ln ' + cls(l)}>{l || '\u00A0'}</div>)}
              {running && <span className="cur" />}
              {!running && viz && <Viz v={viz} />}
              <div ref={endRef} />
            </div>
            <div className="tfoot">
              <button onClick={() => setStage('input')} disabled={running}>✎ Edit inputs</button>
              <button onClick={() => setRunId((n) => n + 1)} disabled={running}>↻ Run again</button>
              <button onClick={() => setProg(null)}>Close</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
