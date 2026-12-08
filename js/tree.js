/* Árbol genealógico interactivo (d3 tree, horizontal, plegable) */
(function () {
  const T = { tree: 'vdm', collapsed: new Set(), sel: null, init: false, zoom: null, g: null, hl: new Set() };
  const svg = d3.select('#treeSvg');
  const SEXC = { M: 'var(--male)', F: 'var(--female)' };
  const GENC = d3.scaleSequential(d3.interpolateRgb('#a9822f', '#1d4f8f')).domain([1, 13]);
  const CTRY = {};
  const PAL = ['#1d4f8f', '#a51c24', '#2f6b3f', '#a9822f', '#6b3fa0', '#c26a1a', '#0f7f8c', '#8a8a8a', '#c04a8a', '#4d7a1d'];
  function ctryColor(c) { if (!c) return '#9a9185'; return CTRY[c] ||= PAL[Object.keys(CTRY).length % PAL.length]; }
  const short = n => n.replace(/ von der Meden$/, '').replace(/ von der Meden /, ' ');
  const colorMode = () => $('#treeColor').value;
  function nodeColor(v) {
    const m = colorMode();
    if (m === 'sex') return SEXC[v.sex];
    if (m === 'gen') return GENC(v.gen);
    return ctryColor(v.country);
  }
  function kidsOf(id) { return App.kids[id] || []; }
  function buildData(p) {
    const k = kidsOf(p.id);
    return { p, children: T.collapsed.has(p.id) ? null : (k.length ? k.map(buildData) : null), nk: k.length };
  }
  function setLimit(n) {
    T.collapsed.clear();
    for (const p of App.people) if (p.tree === T.tree && p.gen >= n && kidsOf(p.id).length) T.collapsed.add(p.id);
  }
  function expandPathTo(id) {
    let q = App.byId[id];
    while (q?.parent) { T.collapsed.delete(q.parent); q = App.byId[q.parent]; }
  }

  function render(center) {
    const root0 = App.people.find(p => p.tree === T.tree && !p.parent);
    if (!root0) return;
    const root = d3.hierarchy(buildData(root0), d => d.children);
    const layout = d3.tree().nodeSize([24, 250]);
    layout(root);
    let g = svg.select('g.main');
    if (g.empty()) { g = svg.append('g').attr('class', 'main'); g.append('g').attr('class', 'links'); g.append('g').attr('class', 'nodes'); }
    T.g = g;
    const links = g.select('.links').selectAll('path').data(root.links(), d => d.target.data.p.id);
    links.exit().remove();
    links.enter().append('path').attr('class', 'link').merge(links)
      .attr('d', d3.linkHorizontal().x(d => d.y).y(d => d.x));
    const nodes = g.select('.nodes').selectAll('g.node').data(root.descendants(), d => d.data.p.id);
    nodes.exit().remove();
    const en = nodes.enter().append('g').attr('class', 'node').style('cursor', 'pointer');
    en.append('circle'); en.append('text').attr('class', 'nm'); en.append('text').attr('class', 'yr');
    en.on('click', (ev, d) => { ev.stopPropagation(); toggle(d.data.p.id); select(d.data.p.id, false); });
    const all = en.merge(nodes);
    all.attr('transform', d => `translate(${d.y},${d.x})`)
      .classed('hl', d => T.hl.has(d.data.p.id));
    all.select('circle').attr('r', d => d.data.p.id === T.sel ? 8 : 6)
      .attr('fill', d => { const v = view(d.data.p); return d.data.nk && T.collapsed.has(v.id) ? nodeColor(v) : 'var(--card)'; })
      .attr('stroke', d => nodeColor(view(d.data.p)));
    all.select('text.nm').attr('x', d => d.children || !d.data.nk ? 12 : 12).attr('dy', '.32em')
      .text(d => { const v = view(d.data.p); return v.masked ? 'Persona viva' : short(v.name) + (d.data.nk && T.collapsed.has(v.id) ? ` ▸ ${countDesc(v.id)}` : ''); })
      .style('font-weight', d => d.data.p.id === T.sel ? 700 : 400);
    all.select('text.yr').attr('x', 12).attr('dy', '1.55em').style('font-size', '10px').style('fill', 'var(--mute)')
      .text(d => { const v = view(d.data.p); return v.masked ? '' : lifeSpan(v).replace(/^–$/, ''); });
    T.root = root;
    if (center) fit(center === true ? root : root.descendants().find(n => n.data.p.id === center));
  }
  function countDesc(id) { let n = 0; const st = [...kidsOf(id)]; while (st.length) { const x = st.pop(); n++; st.push(...kidsOf(x.id)); } return n; }
  function toggle(id) {
    if (!kidsOf(id).length) return;
    if (T.collapsed.has(id)) T.collapsed.delete(id); else T.collapsed.add(id);
    render();
  }
  function fit(target) {
    const el = $('#treeWrap'); const w = el.clientWidth, h = el.clientHeight;
    if (target && target.x !== undefined && target !== T.root) {
      const k = 1; const t = d3.zoomIdentity.translate(w / 2 - target.y * k - 40, h / 2 - target.x * k).scale(k);
      svg.transition().duration(450).call(T.zoom.transform, t);
      return;
    }
    const nodes = T.root.descendants();
    const x0 = d3.min(nodes, d => d.x), x1 = d3.max(nodes, d => d.x), y1 = d3.max(nodes, d => d.y);
    const k = Math.max(0.7, Math.min(1, (h - 40) / Math.max(40, x1 - x0 + 40), (w - 200) / Math.max(1, y1 + 200)));
    const t = d3.zoomIdentity.translate(30, h / 2 - ((x0 + x1) / 2) * k).scale(k);
    svg.transition().duration(450).call(T.zoom.transform, t);
  }
  function legend() {
    const m = colorMode(); let h = '';
    if (m === 'sex') h = `<span><span class="dot" style="background:var(--male)"></span>Hombre</span><span><span class="dot" style="background:var(--female)"></span>Mujer</span>`;
    else if (m === 'gen') h = `<span><span class="dot" style="background:${GENC(1)}"></span>Gen. 1</span><span><span class="dot" style="background:${GENC(7)}"></span>Gen. 7</span><span><span class="dot" style="background:${GENC(13)}"></span>Gen. 13</span>`;
    else { const set = new Set(App.people.filter(p => p.tree === T.tree).map(p => p.country).filter(Boolean)); h = [...set].sort().map(c => `<span><span class="dot" style="background:${ctryColor(c)}"></span>${esc(c)}</span>`).join('') + `<span><span class="dot" style="background:#9a9185"></span>sin dato</span>`; }
    h += `<span>● relleno = rama plegada (clic para abrir)</span>`;
    $('#treeLegend').innerHTML = h;
  }

  /* --- Ficha --- */
  function chip(id) { const v = view(App.byId[id]); return `<span class="chip" data-id="${id}">${esc(short(v.name))}</span>`; }
  function select(id, center = true) {
    T.sel = id; const p = App.byId[id]; if (!p) return;
    const v = view(p);
    const par = p.parent ? App.byId[p.parent] : null;
    const kids = kidsOf(id);
    const rows = [];
    const add = (k, val) => { if (val) rows.push(`<dt>${k}</dt><dd>${val}</dd>`); };
    add('Nacimiento', v.b ? esc(fmtDate(v.b, v.bapt)) + (v.at ? ' · ' + esc(v.at) : '') : esc(v.at));
    add('Fallecimiento', v.d ? esc(fmtDate(v.d)) + (v.dt ? ' · ' + esc(v.dt) : '') : esc(v.dt));
    add('Residencia', esc(v.res));
    add('Oficio / cargos', esc(v.oc));
    add('Generación', v.gen + ' · ' + esc(v.branch));
    add('Fuente', esc(v.pg));
    const sp = v.sp.map(s => `<div style="margin:.3rem 0"><b>${esc(s.name)}</b>${s.m ? ` <span class="mute">(m. ${esc(fmtDate(s.m))})</span>` : ''}<br><span class="small mute">${[s.b && esc(fmtDate(s.b)), s.d && '† ' + esc(fmtDate(s.d)), esc(s.info)].filter(Boolean).join(' · ')}</span></div>`).join('');
    const imgs = (App.findImagesForPage?.(v.pg) || []).slice(0, 1).map(u => `<a href="#archivo"><img src="${u}" alt="Página de origen" style="width:100%;border-radius:6px;margin-top:.6rem"></a>`).join('');
    $('#detail').innerHTML = `<h3 style="margin-bottom:.1rem">${esc(v.name)}</h3><div class="mute small">${v.masked ? 'Datos privados' : (v.sex === 'F' ? 'Mujer' : 'Hombre') + ' · ' + esc(lifeSpan(v))}</div>
      <dl>${rows.join('')}</dl>${v.n ? `<p class="small">${esc(v.n)}</p>` : ''}
      ${sp ? `<h3 style="font-size:1.05rem;margin-top:.6rem">Cónyuge${v.sp.length > 1 ? 's' : ''}</h3>${sp}` : ''}
      ${par ? `<div class="small mute" style="margin-top:.6rem">Hijo/a de</div>${chip(par.id)}` : ''}
      ${kids.length ? `<div class="small mute" style="margin-top:.6rem">Hijos (${kids.length})</div>${kids.map(k => chip(k.id)).join('')}` : ''}${imgs}`;
    $$('#detail .chip').forEach(c => c.onclick = () => { App.selectPerson(c.dataset.id); });
    expandPathTo(id);
    render(center ? id : false);
  }
  App.selectPerson = function (id) {
    const p = App.byId[id]; if (!p) return;
    if (T.tree !== p.tree) { T.tree = p.tree; $('#treeSel').value = p.tree; T.collapsed.clear(); }
    if (location.hash !== '#arbol') { location.hash = '#arbol'; }
    setTimeout(() => { if (!T.init) initTree(); expandPathTo(id); select(id, true); legend(); }, 60);
  };

  function applySearch(q) {
    T.hl.clear();
    q = norm(q.trim());
    if (q.length >= 2) {
      for (const p of App.people) if (p.tree === T.tree) { const v = view(p); if (!v.masked && norm(v.name).includes(q)) T.hl.add(p.id); }
      T.hl.forEach(expandPathTo);
    }
    render();
    if (T.hl.size) { const f = T.root.descendants().find(n => T.hl.has(n.data.p.id)); if (f) fit(f); }
  }

  function initTree() {
    T.init = true;
    T.zoom = d3.zoom().scaleExtent([0.15, 2.5]).on('zoom', e => T.g.attr('transform', e.transform));
    svg.call(T.zoom).on('dblclick.zoom', null);
    setLimit(+$('#genRange').value);
    render(true); legend();
  }
  App.views.arbol = {
    show() { if (!T.init) setTimeout(initTree, 30); else { render(); } }
  };
  App.refreshers.push(() => { if (T.init) { render(); legend(); if (T.sel) select(T.sel, false); } });

  $('#treeSel').onchange = e => {
    T.tree = e.target.value; T.sel = null; T.hl.clear();
    $('#genRange').max = Math.max(...App.people.filter(p => p.tree === T.tree).map(p => p.gen));
    $('#genRange').value = T.tree === 'vdm' ? 5 : $('#genRange').max; $('#genVal').textContent = $('#genRange').value;
    setLimit(+$('#genRange').value); render(true); legend();
    $('#detail').innerHTML = '<p class="mute">Selecciona una persona del árbol para ver su ficha.</p>';
  };
  $('#genRange').oninput = e => { $('#genVal').textContent = e.target.value; setLimit(+e.target.value); render(true); };
  $('#btnExpand').onclick = () => { T.collapsed.clear(); $('#genRange').value = $('#genRange').max; $('#genVal').textContent = $('#genRange').max; render(true); };
  $('#btnFit').onclick = () => fit(T.root);
  $('#treeColor').onchange = () => { render(); legend(); };
  $('#treeSearch').oninput = e => applySearch(e.target.value);
  window.addEventListener('resize', () => { if (T.init && currentView === 'arbol') fit(T.root); });
})();
