// automatisch aus collector/shared.mjs – nicht hier ändern
const HM_LEVS = [5,10,25,50,100];
function levelList(lv, price, side, o = {}) {
  const LG = Math.log(1.0025), up = side === -1, B = new Map();   // feste Preisfächer, damit die Level nicht mit jeder Kursbewegung springen
  for (const [p, usd, s] of lv) { if (s !== side || (up ? p <= price : p >= price) || Math.abs(p / price - 1) > (o.max ?? 0.35)) continue; const b = Math.floor(Math.log(p) / LG), x = B.get(b) || [0, 0]; x[0] += usd; x[1] += usd * p; B.set(b, x); }
  const mx = Math.max(0, ...[...B.values()].map(x => x[0])), u = b => B.get(b)?.[0] || 0, out = [];
  for (const [b, [usd, pv]] of [...B].filter(([b, x]) => x[0] >= mx * (o.min ?? 0.2) && x[0] >= u(b - 1) && x[0] >= u(b + 1)).sort((a, c) => c[1][0] - a[1][0])) {
    const p = pv / usd; if (out.some(q => Math.abs(q.p / p - 1) < (o.sep ?? 0.008))) continue; let lo = b, hi = b; while (b - lo < 4 && u(lo - 1) >= usd * 0.5) lo--; while (hi - b < 4 && u(hi + 1) >= usd * 0.5) hi++;
    const R = v => price >= 1000 ? Math.round(v) : +v.toPrecision(5);
    out.push({ p: R(p), lo: R(Math.exp(lo * LG)), hi: R(Math.exp((hi + 1) * LG)), usd: Math.round(usd), pct: +((p / price - 1) * 100).toFixed(2), rank: out.length + 1 }); if (out.length >= (o.n ?? 24)) break;   /* V30: vorher 8 – dadurch fielen nahe Level heraus, sobald weit entfernte etwas stärker waren */ }
  return out.sort((a, b) => up ? a.p - b.p : b.p - a.p);
}
function hmPick(B, price, levs, since = 0) {
  const S = B?.s?.[since] || B?.s?.[0]; if (!S || !(price > 0)) return { above: [], below: [] }; const E = [];
  HM_LEVS.forEach((l, k) => { if (levs?.length && !levs.includes(l)) return; (S[k] || []).forEach((a, j) => { for (let i = 0; i < a.length; i += 2) E.push([a[i], a[i + 1] * 1e4, j ? 1 : -1]); }); });
  return { above: levelList(E, price, -1), below: levelList(E, price, 1) };
}
function hmAll(B, o, px) {
  o = o || {}; const p0 = B && B.price, p = px > 0 ? px : p0; if (!(p0 > 0)) return { above: [], below: [], mid: null };
  const levs = o.levs && o.levs.length ? o.levs : HM_LEVS, each = o.mode === 'each', P = (each ? levs : [0]).map(l => [l, hmPick(B, p0, l ? [l] : levs, o.since || 0)]);
  const side = up => { const k = up ? 'above' : 'below', out = []; for (const [l, q] of P) { let a = q[k].filter(z => up ? z.p > p : z.p < p).sort((x, y) => y.usd - x.usd); if (each) a = a.slice(0, o.each || 2); a.forEach((z, i) => out.push({ ...z, pct: +((z.p / p - 1) * 100).toFixed(2), top: i === 0, ...(each ? { lev: l } : {}) })); }
    return out.sort((x, y) => up ? x.p - y.p : y.p - x.p).map((z, i) => ({ ...z, nr: i + 1 })); };
  const above = side(true), below = side(false); return { above, below, mid: above.length && below.length ? (v => p >= 1000 ? Math.round(v) : +v.toPrecision(5))((above[0].p + below[0].p) / 2) : null };
}
function lvCutN(a, n) { return a.filter((z, i) => z.lev || i < n || z.top); }
function sigStats(H) { const f = h => h.hit || 0, n = H.length; return { n, tp1: H.filter(h => f(h) >= 1).length, tp2: H.filter(h => f(h) >= 2).length, tp3: H.filter(h => f(h) >= 3).length, sl: H.filter(h => !f(h) && h.end === 'sl').length, neu: H.filter(h => !f(h) && h.end !== 'sl').length, from: n ? H[0].t : null }; }