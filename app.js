/* NRW Explorer – user interface. Model in model.js, data in data.js. */
(function () {
  'use strict';
  const D = window.NRW_DATA, M = window.NRWModel;
  const $ = (s, el = document) => el.querySelector(s);
  const clone = o => JSON.parse(JSON.stringify(o));
  const ORG = Object.fromEntries(D.orgs.map(o => [o.id, o]));
  const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const PMETA = {
    gB: { label: 'Billed consumption growth', kind: 'growth' },
    gN: { label: 'Service connection growth', kind: 'growth' },
    dR: { label: 'Real-loss deterioration', kind: 'growth' },
    dA: { label: 'Apparent-loss deterioration', kind: 'growth' },
    gL: { label: 'Network (mains) growth', kind: 'growth' },
    H1: { label: 'Customer metering – apparent losses', kind: 'effect' },
    H2: { label: 'Active leakage control – real losses', kind: 'effect' },
    H3: { label: 'Pipe replacement – real losses', kind: 'effect' },
  };
  const GROUP_LABELS = { '': 'No direct effect', '1': 'Apparent losses (metering)', '2': 'Real losses (active control)', '3': 'Real losses (pipe replacement)' };
  const NAT_LABELS = { 1: ['Metering', 'customer meters'], 2: ['Active leakage control', 'km of mains'], 3: ['Pipe replacement', 'km of mains'] };

  const DEFAULTS = {
    a: 'EOA-NIC', b: 'EOA-LIM', budget: 100, delay: 0, cap: true, view: 'bands', runs: 1000, target: 15, ty: 2041, seed: 20261208,
    params: clone(D.params), groups: clone(D.defaultGroups), national: clone(D.national),
  };
  let state = clone(DEFAULTS);

  // ---------- URL state ----------
  function toHash() {
    const p = Object.entries(state.params).map(([k, v]) => `${k}:${v.map(x => +(x * 100).toFixed(4)).join(',')}`).join(';');
    const g = D.codes.map(c => `${c}:${state.groups[c] || 0}`).join(',');
    const n = [1, 2, 3].map(i => `${state.national[i].capex}:${state.national[i].units}`).join(',');
    const q = new URLSearchParams({ a: state.a, b: state.b, bud: state.budget, del: state.delay, cap: state.cap ? 1 : 0, view: state.view,
      runs: state.runs, tgt: state.target, ty: state.ty, seed: state.seed, p, g, n });
    return '#' + q.toString();
  }
  function fromHash() {
    if (!location.hash || location.hash.length < 3) return;
    try {
      const q = new URLSearchParams(location.hash.slice(1));
      const s = clone(DEFAULTS);
      if (ORG[q.get('a')]) s.a = q.get('a');
      if (q.has('b')) s.b = ORG[q.get('b')] ? q.get('b') : '';
      const num = (k, d, lo, hi) => { const v = Number(q.get(k)); return q.has(k) && isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d; };
      s.budget = num('bud', s.budget, 25, 150); s.delay = num('del', s.delay, 0, 6); s.cap = q.get('cap') !== '0';
      s.view = q.get('view') === 'ml' ? 'ml' : 'bands'; s.runs = [250, 500, 1000, 2000, 5000].includes(+q.get('runs')) ? +q.get('runs') : s.runs;
      s.target = num('tgt', s.target, 0, 60); s.ty = D.years.includes(+q.get('ty')) ? +q.get('ty') : s.ty; s.seed = num('seed', s.seed, 1, 4294967295);
      (q.get('p') || '').split(';').forEach(item => {
        const [k, v] = item.split(':'); if (!s.params[k] || !v) return;
        const arr = v.split(',').map(Number); if (arr.length === 3 && arr.every(isFinite)) s.params[k] = arr.map(x => x / 100);
      });
      (q.get('g') || '').split(',').forEach(item => { const [c, v] = item.split(':'); if (D.codes.includes(c)) { if (+v) s.groups[c] = +v; else delete s.groups[c]; } });
      (q.get('n') || '').split(',').forEach((item, i) => { const [c, u] = item.split(':').map(Number); if (isFinite(c) && isFinite(u) && c > 0 && u > 0) s.national[i + 1] = { capex: c, units: u }; });
      state = s;
    } catch (e) { /* keep defaults */ }
  }

  // ---------- formatting ----------
  const fmtPct = (x, d = 1) => (x * 100).toFixed(d) + '%';
  const fmtInt = x => Math.round(x).toLocaleString('en-GB');
  const fmtM = (x, d = 2) => (x / 1e6).toFixed(d);
  const fmtEur = x => x >= 1e6 ? '€' + (x / 1e6).toFixed(1) + 'M' : '€' + Math.round(x / 1e3).toLocaleString('en-GB') + 'k';
  const css = v => getComputedStyle(document.documentElement).getPropertyValue(v).trim();

  // ---------- controls ----------
  function buildControls() {
    const opts = D.orgs.map(o => `<option value="${o.id}">${o.name}</option>`).join('');
    $('#orgA').innerHTML = opts;
    $('#orgB').innerHTML = '<option value="">No comparison</option>' + opts;
    $('#tyear').innerHTML = D.years.filter(y => y >= 2028).map(y => `<option value="${y}">${y}</option>`).join('');

    const triRow = k => {
      const step = PMETA[k].kind === 'growth' ? 0.05 : 1;
      return `<div class="tri" data-k="${k}"><span>${PMETA[k].label}</span>` +
        ['min', 'mode', 'max'].map((n, i) => `<input type="number" step="${step}" min="0" max="${PMETA[k].kind === 'growth' ? 20 : 95}" data-i="${i}" aria-label="${PMETA[k].label}, ${['minimum', 'most likely', 'maximum'][i]} (%)">`).join('') +
        `<span class="tri-msg">Keep min ≤ likely ≤ max.</span></div>`;
    };
    $('#triGrowth').innerHTML = ['gB', 'gN', 'dR', 'dA', 'gL'].map(triRow).join('');
    $('#triEffect').innerHTML = ['H1', 'H2', 'H3'].map(triRow).join('');

    $('#groups').innerHTML = D.codes.map(c => `<div class="grp"><b>${c}</b><label for="grp_${c}">${D.codeNames[c]}</label>
      <select id="grp_${c}" data-code="${c}">${Object.entries(GROUP_LABELS).map(([v, l]) => `<option value="${v}">${l}</option>`).join('')}</select></div>`).join('');
    $('#national').innerHTML = [1, 2, 3].map(g => `
      <div class="nat"><label for="natc_${g}">${NAT_LABELS[g][0]} – national CAPEX (€)</label><input type="number" id="natc_${g}" data-g="${g}" data-f="capex" min="1" step="1000"></div>
      <div class="nat"><label for="natu_${g}">${NAT_LABELS[g][0]} – ${NAT_LABELS[g][1]}</label><input type="number" id="natu_${g}" data-g="${g}" data-f="units" min="1" step="1"></div>`).join('');
  }

  function syncControls() {
    $('#orgA').value = state.a; $('#orgB').value = state.b;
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
    $('#budgetOut').textContent = state.budget + '%';
    $('#delayOut').textContent = state.delay === 0 ? 'none' : state.delay === 1 ? '1 year' : state.delay + ' years';
    $('#seedNote').textContent = `${state.runs.toLocaleString('en-GB')} runs, random set ${state.seed}.`;
    document.querySelectorAll('.ty').forEach(e => { e.textContent = state.ty; });
  }

  function readTri() {
    let ok = true;
    document.querySelectorAll('.tri').forEach(row => {
      const k = row.dataset.k;
      const v = [...row.querySelectorAll('input')].map(i => Number(i.value) / 100);
      const lim = PMETA[k].kind === 'growth' ? 0.2 : 0.95;
      const good = v.every(x => isFinite(x) && x >= 0 && x <= lim) && v[0] <= v[1] && v[1] <= v[2];
      row.classList.toggle('bad', !good);
      if (good) state.params[k] = v; else ok = false;
    });
    return ok;
  }

  function wireControls() {
    const form = $('#controls');
    $('#orgA').addEventListener('change', e => { state.a = e.target.value; schedule(); });
    $('#orgB').addEventListener('change', e => { state.b = e.target.value; schedule(); });
    form.addEventListener('input', e => {
      const t = e.target;
      if (t.id === 'budget') state.budget = +t.value;
      else if (t.id === 'delay') state.delay = +t.value;
      else if (t.id === 'target') { const v = Number(t.value); if (isFinite(v) && v >= 0 && v <= 60) state.target = v; }
      else if (t.closest('.tri')) { if (!readTri()) { setStatus('Fix the highlighted ranges to update the charts.'); return; } }
      else if (t.dataset.f) { const v = Number(t.value); if (isFinite(v) && v > 0) state.national[t.dataset.g][t.dataset.f] = v; }
      updateOutputs(); schedule();
    });
    form.addEventListener('change', e => {
      const t = e.target;
      if (t.id === 'cap') state.cap = t.checked;
      else if (t.id === 'view') state.view = t.value;
      else if (t.id === 'runs') state.runs = +t.value;
      else if (t.id === 'tyear') state.ty = +t.value;
      else if (t.dataset.code) { if (t.value) state.groups[t.dataset.code] = +t.value; else delete state.groups[t.dataset.code]; }
      else return;
      updateOutputs(); schedule();
    });
    $('#resample').addEventListener('click', () => { state.seed = (state.seed * 1103515245 + 12345) % 4294967295 || 1; updateOutputs(); schedule(); });
    $('#reset').addEventListener('click', () => { const a = state.a, b = state.b; state = clone(DEFAULTS); state.a = a; state.b = b; syncControls(); schedule(); setStatus('Defaults restored.'); });
    $('#share').addEventListener('click', async () => {
      history.replaceState(null, '', toHash());
      try { await navigator.clipboard.writeText(location.href); setStatus('Link copied. It opens this exact view.'); }
      catch (e) { setStatus('Copy the address bar: it now holds this exact view.'); }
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
    const dr = getDraws(), st = settings(), t = D.years.indexOf(state.ty), R = state.runs;
    results = {};
    for (const org of D.orgs) {
      const sim = M.simulate(org, st, D, dr);
      const full = org.id === state.a || org.id === state.b;
      const sum = full ? M.summarize(sim) : summarizeAt(sim, ['PCT0', 'PCT', 'KM', 'NRW0', 'NRW'], t);
      const save = new Float64Array(R);
      for (let r = 1; r <= R; r++) save[r - 1] = sim.out.NRW0[r * sim.Y + t] - sim.out.NRW[r * sim.Y + t];
      save.sort();
      results[org.id] = { sum, pf: sim.pf, save: { ml: sim.out.NRW0[t] - sim.out.NRW[t], p50: M.percentileSorted(save, 0.5) } };
    }
    renderSection($('#secA'), state.a, 'A');
    if (state.b) renderSection($('#secB'), state.b, 'B'); else { destroyCharts('B'); $('#secB').innerHTML = ''; }
    renderTable();
    history.replaceState(null, '', toHash());
  }

  // Percentiles at one year only (for the summary table).
  function summarizeAt(sim, metrics, t) {
    const { out, R, Y } = sim, res = {}, col = new Float64Array(R - 1);
    metrics.forEach(m => {
      for (let r = 1; r < R; r++) col[r - 1] = out[m][r * Y + t];
      col.sort();
      const mk = v => { const a = new Float64Array(Y); a[t] = v; return a; };
      res[m] = { p10: mk(M.percentileSorted(col, 0.1)), p50: mk(M.percentileSorted(col, 0.5)), p90: mk(M.percentileSorted(col, 0.9)), ml: mk(out[m][t]) };
    });
    return res;
  }

  // ---------- rendering ----------
  const CHARTS = [
    { key: 'SIV', m0: 'SIV0', m1: 'SIV', title: 'System input volume', unit: 'million m³/yr', k: 1e-6, f: v => v.toFixed(1) },
    { key: 'NRW', m0: 'NRW0', m1: 'NRW', title: 'Non-revenue water', unit: 'million m³/yr', k: 1e-6, f: v => v.toFixed(2) },
    { key: 'PCT', m0: 'PCT0', m1: 'PCT', title: 'NRW as share of SIV', unit: '%', k: 100, f: v => v.toFixed(1) + '%', target: true },
    { key: 'KM', m0: 'KM0', m1: 'KM', title: 'NRW per km of mains', unit: 'm³/km/yr', k: 1, f: v => fmtInt(v) },
  ];
  const charts = { A: {}, B: {} };
  function destroyCharts(slot) { Object.values(charts[slot]).forEach(c => c.destroy()); charts[slot] = {}; }

  const minLcd2024 = Math.min(...D.orgs.map(o => o.realLosses * 1000 / 365 / o.connections));

  function planYears(org) {
    let first = null, last = null;
    D.planYears.forEach((y, i) => { const s = Object.values(org.spend).reduce((a, arr) => a + arr[i], 0); if (s > 0) { if (first === null) first = y; last = y; } });
    return first === null ? '' : `${first + state.delay}–${last + state.delay}`;
  }
  const planTotal = org => Object.values(org.spend).reduce((a, arr) => a + arr.reduce((x, y) => x + y, 0), 0);

  function renderSection(sec, id, slot) {
    const org = ORG[id], r = results[id], s = r.sum, t = D.years.indexOf(state.ty), ml = state.view === 'ml';
    const val = (m) => ml ? s[m].ml[t] : s[m].p50[t];
    const pct24 = org.nrw / org.siv, with_ = val('PCT'), without = val('PCT0');
    const rng = ml ? '' : `Likely range with the plan: ${fmtPct(s.PCT.p10[t])}–${fmtPct(s.PCT.p90[t])}. `;
    const tgt = state.target / 100;
    const vsT = with_ <= tgt ? `Below the ${state.target}% target.` : `Above the ${state.target}% target.`;
    const ratio = r.pf.ratio, ratioTxt = g => r.pf.total[g] > 0 ? ratio[g].toFixed(2) + '×' : 'none';
    const lcd = ml ? s.LCD.ml[t] : s.LCD.p50[t], lcd0 = ml ? s.LCD0.ml[t] : s.LCD0.p50[t];
    const what = ml ? 'Most likely values' : 'Medians';
    sec.innerHTML = `
      <h2>${org.name}</h2>
      <p class="verdict">NRW goes from <span class="num bau">${fmtPct(pct24)}</span> of SIV in 2024 to <span class="num">${fmtPct(with_)}</span> in ${state.ty} with the WSI plan, against <span class="num bau">${fmtPct(without)}</span> without it.</p>
      <p class="facts">${rng}${vsT} WSI plan: ${org.interventions} interventions, ${fmtEur(planTotal(org) * state.budget / 100)} ${state.budget === 100 ? 'scheduled' : 'delivered'} ${planYears(org)}. Spend per unit compared with the national plan: metering ${ratioTxt(1)}, leakage control ${ratioTxt(2)}, pipes ${ratioTxt(3)}.</p>
      <dl class="stats" aria-label="${what} in ${state.ty}">
        <div><dt>System input volume, ${state.ty}</dt><dd>${fmtM(val('SIV'), 1)} Mm³/yr<small>${fmtM(val('SIV0'), 1)} without the plan</small></dd></div>
        <div><dt>Non-revenue water, ${state.ty}</dt><dd>${fmtM(val('NRW'))} Mm³/yr<small>${fmtM(val('NRW0'))} without the plan</small></dd></div>
        <div><dt>NRW per km of mains, ${state.ty}</dt><dd>${fmtInt(val('KM'))} m³/km/yr<small>${fmtInt(val('KM0'))} without the plan</small></dd></div>
        <div><dt>Real losses per connection, ${state.ty}</dt><dd>${fmtInt(lcd)} L/day<small>${lcd < minLcd2024 ? `below the lowest value in the 2024 data (${fmtInt(minLcd2024)})` : `${fmtInt(lcd0)} without the plan`}</small></dd></div>
      </dl>
      <div class="charts">${CHARTS.map(c => `<figure class="chart"><figcaption>${c.title} <span>(${c.unit})</span></figcaption><div class="canvas-box"><canvas id="c${slot}${c.key}" role="img" aria-label="${c.title} for ${org.name}, ${D.years[0]}–${D.years[D.years.length - 1]}"></canvas></div></figure>`).join('')}</div>`;
    destroyCharts(slot);
    CHARTS.forEach(c => { charts[slot][c.key] = makeChart($(`#c${slot}${c.key}`), c, s); });
  }

  const targetYearLine = {
    id: 'targetYearLine',
    afterDatasetsDraw(chart) {
      const x = chart.scales.x, i = D.years.indexOf(state.ty); if (i < 0) return;
      const px = x.getPixelForValue(i), { top, bottom } = chart.chartArea, ctx = chart.ctx;
      ctx.save(); ctx.strokeStyle = css('--line'); ctx.setLineDash([2, 3]); ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(px, top); ctx.lineTo(px, bottom); ctx.stroke(); ctx.restore();
    },
  };

  function makeChart(canvas, c, s) {
    const ml = state.view === 'ml', sc = a => Array.from(a, v => v * c.k);
    const bau = css('--bau'), plan = css('--plan'), ink2 = css('--ink-2'), grid = css('--grid');
    const line0 = sc(ml ? s[c.m0].ml : s[c.m0].p50), line1 = sc(ml ? s[c.m1].ml : s[c.m1].p50);
    const band = { bau: [sc(s[c.m0].p10), sc(s[c.m0].p90)], plan: [sc(s[c.m1].p10), sc(s[c.m1].p90)] };
    const ds = [
      { label: '_bauHi', data: ml ? [] : band.bau[1], borderWidth: 0, pointRadius: 0, fill: false },
      { label: 'Without plan, 10–90% range', data: ml ? [] : band.bau[0], borderWidth: 0, pointRadius: 0, fill: '-1', backgroundColor: css('--bau-band'), pointStyle: 'rect' },
      { label: '_planHi', data: ml ? [] : band.plan[1], borderWidth: 0, pointRadius: 0, fill: false },
      { label: 'With plan, 10–90% range', data: ml ? [] : band.plan[0], borderWidth: 0, pointRadius: 0, fill: '-1', backgroundColor: css('--plan-band'), pointStyle: 'rect' },
      { label: ml ? 'Without plan, most likely' : 'Without plan, median', data: line0, borderColor: bau, borderDash: [6, 4], borderWidth: 2, pointRadius: 0, fill: false, pointStyle: 'line' },
      { label: ml ? 'With plan, most likely' : 'With plan, median', data: line1, borderColor: plan, borderWidth: 2.5, pointRadius: 0, pointHoverRadius: 4, fill: false, pointStyle: 'line' },
    ];
    if (c.target) ds.push({ label: `Target ${state.target}%`, data: D.years.map(() => state.target), borderColor: css('--target'), borderDash: [3, 3], borderWidth: 1.2, pointRadius: 0, fill: false, pointStyle: 'line' });
    return new Chart(canvas, {
      type: 'line',
      data: { labels: D.years, datasets: ds },
      plugins: [targetYearLine],
      options: {
        responsive: true, maintainAspectRatio: false, animation: REDUCED ? false : { duration: 250 },
        interaction: { mode: 'index', intersect: false },
        scales: {
          x: { grid: { display: false }, ticks: { color: ink2, maxTicksLimit: 10, maxRotation: 0 }, border: { color: css('--line') } },
          y: { beginAtZero: true, grid: { color: grid }, border: { display: false }, ticks: { color: ink2, callback: v => c.key === 'PCT' ? v + '%' : (c.key === 'KM' ? fmtInt(v) : v) } },
        },
        plugins: {
          legend: { position: 'bottom', labels: { color: ink2, boxWidth: 18, boxHeight: 8, usePointStyle: true, pointStyleWidth: 22,
            filter: item => !item.text.startsWith('_') && !(ml && item.text.includes('range')) } },
          tooltip: {
            filter: item => item.datasetIndex >= 4,
            callbacks: {
              title: items => String(items[0].label),
              label: item => {
                const i = item.dataIndex, v = item.parsed.y;
                if (item.datasetIndex === 4 && !ml) return ` Without plan: ${c.f(v)}  (${c.f(band.bau[0][i])}–${c.f(band.bau[1][i])})`;
                if (item.datasetIndex === 5 && !ml) return ` With plan: ${c.f(v)}  (${c.f(band.plan[0][i])}–${c.f(band.plan[1][i])})`;
                return ` ${item.dataset.label}: ${c.f(v)}`;
              },
            },
          },
        },
      },
    });
  }

  function renderTable() {
    const t = D.years.indexOf(state.ty), ml = state.view === 'ml', tgt = state.target / 100;
    const body = D.orgs.map(o => {
      const s = results[o.id].sum, sv = results[o.id].save;
      const g = m => ml ? s[m].ml[t] : s[m].p50[t];
      const saved = ml ? sv.ml : sv.p50, budget = planTotal(o) * state.budget / 100;
      const cls = o.id === state.a ? 'sel' : (o.id === state.b ? 'selB' : '');
      return `<tr data-id="${o.id}" class="${cls}" tabindex="0">
        <td>${o.name}</td><td class="n">${fmtPct(o.nrw / o.siv)}</td><td class="n">${fmtPct(g('PCT0'))}</td>
        <td class="n"><span class="${g('PCT') <= tgt ? 'below' : ''}">${fmtPct(g('PCT'))}</span></td>
        <td class="n">${ml ? '–' : fmtPct(s.PCT.p10[t]) + '–' + fmtPct(s.PCT.p90[t])}</td>
        <td class="n">${fmtInt(g('KM'))}</td><td class="n">${fmtM(saved)}</td><td class="n">${fmtEur(budget)}</td>
        <td class="n">${saved > 0 ? '€' + (budget / saved).toFixed(1) : '–'}</td></tr>`;
    }).join('');
    const tb = $('#allTable tbody'); tb.innerHTML = body;
    tb.querySelectorAll('tr').forEach(tr => {
      const pick = () => { state.a = tr.dataset.id; $('#orgA').value = state.a; schedule(); window.scrollTo({ top: 0, behavior: REDUCED ? 'auto' : 'smooth' }); };
      tr.addEventListener('click', pick);
      tr.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); } });
    });
  }

  function downloadCsv() {
    const ids = [state.a, state.b].filter(Boolean);
    const lines = [`# NRW Explorer export,${new Date().toISOString().slice(0, 10)}`,
      `# budget delivered ${state.budget}%,delay ${state.delay} yr,cap ${state.cap ? 'on' : 'off'},runs ${state.runs},random set ${state.seed}`,
      ['organisation', 'metric', 'statistic', ...D.years].join(',')];
    const names = { SIV0: 'SIV without plan (m3/yr)', SIV: 'SIV with plan (m3/yr)', NRW0: 'NRW without plan (m3/yr)', NRW: 'NRW with plan (m3/yr)',
      PCT0: 'NRW/SIV without plan', PCT: 'NRW/SIV with plan', KM0: 'NRW per km without plan (m3/km/yr)', KM: 'NRW per km with plan (m3/km/yr)',
      LCD0: 'Real losses per connection without plan (L/day)', LCD: 'Real losses per connection with plan (L/day)' };
    ids.forEach(id => {
      const s = results[id].sum;
      M.METRICS.forEach(m => ['ml', 'p10', 'p50', 'p90'].forEach(k => {
        lines.push([`"${ORG[id].name}"`, `"${names[m]}"`, { ml: 'most likely', p10: 'P10', p50: 'median', p90: 'P90' }[k], ...Array.from(s[m][k], v => +v.toPrecision(8))].join(','));
      }));
    });
    const blob = new Blob([lines.join('\n')], { type: 'text/csv' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'nrw-explorer-results.csv';
    document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
    setStatus('Results downloaded.');
  }

  // ---------- start ----------
  fromHash();
  buildControls();
  syncControls();
  wireControls();
  recompute();
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', recompute);
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
  }
})();
