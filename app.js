/* Impact estimation of strategic investment plan – user interface. Model in model.js, data in data.js, text in i18n.js. */
(function () {
  'use strict';
  const D = window.NRW_DATA, M = window.NRWModel, I18N = window.NRW_I18N;
  const $ = (s, el = document) => el.querySelector(s);
  const clone = o => JSON.parse(JSON.stringify(o));
  const ORG = Object.fromEntries(D.orgs.map(o => [o.id, o]));
  const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const KIND = { gB: 'growth', gN: 'growth', dR: 'growth', dA: 'growth', gL: 'growth', H1: 'effect', H2: 'effect', H3: 'effect' };

  const DEFAULTS = {
    a: 'EOA-NIC', budget: 100, delay: 0, cap: true, view: 'bands', runs: 1000, target: 2100, ty: 2041, seed: 20261208,
    params: clone(D.params), groups: clone(D.defaultGroups), national: clone(D.national),
  };
  let state = clone(DEFAULTS);
  let lang = 'en';

  // ---------- language ----------
  function t(key, vars) {
    let s = I18N[lang][key];
    if (s === undefined || s === null) s = I18N.en[key];
    if (s === undefined) { console.warn('Missing text: ' + key); return key; }
    if (vars && typeof s === 'string') s = s.replace(/\{(\w+)\}/g, (m, k) => (vars[k] !== undefined ? vars[k] : m));
    return s;
  }
  const orgName = id => (lang === 'el' && I18N.el.orgNames[id]) || ORG[id].name;
  const codeName = c => (lang === 'el' && I18N.el.codeNames[c]) || D.codeNames[c];
  function pickInitialLang() {
    const q = new URLSearchParams(location.hash.slice(1));
    if (I18N[q.get('lang')]) return q.get('lang');
    try { const s = localStorage.getItem('nrw-lang'); if (I18N[s]) return s; } catch (e) { /* storage unavailable */ }
    return (navigator.language || '').toLowerCase().startsWith('el') ? 'el' : 'en';
  }
  function applyStaticText() {
    document.documentElement.lang = lang;
    document.title = t('title');
    $('meta[name="description"]').setAttribute('content', t('desc'));
    document.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = t(el.dataset.i18n); });
    document.querySelectorAll('[data-i18n-aria]').forEach(el => { el.setAttribute('aria-label', t(el.dataset.i18nAria)); });
    document.querySelectorAll('.lang button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.lang === lang)));
    $('#allHead').innerHTML = t('th').map((h, i) => `<th scope="col"${i ? ' class="n"' : ''}>${h}</th>`).join('');
    $('#methodText').innerHTML = t('method').map(p => `<p>${p}</p>`).join('');
    $('#runs').querySelectorAll('option').forEach(o => { o.textContent = fmtInt(+o.value); });
  }

  // ---------- URL state ----------
  function toHash() {
    const p = Object.entries(state.params).map(([k, v]) => `${k}:${v.map(x => +(x * 100).toFixed(4)).join(',')}`).join(';');
    const g = D.codes.map(c => `${c}:${state.groups[c] || 0}`).join(',');
    const n = [1, 2, 3].map(i => `${state.national[i].capex}:${state.national[i].units}`).join(',');
    const q = new URLSearchParams({ lang, a: state.a, bud: state.budget, del: state.delay, cap: state.cap ? 1 : 0, view: state.view,
      runs: state.runs, tkm: state.target, ty: state.ty, seed: state.seed, p, g, n });
    return '#' + q.toString();
  }
  function fromHash() {
    if (!location.hash || location.hash.length < 3) return;
    try {
      const q = new URLSearchParams(location.hash.slice(1));
      const s = clone(DEFAULTS);
      if (ORG[q.get('a')]) s.a = q.get('a');
      const num = (k, d, lo, hi) => { const v = Number(q.get(k)); return q.has(k) && isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d; };
      s.budget = num('bud', s.budget, 25, 150); s.delay = num('del', s.delay, 0, 6); s.cap = q.get('cap') !== '0';
      s.view = q.get('view') === 'ml' ? 'ml' : 'bands'; s.runs = [250, 500, 1000, 2000, 5000].includes(+q.get('runs')) ? +q.get('runs') : s.runs;
      s.target = num('tkm', s.target, 0, 50000); s.ty = D.years.includes(+q.get('ty')) ? +q.get('ty') : s.ty; s.seed = num('seed', s.seed, 1, 4294967295);
      (q.get('p') || '').split(';').forEach(item => {
        const [k, v] = item.split(':'); if (!s.params[k] || !v) return;
        const arr = v.split(',').map(Number); if (arr.length === 3 && arr.every(isFinite)) s.params[k] = arr.map(x => x / 100);
      });
      (q.get('g') || '').split(',').forEach(item => { const [c, v] = item.split(':'); if (D.codes.includes(c)) { if (+v) s.groups[c] = +v; else delete s.groups[c]; } });
      (q.get('n') || '').split(',').forEach((item, i) => { const [c, u] = item.split(':').map(Number); if (isFinite(c) && isFinite(u) && c > 0 && u > 0) s.national[i + 1] = { capex: c, units: u }; });
      state = s;
    } catch (e) { /* keep defaults */ }
  }

  // ---------- formatting (follows the selected language) ----------
  const nf = (d) => new Intl.NumberFormat(t('locale'), { minimumFractionDigits: d, maximumFractionDigits: d });
  const fmtNum = (x, d) => nf(d).format(x);
  const fmtPct = (x, d = 1) => fmtNum(x * 100, d) + '%';
  const fmtInt = x => fmtNum(Math.round(x), 0);
  const fmtM = (x, d = 2) => fmtNum(x / 1e6, d);
  const fmtEur = x => x >= 1e6 ? t('eurM', { v: fmtNum(x / 1e6, 1) }) : t('eurK', { v: fmtInt(x / 1e3) });
  const fmtRatio = x => fmtNum(x, 2) + '×';
  const css = v => getComputedStyle(document.documentElement).getPropertyValue(v).trim();

  // ---------- controls ----------
  function buildControls() {
    $('#orgA').innerHTML = D.orgs.map(o => `<option value="${o.id}">${orgName(o.id)}</option>`).join('');
    $('#tyear').innerHTML = D.years.filter(y => y >= 2028).map(y => `<option value="${y}">${y}</option>`).join('');
    const triRow = k => {
      const step = KIND[k] === 'growth' ? 0.05 : 1, label = t('pmeta')[k];
      return `<div class="tri" data-k="${k}"><span>${label}</span>` +
        [0, 1, 2].map(i => `<input type="number" step="${step}" min="0" max="${KIND[k] === 'growth' ? 20 : 95}" data-i="${i}" aria-label="${t('triAria', { label, which: t('which')[i] })}">`).join('') +
        `<span class="tri-msg">${t('triMsg')}</span></div>`;
    };
    $('#triGrowth').innerHTML = ['gB', 'gN', 'dR', 'dA', 'gL'].map(triRow).join('');
    $('#triEffect').innerHTML = ['H1', 'H2', 'H3'].map(triRow).join('');
    const G = t('groups');
    $('#groups').innerHTML = D.codes.map(c => `<div class="grp"><b>${c}</b><label for="grp_${c}">${codeName(c)}</label>
      <select id="grp_${c}" data-code="${c}">${['', '1', '2', '3'].map(v => `<option value="${v}">${G[v]}</option>`).join('')}</select></div>`).join('');
    const N = t('nat');
    $('#national').innerHTML = [1, 2, 3].map(g => `
      <div class="nat"><label for="natc_${g}">${t('natCapex', { x: N[g][0] })}</label><input type="number" id="natc_${g}" data-g="${g}" data-f="capex" min="1" step="1000"></div>
      <div class="nat"><label for="natu_${g}">${t('natUnits', { x: N[g][0], u: N[g][1] })}</label><input type="number" id="natu_${g}" data-g="${g}" data-f="units" min="1" step="1"></div>`).join('');
  }

  function syncControls() {
    $('#orgA').value = state.a;
    $('#budget').value = state.budget; $('#delay').value = state.delay; $('#cap').checked = state.cap;
    $('#view').value = state.view; $('#runs').value = String(state.runs); $('#target').value = state.target; $('#tyear').value = String(state.ty);
    document.querySelectorAll('.tri').forEach(row => {
      const k = row.dataset.k;
      row.querySelectorAll('input').forEach(inp => { inp.value = +(state.params[k][+inp.dataset.i] * 100).toFixed(3); });
      row.classList.remove('bad');
    });
    D.codes.forEach(c => { $('#grp_' + c).value = state.groups[c] ? String(state.groups[c]) : ''; });
    [1, 2, 3].forEach(g => { $('#natc_' + g).value = state.national[g].capex; $('#natu_' + g).value = state.national[g].units; });
    updateOutputs();
  }
  function updateOutputs() {
    $('#budgetOut').textContent = fmtInt(state.budget) + '%';
    $('#delayOut').textContent = state.delay === 0 ? t('delayNone') : state.delay === 1 ? t('delayOne') : t('delayMany', { n: state.delay });
    $('#seedNote').textContent = t('seedNote', { runs: fmtInt(state.runs), seed: state.seed });
    $('#allTitle').textContent = t('allTitle', { ty: state.ty });
  }

  function readTri() {
    let ok = true;
    document.querySelectorAll('.tri').forEach(row => {
      const k = row.dataset.k;
      const v = [...row.querySelectorAll('input')].map(i => Number(i.value) / 100);
      const lim = KIND[k] === 'growth' ? 0.2 : 0.95;
      const good = v.every(x => isFinite(x) && x >= 0 && x <= lim) && v[0] <= v[1] && v[1] <= v[2];
      row.classList.toggle('bad', !good);
      if (good) state.params[k] = v; else ok = false;
    });
    return ok;
  }

  function setLang(l) {
    if (!I18N[l] || l === lang) return;
    lang = l;
    try { localStorage.setItem('nrw-lang', l); } catch (e) { /* storage unavailable */ }
    applyStaticText(); buildControls(); syncControls(); recompute();
  }

  function wireControls() {
    const form = $('#controls');
    $('#orgA').addEventListener('change', e => { state.a = e.target.value; schedule(); });
    document.querySelectorAll('.lang button').forEach(b => b.addEventListener('click', () => setLang(b.dataset.lang)));
    form.addEventListener('input', e => {
      const el = e.target;
      if (el.id === 'budget') state.budget = +el.value;
      else if (el.id === 'delay') state.delay = +el.value;
      else if (el.id === 'target') { const v = Number(el.value); if (isFinite(v) && v >= 0 && v <= 50000) state.target = v; }
      else if (el.closest('.tri')) { if (!readTri()) { setStatus(t('fixRanges')); return; } }
      else if (el.dataset.f) { const v = Number(el.value); if (isFinite(v) && v > 0) state.national[el.dataset.g][el.dataset.f] = v; }
      updateOutputs(); schedule();
    });
    form.addEventListener('change', e => {
      const el = e.target;
      if (el.id === 'cap') state.cap = el.checked;
      else if (el.id === 'view') state.view = el.value;
      else if (el.id === 'runs') state.runs = +el.value;
      else if (el.id === 'tyear') state.ty = +el.value;
      else if (el.dataset.code) { if (el.value) state.groups[el.dataset.code] = +el.value; else delete state.groups[el.dataset.code]; }
      else return;
      updateOutputs(); schedule();
    });
    $('#resample').addEventListener('click', () => { state.seed = (state.seed * 1103515245 + 12345) % 4294967295 || 1; updateOutputs(); schedule(); });
    $('#reset').addEventListener('click', () => { const a = state.a; state = clone(DEFAULTS); state.a = a; syncControls(); schedule(); setStatus(t('defaults')); });
    $('#share').addEventListener('click', async () => {
      history.replaceState(null, '', toHash());
      try { await navigator.clipboard.writeText(location.href); setStatus(t('copied')); }
      catch (e) { setStatus(t('copyBar')); }
    });
    $('#csv').addEventListener('click', downloadCsv);
    const toggle = $('#railToggle'), rail = $('#rail');
    toggle.addEventListener('click', () => { const open = !rail.classList.contains('open'); rail.classList.toggle('open', open); toggle.setAttribute('aria-expanded', String(open)); });
    const close = () => { if (rail.classList.contains('open')) { rail.classList.remove('open'); toggle.setAttribute('aria-expanded', 'false'); toggle.focus(); } };
    $('#main').addEventListener('click', close);
    $('#railClose').addEventListener('click', close);
    document.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
  }

  let statusTimer = null;
  function setStatus(msg) { $('#status').textContent = msg; clearTimeout(statusTimer); statusTimer = setTimeout(() => { $('#status').textContent = ''; }, 5000); }

  // ---------- computation ----------
  let draws = null, drawsKey = '', results = {}, timer = null;
  function getDraws() {
    const key = JSON.stringify([state.params, state.runs, state.seed]);
    if (key !== drawsKey) { draws = M.makeDraws(state.params, state.runs, state.seed); drawsKey = key; }
    return draws;
  }
  function settings() { return { params: state.params, groups: state.groups, national: state.national, budget: state.budget / 100, delay: state.delay, cap: state.cap }; }
  function schedule() { clearTimeout(timer); timer = setTimeout(recompute, 120); }

  function recompute() {
    const dr = getDraws(), st = settings(), ti = D.years.indexOf(state.ty), R = state.runs;
    results = {};
    for (const org of D.orgs) {
      const sim = M.simulate(org, st, D, dr);
      const sum = org.id === state.a ? M.summarize(sim) : summarizeAt(sim, ['PCT0', 'PCT', 'KM0', 'KM', 'NRW0', 'NRW'], ti);
      const save = new Float64Array(R);
      for (let r = 1; r <= R; r++) save[r - 1] = sim.out.NRW0[r * sim.Y + ti] - sim.out.NRW[r * sim.Y + ti];
      save.sort();
      results[org.id] = { sum, pf: sim.pf, save: { ml: sim.out.NRW0[ti] - sim.out.NRW[ti], p50: M.percentileSorted(save, 0.5) } };
    }
    renderSection($('#secA'), state.a);
    renderTable();
    history.replaceState(null, '', toHash());
  }

  // Percentiles at one year only (for the summary table).
  function summarizeAt(sim, metrics, ti) {
    const { out, R, Y } = sim, res = {}, col = new Float64Array(R - 1);
    metrics.forEach(m => {
      for (let r = 1; r < R; r++) col[r - 1] = out[m][r * Y + ti];
      col.sort();
      const mk = v => { const a = new Float64Array(Y); a[ti] = v; return a; };
      res[m] = { p10: mk(M.percentileSorted(col, 0.1)), p50: mk(M.percentileSorted(col, 0.5)), p90: mk(M.percentileSorted(col, 0.9)), ml: mk(out[m][ti]) };
    });
    return res;
  }

  // ---------- rendering ----------
  const CHARTS = [
    { key: 'KM', m0: 'KM0', m1: 'KM', title: 'chKm', unit: 'chUnitKm', k: 1, d: 0, target: true },
    { key: 'PCT', m0: 'PCT0', m1: 'PCT', title: 'chPct', unit: null, k: 100, d: 1 },
    { key: 'NRW', m0: 'NRW0', m1: 'NRW', title: 'chNrw', unit: 'chUnitMcm', k: 1e-6, d: 2 },
    { key: 'SIV', m0: 'SIV0', m1: 'SIV', title: 'chSiv', unit: 'chUnitMcm', k: 1e-6, d: 1 },
  ];
  const chartFmt = c => v => (c.key === 'PCT' ? fmtNum(v, 1) + '%' : fmtNum(v, c.d));
  let charts = {};
  function destroyCharts() { Object.values(charts).forEach(c => c.destroy()); charts = {}; }

  const minLcd2024 = Math.min(...D.orgs.map(o => o.realLosses * 1000 / 365 / o.connections));
  function planYears(org) {
    let first = null, last = null;
    D.planYears.forEach((y, i) => { const s = Object.values(org.spend).reduce((a, arr) => a + arr[i], 0); if (s > 0) { if (first === null) first = y; last = y; } });
    return first === null ? '' : `${first + state.delay}–${last + state.delay}`;
  }
  const planTotal = org => Object.values(org.spend).reduce((a, arr) => a + arr.reduce((x, y) => x + y, 0), 0);

  function renderSection(sec, id) {
    const org = ORG[id], r = results[id], s = r.sum, ti = D.years.indexOf(state.ty), ml = state.view === 'ml';
    const val = m => (ml ? s[m].ml[ti] : s[m].p50[ti]);
    const pct24 = org.nrw / org.siv, km24 = org.nrw / org.mainsKm, kmP = val('KM'), kmB = val('KM0');
    const kmNum = (v, cls) => `<span class="num${cls}">${fmtInt(v)}<span class="u"> ${t('uKm')}</span></span>`;
    const pctPar = v => `<span class="km">(${v})</span>`;
    const chg = kmP / km24 - 1, vKey = chg < -0.01 ? 'verdictDown' : chg > 0.01 ? 'verdictUp' : 'verdictFlat';
    const rng = ml ? '' : t('likelyRange', { lo: fmtNum(s.PCT.p10[ti] * 100, 1), hi: fmtPct(s.PCT.p90[ti]), klo: fmtInt(s.KM.p10[ti]), khi: fmtInt(s.KM.p90[ti]) });
    const tgtTxt = fmtInt(state.target);
    const vsT = kmP <= state.target ? t('below', { t: tgtTxt }) : t('above', { t: tgtTxt });
    const ratioTxt = g => (r.pf.total[g] > 0 ? fmtRatio(r.pf.ratio[g]) : t('none'));
    const lcd = ml ? s.LCD.ml[ti] : s.LCD.p50[ti], lcd0 = ml ? s.LCD0.ml[ti] : s.LCD0.p50[ti];
    const plan = t('planInfo', { n: org.interventions, eur: fmtEur(planTotal(org) * state.budget / 100),
      sched: state.budget === 100 ? t('scheduled') : t('delivered'), years: planYears(org) });
    const spend = t('spendPer', { r1: ratioTxt(1), r2: ratioTxt(2), r3: ratioTxt(3) });
    const unitOf = c => (c.unit ? t(c.unit) : '%');
    sec.innerHTML = `
      <h2>${orgName(id)}</h2>
      <p class="verdict">${t(vKey, { a: kmNum(km24, ' bau'), b: kmNum(kmP, ''), c: kmNum(kmB, ' bau'),
        pa: pctPar(t('pctOfSiv', { v: fmtPct(pct24) })), pb: pctPar(fmtPct(val('PCT'))), pc: pctPar(fmtPct(val('PCT0'))), ty: state.ty })}</p>
      <p class="facts">${rng}${vsT} ${plan} ${spend}</p>
      <dl class="stats" aria-label="${t('statsAria', { what: ml ? t('mostLikely') : t('medians'), ty: state.ty })}">
        <div><dt>${t('statKm', { ty: state.ty })}</dt><dd>${fmtInt(kmP)} ${t('uKm')} <span class="pp">(${t('pctOfSiv', { v: fmtPct(val('PCT')) })})</span><small>${t('without', { v: `${fmtInt(kmB)} (${fmtPct(val('PCT0'))})` })}</small></dd></div>
        <div><dt>${t('statSiv', { ty: state.ty })}</dt><dd>${fmtM(val('SIV'), 1)} ${t('uMcm')}<small>${t('without', { v: fmtM(val('SIV0'), 1) })}</small></dd></div>
        <div><dt>${t('statNrw', { ty: state.ty })}</dt><dd>${fmtM(val('NRW'))} ${t('uMcm')}<small>${t('without', { v: fmtM(val('NRW0')) })}</small></dd></div>
        <div><dt>${t('statLcd', { ty: state.ty })}</dt><dd>${fmtInt(lcd)} ${t('uLday')}<small>${lcd < minLcd2024 ? t('belowLowest', { v: fmtInt(minLcd2024) }) : t('without', { v: fmtInt(lcd0) })}</small></dd></div>
      </dl>
      <div class="charts">${CHARTS.map(c => `<figure class="chart"><figcaption>${t(c.title)} <span>(${unitOf(c)})</span></figcaption><div class="canvas-box"><canvas id="c${c.key}" role="img" aria-label="${t('chartAria', { title: t(c.title), org: orgName(id), y0: D.years[0], y1: D.years[D.years.length - 1] })}"></canvas></div></figure>`).join('')}</div>`;
    destroyCharts();
    CHARTS.forEach(c => { charts[c.key] = makeChart($(`#c${c.key}`), c, s); });
  }

  const targetYearLine = {
    id: 'targetYearLine',
    afterDatasetsDraw(chart) {
      const i = D.years.indexOf(state.ty); if (i < 0) return;
      const px = chart.scales.x.getPixelForValue(i), { top, bottom } = chart.chartArea, ctx = chart.ctx;
      ctx.save(); ctx.strokeStyle = css('--line'); ctx.setLineDash([2, 3]); ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(px, top); ctx.lineTo(px, bottom); ctx.stroke(); ctx.restore();
    },
  };

  function makeChart(canvas, c, s) {
    const ml = state.view === 'ml', sc = a => Array.from(a, v => v * c.k), f = chartFmt(c);
    const bau = css('--bau'), plan = css('--plan'), ink2 = css('--ink-2'), grid = css('--grid');
    const line0 = sc(ml ? s[c.m0].ml : s[c.m0].p50), line1 = sc(ml ? s[c.m1].ml : s[c.m1].p50);
    const band = { bau: [sc(s[c.m0].p10), sc(s[c.m0].p90)], plan: [sc(s[c.m1].p10), sc(s[c.m1].p90)] };
    const kmPct = c.key === 'KM' || c.key === 'PCT';
    const kmLines = (lab, mk, mp, i) => {
      const K = s[mk], P = s[mp], p1 = v => fmtNum(v * 100, 1);
      if (ml) return [` ${lab}: ${fmtInt(K.ml[i])} ${t('uKm')}`, `   (${t('pctSiv', { v: p1(P.ml[i]) })})`];
      return [` ${lab}: ${fmtInt(K.p50[i])} ${t('uKm')}  (${fmtInt(K.p10[i])}–${fmtInt(K.p90[i])})`,
              `   (${t('pctSiv', { v: p1(P.p50[i]) })}, ${p1(P.p10[i])}–${p1(P.p90[i])}%)`];
    };
    const ds = [
      { label: '_bauHi', data: ml ? [] : band.bau[1], borderWidth: 0, pointRadius: 0, fill: false },
      { label: t('bauRange'), data: ml ? [] : band.bau[0], borderWidth: 0, pointRadius: 0, fill: '-1', backgroundColor: css('--bau-band'), pointStyle: 'rect' },
      { label: '_planHi', data: ml ? [] : band.plan[1], borderWidth: 0, pointRadius: 0, fill: false },
      { label: t('planRange'), data: ml ? [] : band.plan[0], borderWidth: 0, pointRadius: 0, fill: '-1', backgroundColor: css('--plan-band'), pointStyle: 'rect' },
      { label: ml ? t('bauMl') : t('bauMed'), data: line0, borderColor: bau, borderDash: [6, 4], borderWidth: 2, pointRadius: 0, fill: false, pointStyle: 'line' },
      { label: ml ? t('planMl') : t('planMed'), data: line1, borderColor: plan, borderWidth: 2.5, pointRadius: 0, pointHoverRadius: 4, fill: false, pointStyle: 'line' },
    ];
    if (c.target) ds.push({ label: t('targetLine', { t: fmtInt(state.target) }), data: D.years.map(() => state.target), borderColor: css('--target'), borderDash: [3, 3], borderWidth: 1.2, pointRadius: 0, fill: false, pointStyle: 'line' });
    return new Chart(canvas, {
      type: 'line',
      data: { labels: D.years, datasets: ds },
      plugins: [targetYearLine],
      options: {
        responsive: true, maintainAspectRatio: false, animation: REDUCED ? false : { duration: 250 }, locale: t('locale'),
        interaction: { mode: 'index', intersect: false },
        scales: {
          x: { grid: { display: false }, ticks: { color: ink2, maxTicksLimit: 10, maxRotation: 0 }, border: { color: css('--line') } },
          y: { beginAtZero: true, grid: { color: grid }, border: { display: false },
               ticks: { color: ink2, callback: v => (c.key === 'PCT' ? fmtNum(v, 0) + '%' : (c.key === 'KM' ? fmtInt(v) : fmtNum(v, Number.isInteger(v) ? 0 : 1))) } },
        },
        plugins: {
          legend: { position: 'bottom', labels: { color: ink2, boxWidth: 18, boxHeight: 8, usePointStyle: true, pointStyleWidth: 22,
            filter: item => item.datasetIndex !== 0 && item.datasetIndex !== 2 && !(ml && (item.datasetIndex === 1 || item.datasetIndex === 3)) } },
          tooltip: {
            filter: item => item.datasetIndex >= 4,
            callbacks: {
              title: items => String(items[0].label),
              label: item => {
                const i = item.dataIndex, v = item.parsed.y;
                if (kmPct && item.datasetIndex === 4) return kmLines(t('ttBau'), 'KM0', 'PCT0', i);
                if (kmPct && item.datasetIndex === 5) return kmLines(t('ttPlan'), 'KM', 'PCT', i);
                if (item.datasetIndex === 4) return ml ? ` ${t('ttBau')}: ${f(v)}` : ` ${t('ttBau')}: ${f(v)}  (${f(band.bau[0][i])}–${f(band.bau[1][i])})`;
                if (item.datasetIndex === 5) return ml ? ` ${t('ttPlan')}: ${f(v)}` : ` ${t('ttPlan')}: ${f(v)}  (${f(band.plan[0][i])}–${f(band.plan[1][i])})`;
                return ` ${item.dataset.label}`;
              },
            },
          },
        },
      },
    });
  }

  function renderTable() {
    const ti = D.years.indexOf(state.ty), ml = state.view === 'ml', tgt = state.target;
    const body = D.orgs.map(o => {
      const s = results[o.id].sum, sv = results[o.id].save;
      const g = m => (ml ? s[m].ml[ti] : s[m].p50[ti]);
      const saved = ml ? sv.ml : sv.p50, budget = planTotal(o) * state.budget / 100;
      const cell = (km, pct, cls = '') => `<span class="v ${cls}">${km}</span><span class="k">(${t('pctOfSiv', { v: pct })})</span>`;
      const range = ml ? '–' : cell(`${fmtInt(s.KM.p10[ti])}–${fmtInt(s.KM.p90[ti])}`, `${fmtNum(s.PCT.p10[ti] * 100, 1)}–${fmtPct(s.PCT.p90[ti])}`);
      return `<tr data-id="${o.id}" class="${o.id === state.a ? 'sel' : ''}" tabindex="0">
        <td>${orgName(o.id)}</td>
        <td class="n">${cell(fmtInt(o.nrw / o.mainsKm), fmtPct(o.nrw / o.siv))}</td>
        <td class="n">${cell(fmtInt(g('KM0')), fmtPct(g('PCT0')))}</td>
        <td class="n">${cell(fmtInt(g('KM')), fmtPct(g('PCT')), g('KM') <= tgt ? 'below' : '')}</td>
        <td class="n">${range}</td>
        <td class="n">${fmtM(saved)}</td><td class="n">${fmtEur(budget)}</td>
        <td class="n">${saved > 0 ? t('eur', { v: fmtNum(budget / saved, 1) }) : '–'}</td></tr>`;
    }).join('');
    const tb = $('#allTable tbody'); tb.innerHTML = body;
    tb.querySelectorAll('tr').forEach(tr => {
      const pick = () => { state.a = tr.dataset.id; $('#orgA').value = state.a; schedule(); window.scrollTo({ top: 0, behavior: REDUCED ? 'auto' : 'smooth' }); };
      tr.addEventListener('click', pick);
      tr.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); } });
    });
  }

  function downloadCsv() {
    const id = state.a, s = results[id].sum, names = t('csvMetrics'), stats = t('csvStats');
    const q = x => `"${String(x).replace(/"/g, '""')}"`;
    const lines = [`# ${t('csvExport')},${new Date().toISOString().slice(0, 10)}`,
      `# ${t('csvSettings', { b: state.budget, d: state.delay, c: state.cap ? t('on') : t('off'), r: state.runs, s: state.seed })}`,
      [...t('csvHead'), ...D.years].join(',')];
    ['KM0', 'KM', 'PCT0', 'PCT', 'SIV0', 'SIV', 'NRW0', 'NRW', 'LCD0', 'LCD'].forEach(m => ['ml', 'p10', 'p50', 'p90'].forEach(k => {
      lines.push([q(orgName(id)), q(names[m]), q(stats[k]), ...Array.from(s[m][k], v => +v.toPrecision(8))].join(','));
    }));
    const blob = new Blob(['﻿' + lines.join('\n')], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = t('csvFile');
    document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
    setStatus(t('downloaded'));
  }

  // ---------- start ----------
  lang = pickInitialLang();
  fromHash();
  applyStaticText();
  buildControls();
  syncControls();
  wireControls();
  recompute();
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', recompute);
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
  }
})();
