/* Mapa esquemático de migraciones */
(function () {
  const W = 1000, H = 400, LON0 = -170, LON1 = 180, LAT0 = 75, LAT1 = -58;
  const px = (lon, lat) => [(lon - LON0) / (LON1 - LON0) * W, (LAT0 - lat) / (LAT0 - LAT1) * H];
  const LAND = [
    [[-168,66],[-156,71],[-125,70],[-95,72],[-80,70],[-62,60],[-55,52],[-66,44],[-76,35],[-81,25],[-85,30],[-97,27],[-97,19],[-90,21],[-87,16],[-83,9],[-78,8],[-85,11],[-92,15],[-105,20],[-112,29],[-115,32],[-124,40],[-124,48],[-135,58],[-150,60],[-165,60]],
    [[-78,8],[-72,12],[-62,10],[-52,5],[-35,-6],[-39,-14],[-49,-26],[-58,-35],[-65,-42],[-68,-52],[-72,-52],[-74,-42],[-71,-30],[-70,-18],[-76,-14],[-81,-5],[-80,0],[-77,4]],
    [[-9,37],[-9,43],[-1,46],[-4,48],[2,51],[8,54],[9,57],[12,56],[19,55],[24,57],[22,60],[30,60],[22,65],[25,66],[18,63],[12,58],[5,59],[5,62],[14,68],[24,71],[40,68],[60,69],[80,73],[110,77],[140,72],[170,70],[180,66],[160,60],[155,52],[142,53],[140,45],[130,42],[122,40],[122,30],[110,20],[106,10],[100,13],[103,2],[98,8],[93,20],[80,15],[77,8],[72,20],[67,25],[57,25],[56,27],[50,30],[48,29],[39,22],[34,28],[35,35],[28,37],[26,40],[22,37],[18,40],[12,44],[16,38],[8,44],[3,43],[-1,37]],
    [[-17,21],[-10,30],[-6,36],[10,37],[11,33],[22,32],[32,31],[34,28],[43,12],[51,12],[40,-3],[40,-16],[33,-26],[20,-35],[12,-17],[9,-1],[8,4],[-8,4],[-17,14]],
    [[114,-22],[122,-18],[131,-12],[142,-11],[146,-19],[153,-27],[150,-37],[140,-38],[130,-32],[115,-34]],
    [[-5,50],[1,51],[2,53],[-2,57],[-3,59],[-6,57],[-5,54],[-3,53]],
    [[-10,52],[-6,52],[-6,55],[-10,54]],
    [[172,-34],[178,-38],[175,-41],[170,-46],[167,-46],[173,-41]],
    [[-55,60],[-45,60],[-20,70],[-20,82],[-60,82],[-70,76]],
    [[130,31],[141,36],[142,43],[138,38],[131,34]]
  ];
  const svg = d3.select('#mapSvg').attr('viewBox', `0 0 ${W} ${H}`);
  let built = false;
  function base() {
    svg.html('');
    const gr = svg.append('g');
    for (let lon = -150; lon <= 180; lon += 30) gr.append('path').attr('class', 'grat').attr('d', `M${px(lon, LAT0)[0]},0V${H}`);
    for (let lat = 60; lat >= -50; lat -= 30) gr.append('path').attr('class', 'grat').attr('d', `M0,${px(0, lat)[1]}H${W}`);
    svg.append('g').selectAll('path').data(LAND).enter().append('path').attr('class', 'land')
      .attr('d', poly => 'M' + poly.map(([lo, la]) => px(lo, la).join(',')).join('L') + 'Z');
    svg.append('g').attr('id', 'arcs'); svg.append('g').attr('id', 'bubbles');
    built = true;
  }
  function yearOf(p) { if (p.by) return p.by; if (p.dy) return p.dy - 60; const par = App.byId[p.parent]; return par?.by ? par.by + 28 : 1700; }
  function data(maxYear) {
    const places = new Map(), moves = [];
    for (const raw of App.people) {
      const v = view(raw); if (v.masked) continue;
      if (yearOf(raw) > maxYear) continue;
      const set = new Set();
      for (const s of [v.at, v.res, v.dt]) { const g = geo(s); if (g) set.add(g.name); }
      for (const n of set) { const g = geo(n) || [...new Set(PLACES)].map(x => ({ name: x[1], lat: x[2], lon: x[3], country: x[4] })).find(x => x.name === n); const o = places.get(n) || { g, n: 0, ppl: [] }; o.n++; if (o.ppl.length < 8) o.ppl.push(v.name.replace(' von der Meden', '')); places.set(n, o); }
      const from = geo(v.at) || ((raw.tree === 'vdm' && raw.gen <= 9) ? geo('Hamburgo') : null);
      const to = geo(v.res) || geo(v.dt);
      if (from && to && from.country !== to.country) moves.push({ raw, v, from, to });
    }
    return { places, moves };
  }
  function draw() {
    if (!built) base();
    const yr = +$('#mapYear').value; $('#mapYearV').textContent = yr;
    const { places, moves } = data(yr);
    $('#mapCount').textContent = `${places.size} lugares · ${moves.length} desplazamientos`;
    const arcs = svg.select('#arcs').selectAll('path').data(moves, d => d.raw.id);
    arcs.exit().remove();
    arcs.enter().append('path').attr('class', 'arc').merge(arcs).attr('d', d => {
      const a = px(d.from.lon, d.from.lat), b = px(d.to.lon, d.to.lat);
      const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2 - Math.hypot(a[0] - b[0], a[1] - b[1]) * 0.22;
      return `M${a}Q${mx},${my} ${b}`;
    }).on('mousemove', (e, d) => App.tip(e, `<b>${esc(d.v.name.replace(' von der Meden', ''))}</b><br>${esc(d.from.name)} → ${esc(d.to.name)}`)).on('mouseleave', App.hideTip)
      .on('click', (e, d) => App.selectPerson(d.raw.id)).style('cursor', 'pointer');
    const arr = [...places.values()];
    const bs = svg.select('#bubbles').selectAll('g').data(arr, d => d.g.name);
    bs.exit().remove();
    const en = bs.enter().append('g'); en.append('circle'); en.append('text');
    const all = en.merge(bs).attr('transform', d => `translate(${px(d.g.lon, d.g.lat)})`);
    all.select('circle').attr('r', d => 3 + Math.sqrt(d.n) * 2.2).attr('fill', 'var(--azure)').attr('fill-opacity', .55).attr('stroke', 'var(--azure)')
      .on('mousemove', (e, d) => App.tip(e, `<b>${esc(d.g.name)}</b> · ${d.n} personas<br>${d.ppl.map(esc).join(', ')}${d.n > d.ppl.length ? '…' : ''}`)).on('mouseleave', App.hideTip);
    all.select('text').attr('x', d => px(d.g.lon, d.g.lat)[0] > 900 ? -(6 + Math.sqrt(d.n) * 2.2) : 6 + Math.sqrt(d.n) * 2.2).attr('text-anchor', d => px(d.g.lon, d.g.lat)[0] > 900 ? 'end' : 'start').attr('y', 3).attr('font-size', 10).attr('fill', 'var(--ink)').attr('pointer-events', 'none')
      .style('paint-order', 'stroke').style('stroke', 'var(--bg)').style('stroke-width', '2.5px').text(d => (d.n >= 3 && d.g.country !== 'Alemania' && d.g.country !== 'Reino Unido') || ['Hamburgo','Londres','Ciudad de México','Lima','Santos'].includes(d.g.name) || ['Nueva Orleans','San Francisco','Nueva Zelanda','Sudáfrica','Riga'].includes(d.g.name) ? d.g.name : '');
    // listas
    const top = arr.sort((a, b) => b.n - a.n).slice(0, 12);
    const mv = moves.sort((a, b) => yearOf(a.raw) - yearOf(b.raw));
    $('#mapLists').innerHTML = `<div class="card"><h3>Lugares con más personas</h3><table>${top.map(t => `<tr><td>${esc(t.g.name)}</td><td style="text-align:right"><b>${t.n}</b></td></tr>`).join('')}</table></div>
      <div class="card"><h3>Desplazamientos</h3><div style="max-height:300px;overflow:auto"><table>${mv.slice(0, 80).map(m => `<tr class="clk" data-id="${m.raw.id}"><td>${esc(m.v.name.replace(' von der Meden', ''))}</td><td class="small mute">${esc(m.from.name)} → ${esc(m.to.name)}</td><td class="small">${yearOf(m.raw)}</td></tr>`).join('')}</table></div></div>`;
    $$('#mapLists tr.clk').forEach(tr => tr.onclick = () => App.selectPerson(tr.dataset.id));
  }
  $('#mapYear').oninput = draw;
  App.views.mapa = { show() { draw(); } };
  App.refreshers.push(() => { if (built) draw(); });
})();
