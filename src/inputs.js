/* ---------- Input helpers: defaults, random values, validation ---------- */

export const rnd = (lo, hi, step = 1) =>
  lo + Math.floor(Math.random() * (Math.floor((hi - lo) / step) + 1)) * step;

export const rowLabel = (f, i) => `${f.rowLabel}${(f.start ?? 1) + i}`;

const blankRow = (f, i) =>
  Object.fromEntries(
    f.cols.map((c) => [c.key, c.fill ? String(c.fill(i)) : c.rand ? String(rnd(...c.rand)) : ''])
  );

export const initialRaw = (fields = []) =>
  Object.fromEntries(
    fields.map((f) => [
      f.key,
      f.type === 'table'
        ? f.def.map((r) => Object.fromEntries(f.cols.map((c) => [c.key, String(r[c.key] ?? '')])))
        : f.type === 'list'
        ? f.def.join(', ')
        : String(f.def),
    ])
  );

export const resizeRows = (f, rows, n) => {
  n = Math.max(f.min, Math.min(f.max, n));
  const out = rows.slice(0, n);
  while (out.length < n) out.push(blankRow(f, out.length));
  return out;
};

export const randomRows = (f, rows) => {
  const pools = {};
  f.cols.forEach((c) => {
    if (c.unique && c.rand) {
      const [lo, hi, st = 1] = c.rand;
      const a = [];
      for (let v = lo; v <= hi; v += st) a.push(v);
      a.sort(() => Math.random() - 0.5);
      pools[c.key] = a;
    }
  });
  return rows.map((r) =>
    Object.fromEntries(
      f.cols.map((c) => [
        c.key,
        !c.rand ? r[c.key] : String(c.unique && pools[c.key].length ? pools[c.key].pop() : rnd(...c.rand)),
      ])
    )
  );
};

const fail = (error) => ({ ok: false, error });
const isInt = (n) => Number.isInteger(n);

export function parseParams(fields = [], raw = {}) {
  const value = {};
  for (const f of fields) {
    const r = raw[f.key];

    if (f.type === 'number') {
      const s = String(r ?? '').trim();
      const n = Number(s);
      if (s === '' || !isInt(n) || n < f.min || n > f.max)
        return fail(`${f.label} must be a whole number between ${f.min} and ${f.max}.`);
      value[f.key] = n;
    } else if (f.type === 'select') {
      value[f.key] = r;
    } else if (f.type === 'text') {
      const s = String(r ?? '').trim();
      if (!s) return fail(`${f.label} cannot be empty.`);
      if (f.pattern && !f.pattern.test(s)) return fail(f.error ?? `${f.label} is not valid.`);
      value[f.key] = s;
    } else if (f.type === 'list') {
      const tokens = String(r ?? '').split(/[\s,;]+/).filter(Boolean);
      if (tokens.length < f.minLen || tokens.length > f.maxLen)
        return fail(`${f.label}: enter between ${f.minLen} and ${f.maxLen} values (you entered ${tokens.length}).`);
      const nums = tokens.map(Number);
      if (nums.some((n) => !isInt(n) || n < f.vmin || n > f.vmax))
        return fail(`${f.label}: every value must be a whole number between ${f.vmin} and ${f.vmax}.`);
      value[f.key] = nums;
    } else if (f.type === 'table') {
      const out = [];
      for (let i = 0; i < r.length; i++) {
        const row = {};
        for (const c of f.cols) {
          const s = String(r[i][c.key] ?? '').trim();
          if (c.type === 'text') {
            if (!s) return fail(`${rowLabel(f, i)}: ${c.label} cannot be empty.`);
            row[c.key] = s;
          } else {
            const n = Number(s);
            if (s === '' || !isInt(n) || n < c.min || n > c.max)
              return fail(`${rowLabel(f, i)}: ${c.label} must be a whole number between ${c.min} and ${c.max}.`);
            row[c.key] = n;
          }
        }
        out.push(row);
      }
      value[f.key] = out;
    }
  }
  return { ok: true, value };
}
