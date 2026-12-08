/* Impact estimation of strategic investment plan – simple intensity-scaled model with Monte Carlo bands.
 * Pure functions; used by app.js in the browser and by tests in Node. */
(function (root) {
  'use strict';

  const PKEYS = ['gB', 'gN', 'dR', 'dA', 'gL', 'H1', 'H2', 'H3'];
  const METRICS = ['SIV0', 'SIV', 'NRW0', 'NRW', 'PCT0', 'PCT', 'KM0', 'KM', 'LCD0', 'LCD'];

  // Small seeded PRNG so every run is reproducible for a given seed.
  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Inverse CDF of the triangular distribution (min a, mode m, max b).
  function triInv(u, a, m, b) {
    if (b === a) return a;
    const fc = (m - a) / (b - a);
    return u < fc ? a + Math.sqrt(u * (b - a) * (m - a)) : b - Math.sqrt((1 - u) * (b - a) * (b - m));
  }

  function makeDraws(params, runs, seed) {
    const rnd = mulberry32(seed);
    const out = {};
    PKEYS.forEach(k => { out[k] = new Float64Array(runs); });
    for (let r = 0; r < runs; r++) {
      for (const k of PKEYS) {
        const [a, m, b] = params[k];
        out[k][r] = triInv(rnd(), a, m, b);
      }
    }
    return out;
  }

  // Plan spend by effect group, plan scale versus the national plan, and delivered share by year.
  function planFactors(org, st, D) {
    const years = D.years, py = D.planYears;
    const units = { 1: org.meters, 2: org.mainsKm, 3: org.mainsKm };
    const res = { ratio: {}, f: {}, total: {}, annual: {}, natIntensity: {}, intensity: {} };
    for (const g of [1, 2, 3]) {
      const ann = new Float64Array(py.length);
      for (const code of Object.keys(org.spend)) {
        if (Number(st.groups[code]) === g) org.spend[code].forEach((v, i) => { ann[i] += v; });
      }
      let tot = 0; ann.forEach(v => { tot += v; });
      const natI = st.national[g].units > 0 ? st.national[g].capex / st.national[g].units : 0;
      const I = units[g] > 0 ? (tot * st.budget) / units[g] : 0;
      res.total[g] = tot; res.annual[g] = ann; res.natIntensity[g] = natI; res.intensity[g] = I;
      res.ratio[g] = natI > 0 ? I / natI : 0;
      const f = new Float64Array(years.length);
      if (tot > 0) {
        years.forEach((y, t) => {
          let c = 0;
          py.forEach((p, i) => { if (p + st.delay <= y) c += ann[i]; });
          f[t] = c / tot;
        });
      }
      res.f[g] = f;
    }
    return res;
  }

  // Reduction applied by group g for a run with reduction H (at national intensity).
  function effect(g, H, pf, st) {
    const ratio = pf.ratio[g];
    if (st.cap) return H * Math.min(1, ratio);
    return Math.min(H * ratio, st.params['H' + g][2]);   // uncapped: up to the top of the range
  }

  function modes(params) {
    const p = {}; PKEYS.forEach(k => { p[k] = params[k][1]; }); return p;
  }

  // Runs the model for one organisation. Row 0 = most-likely run, rows 1..N = random runs.
  function simulate(org, st, D, draws) {
    const Y = D.years.length, N = draws.gB.length, R = N + 1;
    const pf = planFactors(org, st, D);
    const out = {}; METRICS.forEach(m => { out[m] = new Float64Array(R * Y); });
    const B0 = org.billed, RL0 = org.realLosses, AL0 = org.apparentLosses, L0 = org.mainsKm, N0 = org.connections;
    const u = org.unbilled / org.billed;
    const ml = modes(st.params);
    const f1 = pf.f[1], f2 = pf.f[2], f3 = pf.f[3];
    for (let r = 0; r < R; r++) {
      const p = r === 0 ? ml : { gB: draws.gB[r - 1], gN: draws.gN[r - 1], dR: draws.dR[r - 1], dA: draws.dA[r - 1], gL: draws.gL[r - 1],
                                 H1: draws.H1[r - 1], H2: draws.H2[r - 1], H3: draws.H3[r - 1] };
      const e1 = effect(1, p.H1, pf, st), e2 = effect(2, p.H2, pf, st), e3 = effect(3, p.H3, pf, st);
      for (let t = 0; t < Y; t++) {
        const k = D.years[t] - D.baseYear, i = r * Y + t;
        const B = B0 * Math.pow(1 + p.gB, k);
        const rl0 = RL0 * Math.pow(1 + p.dR, k), al0 = AL0 * Math.pow(1 + p.dA, k), uac = u * B;
        const n0 = rl0 + al0 + uac;
        const rl = rl0 * (1 - e2 * f2[t]) * (1 - e3 * f3[t]);
        const al = al0 * (1 - e1 * f1[t]);
        const n1 = rl + al + uac;
        const Lm = L0 * Math.pow(1 + p.gL, k), Nc = N0 * Math.pow(1 + p.gN, k);
        out.SIV0[i] = B + n0; out.SIV[i] = B + n1;
        out.NRW0[i] = n0; out.NRW[i] = n1;
        out.PCT0[i] = n0 / (B + n0); out.PCT[i] = n1 / (B + n1);
        out.KM0[i] = n0 / Lm; out.KM[i] = n1 / Lm;
        out.LCD0[i] = Nc > 0 ? rl0 * 1000 / 365 / Nc : 0; out.LCD[i] = Nc > 0 ? rl * 1000 / 365 / Nc : 0;
      }
    }
    return { out, R, Y, pf };
  }

  function percentileSorted(s, p) {
    const n = s.length; if (!n) return NaN;
    const pos = (n - 1) * p, lo = Math.floor(pos), hi = Math.min(lo + 1, n - 1);
    return s[lo] + (s[hi] - s[lo]) * (pos - lo);
  }

  // P10 / P50 / P90 and most-likely value for every metric and year.
  function summarize(sim, metrics) {
    const { out, R, Y } = sim; const res = {};
    (metrics || METRICS).forEach(m => {
      const p10 = new Float64Array(Y), p50 = new Float64Array(Y), p90 = new Float64Array(Y), ml = new Float64Array(Y);
      const col = new Float64Array(R - 1);
      for (let t = 0; t < Y; t++) {
        ml[t] = out[m][t];
        for (let r = 1; r < R; r++) col[r - 1] = out[m][r * Y + t];
        col.sort();
        p10[t] = percentileSorted(col, 0.1); p50[t] = percentileSorted(col, 0.5); p90[t] = percentileSorted(col, 0.9);
      }
      res[m] = { p10, p50, p90, ml };
    });
    return res;
  }

  const api = { PKEYS, METRICS, mulberry32, triInv, makeDraws, planFactors, effect, simulate, summarize, percentileSorted, modes };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.NRWModel = api;
})(typeof window !== 'undefined' ? window : globalThis);
