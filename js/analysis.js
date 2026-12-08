/* Tablero de análisis con filtro cruzado (estilo Tableau) */
(function () {
  const A = { sel: { dec: new Set(), gen: new Set(), cty: new Set(), occ: new Set(), br: new Set() }, sort: { k: 'gen', dir: 1 }, init: false };
  const DIMS = {
    dec: { t: 'Nacimientos por década', f: v => v.by ? Math.floor(v.by / 10) * 10 : null, lab: x => x + 's', orient: 'v', color: 'var(--azure)' },
    gen: { t: 'Personas por generación', f: v => v.gen, lab: x => 'G' + x, orient: 'v', color: 'var(--gules)' },
    cty: { t: 'País de residencia / último dato', f: v => v.country, lab: x => x, orient: 'h', color: 'var(--azure)' },
    occ: { t: 'Oficios (agrupados)', f: v => v.cat, lab: x => x, orient: 'h', color: 'var(--gold)' },
    br: { t: 'Ramas (generación 5; dentro de Rudolf, por hijo)', f: v => v.branch, lab: x => x, orient: 'h', color: 'var(--gules)' }
  };
  const ctl = id => $('#' + id);
  function rows() { return App.people.map(p => ({ raw: p, v: view(p) })); }
  function baseOk({ raw, v }) {
    if (ctl('fTree').value && raw.tree !== ctl('fTree').value) return false;
    if (ctl('fSex').value && raw.sex !== ctl('fSex').value) return false;
    const lv = ctl('fLive').value; if (lv === 'dead' && raw.living) return false; if (lv === 'live' && !raw.living) return false;
    if (raw.gen < +ctl('fG1').value || raw.gen > +ctl('fG2').value) return false;
    const q = norm(ctl('fQ').value.trim());
    if (q && !norm([v.name, v.oc, v.at, v.res, v.dt, v.branch, v.sp.map(s => s.name).join(' ')].join(' ')).includes(q)) return false;
    return true;
  }
  function selOk(r, skip) {
    for (const k in A.sel) { if (k === skip || !A.sel[k].size) continue; const x = DIMS[k].f(r.v); if (x == null || !A.sel[k].has(x)) return false; }
    return true;
  }
  function filtered(skip) { return rows().filter(r => baseOk(r) && selOk(r, skip)); }

  function counts(k, rs) {
    const m = new Map();
    for (const r of rs) { const x = DIMS[k].f(r.v); if (x == null) continue; m.set(x, (m.get(x) || 0) + 1); }
    let arr = [...m].map(([key, n]) => ({ key, n }));
    if (k === 'dec' || k === 'gen') arr.sort((a, b) => a.key - b.key); else arr.sort((a, b) => b.n - a.n);
    if (k === 'br') arr = arr.slice(0, 14);
    return arr;
  }

  function bar(el, k, data) {
    const D = DIMS[k]; const W = 440; const sel = A.sel[k];
    const svg = d3.select(el).html('').append('svg');
    if (!data.length) { svg.attr('viewBox', '0 0 440 80').append('text').attr('x', 10).attr('y', 40).attr('fill', 'var(--mute)').text('Sin datos con estos filtros'); return; }
    if (D.orient === 'v') {
      const H = 230, m = { t: 14, r: 8, b: 34, l: 30 };
      svg.attr('viewBox', `0 0 ${W} ${H}`);
      const x = d3.scaleBand().domain(data.map(d => d.key)).range([m.l, W - m.r]).padding(.15);
      const y = d3.scaleLinear().domain([0, d3.max(data, d => d.n)]).nice().range([H - m.b, m.t]);
      svg.append('g').attr('class', 'axis').attr('transform', `translate(0,${H - m.b})`).call(d3.axisBottom(x).tickValues(data.map(d => d.key).filter((_, i) => data.length < 14 || i % 3 === 0)).tickFormat(D.lab).tickSizeOuter(0))
        .selectAll('text').attr('transform', 'rotate(-40)').style('text-anchor', 'end');
      svg.append('g').attr('class', 'axis').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(4));
      svg.selectAll('rect').data(data).enter().append('rect').attr('class', d => 'bar' + (sel.has(d.key) ? ' sel' : ''))
        .attr('x', d => x(d.key)).attr('width', x.bandwidth()).attr('y', d => y(d.n)).attr('height', d => y(0) - y(d.n))
        .attr('fill', D.color).attr('opacity', d => sel.size && !sel.has(d.key) ? .35 : 1).attr('rx', 2)
        .on('click', (e, d) => toggleSel(k, d.key)).on('mousemove', (e, d) => tip(e, `${D.lab(d.key)}: <b>${d.n}</b>`)).on('mouseleave', hideTip);
    } else {
      const rh = 22, m = { t: 4, r: 36, b: 4, l: 140 }; const H = m.t + m.b + data.length * rh;
      svg.attr('viewBox', `0 0 ${W} ${H}`);
      const y = d3.scaleBand().domain(data.map(d => d.key)).range([m.t, H - m.b]).padding(.18);
      const x = d3.scaleLinear().domain([0, d3.max(data, d => d.n)]).range([m.l, W - m.r]);
      svg.selectAll('rect').data(data).enter().append('rect').attr('class', d => 'bar' + (sel.has(d.key) ? ' sel' : ''))
        .attr('x', m.l).attr('y', d => y(d.key)).attr('height', y.bandwidth()).attr('width', d => x(d.n) - m.l)
        .attr('fill', D.color).attr('opacity', d => sel.size && !sel.has(d.key) ? .35 : 1).attr('rx', 2)
        .on('click', (e, d) => toggleSel(k, d.key)).on('mousemove', (e, d) => tip(e, `${esc(D.lab(d.key))}: <b>${d.n}</b>`)).on('mouseleave', hideTip);
      svg.selectAll('text.l').data(data).enter().append('text').attr('class', 'blabel').attr('x', m.l - 6).attr('y', d => y(d.key) + y.bandwidth() / 2).attr('dy', '.35em').attr('text-anchor', 'end')
        .text(d => { const s = String(D.lab(d.key)); return s.length > 22 ? s.slice(0, 21) + '…' : s; }).style('cursor', 'pointer').on('click', (e, d) => toggleSel(k, d.key));
      svg.selectAll('text.n').data(data).enter().append('text').attr('class', 'blabel').attr('x', d => x(d.n) + 4).attr('y', d => y(d.key) + y.bandwidth() / 2).attr('dy', '.35em').text(d => d.n);
    }
  }
  function lifeChart(el, rs) {
    const m = new Map();
    for (const { raw, v } of rs) { if (v.masked || !v.by || !v.dy) continue; const a = v.dy - v.by; if (a < 0 || a > 110) continue; const c = Math.floor(v.by / 100) * 100; const o = m.get(c) || { s: 0, n: 0 }; o.s += a; o.n++; m.set(c, o); }
    const data = [...m].sort((a, b) => a[0] - b[0]).map(([c, o]) => ({ key: c, n: Math.round(o.s / o.n), cnt: o.n }));
    const svg = d3.select(el).html('').append('svg');
    if (!data.length) { svg.attr('viewBox', '0 0 440 80').append('text').attr('x', 10).attr('y', 40).attr('fill', 'var(--mute)').text('Sin datos'); return; }
    const H = 200, W = 440, mg = { t: 16, r: 8, b: 26, l: 30 };
    svg.attr('viewBox', `0 0 ${W} ${H}`);
    const x = d3.scaleBand().domain(data.map(d => d.key)).range([mg.l, W - mg.r]).padding(.3);
    const y = d3.scaleLinear().domain([0, 90]).range([H - mg.b, mg.t]);
    svg.append('g').attr('class', 'axis').attr('transform', `translate(0,${H - mg.b})`).call(d3.axisBottom(x).tickFormat(d => 'Siglo ' + (d / 100 + 1)));
    svg.append('g').attr('class', 'axis').attr('transform', `translate(${mg.l},0)`).call(d3.axisLeft(y).ticks(4));
    svg.selectAll('rect').data(data).enter().append('rect').attr('x', d => x(d.key)).attr('width', x.bandwidth()).attr('y', d => y(d.n)).attr('height', d => y(0) - y(d.n)).attr('fill', 'var(--ok)').attr('rx', 2)
      .on('mousemove', (e, d) => tip(e, `Siglo ${d.key / 100 + 1}: <b>${d.n} años</b> de media (n=${d.cnt})`)).on('mouseleave', hideTip);
    svg.selectAll('text.v').data(data).enter().append('text').attr('class', 'blabel').attr('x', d => x(d.key) + x.bandwidth() / 2).attr('y', d => y(d.n) - 3).attr('text-anchor', 'middle').text(d => d.n);
  }
  function tip(e, html) { const t = $('#tip'); t.innerHTML = html; t.style.display = 'block'; t.style.left = e.clientX + 12 + 'px'; t.style.top = e.clientY + 12 + 'px'; }
  function hideTip() { $('#tip').style.display = 'none'; }
  App.tip = tip; App.hideTip = hideTip;

  function toggleSel(k, key) { const s = A.sel[k]; s.has(key) ? s.delete(key) : s.add(key); render(); }

  function render() {
    if (!A.init) { buildShell(); }
    const rs = filtered();
    // KPIs
    const withAge = rs.filter(r => !r.v.masked && r.v.by && r.v.dy && r.v.dy - r.v.by >= 0 && r.v.dy - r.v.by < 111);
    const avg = withAge.length ? Math.round(withAge.reduce((s, r) => s + r.v.dy - r.v.by, 0) / withAge.length) : '–';
    const ctys = new Set(rs.map(r => r.v.country).filter(Boolean));
    const women = rs.length ? Math.round(100 * rs.filter(r => r.raw.sex === 'F').length / rs.length) : 0;
    const sps = rs.reduce((n, r) => n + r.raw.sp.length, 0);
    const k = [[rs.length, 'personas'], [sps, 'cónyuges asociados'], [avg, 'edad media al fallecer (años)'], [ctys.size, 'países'], [women + ' %', 'mujeres']];
    $('#kpisAn').innerHTML = k.map(([n, l]) => `<div class="kpi"><b>${n}</b><span>${l}</span></div>`).join('');
    // pills
    const pills = [];
    for (const key in A.sel) for (const v of A.sel[key]) pills.push(`<span class="pill" data-k="${key}" data-v="${esc(v)}">${esc(DIMS[key].t.split(' ')[0])}: ${esc(DIMS[key].lab(v))}</span>`);
    $('#pills').innerHTML = pills.join('') || '<span class="small mute">Haz clic en cualquier barra para filtrar el resto del tablero.</span>';
    $$('#pills .pill').forEach(p => p.onclick = () => { const key = p.dataset.k; const val = isNaN(+p.dataset.v) ? p.dataset.v : +p.dataset.v; A.sel[key].delete(val); render(); });
    // charts
    for (const key in DIMS) bar($(`#ch-${key}`), key, counts(key, filtered(key)));
    lifeChart($('#ch-life'), rs);
    table(rs);
  }

  function buildShell() {
    A.init = true;
    $('#charts').innerHTML = Object.entries(DIMS).map(([k, d]) => `<div class="card chart"><h3>${d.t}</h3><div id="ch-${k}"></div></div>`).join('') +
      `<div class="card chart"><h3>Edad media al fallecer por siglo de nacimiento</h3><div id="ch-life"></div></div>`;
  }

  const COLS = [['name', 'Nombre', v => v.name], ['gen', 'Gen.', v => v.gen], ['by', 'Nac.', v => v.by || ''], ['dy', 'Fall.', v => v.dy || ''],
    ['at', 'Lugar de nac.', v => v.at], ['country', 'País', v => v.country || ''], ['oc', 'Oficio', v => v.oc], ['branch', 'Rama', v => v.branch]];
  function table(rs) {
    const { k, dir } = A.sort;
    const col = COLS.find(c => c[0] === k);
    const arr = [...rs].sort((a, b) => { const x = col[2](a.v), y = col[2](b.v); if (x === y) return 0; if (x === '' || x == null) return 1; if (y === '' || y == null) return -1; return (x > y ? 1 : -1) * dir; });
    $('#tblCount').textContent = `· ${arr.length} filas`;
    $('#tbl').innerHTML = `<thead><tr>${COLS.map(c => `<th data-k="${c[0]}">${c[1]}${k === c[0] ? (dir > 0 ? ' ▲' : ' ▼') : ''}</th>`).join('')}</tr></thead><tbody>${arr.map(r => `<tr class="clk" data-id="${r.raw.id}">${COLS.map(c => `<td>${esc(c[2](r.v))}</td>`).join('')}</tr>`).join('')}</tbody>`;
    $$('#tbl th').forEach(th => th.onclick = () => { const kk = th.dataset.k; A.sort = { k: kk, dir: A.sort.k === kk ? -A.sort.dir : 1 }; table(filtered()); });
    $$('#tbl tr.clk').forEach(tr => tr.onclick = () => App.selectPerson(tr.dataset.id));
  }

  function csv() {
    const rs = filtered();
    const head = ['id', 'linaje', 'nombre', 'sexo', 'generacion', 'nacimiento', 'fallecimiento', 'lugar_nacimiento', 'residencia', 'pais', 'oficio', 'rama', 'conyuges'];
    const line = a => a.map(x => `"${String(x ?? '').replace(/"/g, '""')}"`).join(',');
    return '﻿' + [line(head), ...rs.map(({ raw, v }) => line([raw.id, raw.tree, v.name, raw.sex, raw.gen, v.b, v.d, v.at, v.res, v.country, v.oc, v.branch, v.sp.map(s => s.name).join(' / ')]))].join('\n');
  }
  $('#btnCsv').onclick = async () => {
    const data = csv(); const msg = $('#csvMsg');
    try {
      if (App.caps.downloads) { await App.caps.downloads.save({ filename: 'familia-von-der-meden.csv', data }); msg.textContent = 'CSV guardado.'; return; }
    } catch (e) { msg.textContent = 'No se guardó el archivo (' + (e.message || e) + '). Intentando copiar…'; }
    try { await navigator.clipboard.writeText(data); msg.textContent = 'CSV copiado al portapapeles: pégalo en Excel.'; }
    catch (e) { msg.textContent = 'No fue posible descargar ni copiar desde aquí.'; }
  };
  ['fTree', 'fSex', 'fLive', 'fQ'].forEach(id => ctl(id).addEventListener('input', render));
  ['fG1', 'fG2'].forEach(id => ctl(id).addEventListener('input', () => {
    if (+ctl('fG1').value > +ctl('fG2').value) { if (id === 'fG1') ctl('fG2').value = ctl('fG1').value; else ctl('fG1').value = ctl('fG2').value; }
    $('#fGv').textContent = ctl('fG1').value + '–' + ctl('fG2').value; render();
  }));
  $('#fReset').onclick = () => {
    ['fTree', 'fSex', 'fLive', 'fQ'].forEach(id => ctl(id).value = ''); ctl('fG1').value = 1; ctl('fG2').value = 13; $('#fGv').textContent = '1–13';
    for (const k in A.sel) A.sel[k].clear(); render();
  };
  App.views.analisis = { show() { render(); } };
  App.refreshers.push(() => { if (A.init) render(); });
  App.filteredRows = filtered;
})();
