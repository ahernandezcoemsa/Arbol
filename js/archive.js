/* Archivo: documentos incluidos, imágenes locales (en el navegador) y ADN */
(function () {
  const DOCS = [
    ['Fortsetzung 1 · Gen. IX: hijos de Rudolf y Dora Gerdes', 'img/doc_p1.jpg'],
    ['Fortsetzung 2 · Wolfgang, Jobst-Lothar, Carl Alfred, Hugo', 'img/doc_p2.jpg'],
    ['Fortsetzung 3 · Hermann, Edmund y Nikolaus', 'img/doc_p3.jpg'],
    ['Fortsetzung 4 · Daniela, Wolfgang, Jobst-Lothar', 'img/doc_p4.jpg'],
    ['Fortsetzung 5 · Generaciones XI a XIV', 'img/doc_p5.jpg'],
    ['Stammtafel de la familia Gerdes', 'img/doc_p6.jpg']
  ];
  $('#docThumbs').innerHTML = DOCS.map(([t, u], i) => `<div class="thumb" data-u="${u}" data-t="${esc(t)}"><img loading="lazy" src="${u}" alt="${esc(t)}"><div title="${esc(t)}">${esc(t)}</div></div>`).join('');
  const ORG = Array.from({ length: 13 }, (_, i) => ['Organigrama 2022 · página ' + (i + 1) + ' de 13', 'img/org_p' + (i + 1) + '.jpg']);
  $('#orgThumbs').innerHTML = ORG.map(([t, u]) => `<div class="thumb" data-u="${u}" data-t="${esc(t)}"><img loading="lazy" src="${u}" alt="${esc(t)}"><div>${esc(t)}</div></div>`).join('');
  $('#orgThumbs').onclick = e => { const t = e.target.closest('.thumb'); if (t) lightbox(t.dataset.u, t.dataset.t); };
  function lightbox(u, t) { $('#lbImg').src = u; $('#lbCap').textContent = t; $('#lightbox').classList.add('on'); }
  $('#lbClose').onclick = () => $('#lightbox').classList.remove('on');
  $('#lightbox').onclick = e => { if (e.target.id === 'lightbox') $('#lightbox').classList.remove('on'); };
  document.addEventListener('keydown', e => { if (e.key === 'Escape') $('#lightbox').classList.remove('on'); });
  $('#docThumbs').onclick = e => { const t = e.target.closest('.thumb'); if (t) lightbox(t.dataset.u, t.dataset.t); };

  /* ---- imágenes locales ---- */
  const L = { items: [] };
  const DB = 'vdm-imgs';
  function idb() {
    return new Promise((res, rej) => { try { const r = indexedDB.open(DB, 1); r.onupgradeneeded = () => r.result.createObjectStore('f', { keyPath: 'path' }); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); } catch (e) { rej(e); } });
  }
  async function idbPut(rec) { try { const d = await idb(); d.transaction('f', 'readwrite').objectStore('f').put(rec); } catch (e) { } }
  async function idbAll() { try { const d = await idb(); return await new Promise(res => { const q = d.transaction('f').objectStore('f').getAll(); q.onsuccess = () => res(q.result); q.onerror = () => res([]); }); } catch (e) { return []; } }
  async function idbClear() { try { const d = await idb(); d.transaction('f', 'readwrite').objectStore('f').clear(); } catch (e) { } }

  async function shrink(file) {
    try {
      const bmp = await createImageBitmap(file);
      const k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
      const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
      c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
      return await new Promise(r => c.toBlob(r, 'image/jpeg', .85));
    } catch (e) { return file; }
  }
  function addItem(rec) {
    const old = L.items.find(i => i.path === rec.path); if (old) URL.revokeObjectURL(old.url);
    L.items = L.items.filter(i => i.path !== rec.path);
    L.items.push({ ...rec, url: URL.createObjectURL(rec.blob) });
  }
  async function ingest(files) {
    const imgs = [...files].filter(f => /^image\//.test(f.type) || /\.(jpe?g|png|gif|webp|bmp)$/i.test(f.name));
    const msg = $('#imgMsg'); let n = 0;
    for (const f of imgs) {
      const path = f.webkitRelativePath || f.name;
      const folder = path.includes('/') ? path.split('/').slice(0, -1).join('/') : '(sueltas)';
      const blob = await shrink(f);
      const rec = { path, name: f.name, folder, blob };
      addItem(rec); idbPut(rec);
      if (++n % 5 === 0) { msg.textContent = `Procesando ${n} de ${imgs.length}…`; }
    }
    msg.textContent = `${imgs.length} imagen(es) cargadas.` + (files.length - imgs.length ? ` Se omitieron ${files.length - imgs.length} archivos que no son imágenes (Word/PDF no se leen aquí).` : '');
    drawImgs(); App.refreshers.forEach(f => f());
  }
  function drawImgs() {
    const folders = [...new Set(L.items.map(i => i.folder))].sort();
    const cur = $('#imgFolder').value;
    $('#imgFolder').innerHTML = '<option value="">Todas las carpetas (' + L.items.length + ')</option>' + folders.map(f => `<option ${f === cur ? 'selected' : ''}>${esc(f)}</option>`).join('');
    const q = norm($('#imgQ').value); const fo = $('#imgFolder').value;
    const list = L.items.filter(i => (!fo || i.folder === fo) && (!q || norm(i.path).includes(q))).sort((a, b) => a.path.localeCompare(b.path, 'es', { numeric: true }));
    $('#imgThumbs').innerHTML = list.length ? list.map(i => `<div class="thumb" data-u="${i.url}" data-t="${esc(i.path)}"><img loading="lazy" src="${i.url}" alt="${esc(i.name)}"><div title="${esc(i.path)}">${esc(i.name)}</div></div>`).join('') : '<p class="mute small">Aún no hay imágenes cargadas.</p>';
  }
  $('#imgThumbs').onclick = e => { const t = e.target.closest('.thumb'); if (t) lightbox(t.dataset.u, t.dataset.t); };
  $('#imgFolder').onchange = drawImgs; $('#imgQ').oninput = drawImgs;
  $('#fileDir').onchange = e => ingest(e.target.files);
  $('#fileImg').onchange = e => ingest(e.target.files);
  $('#btnClearImgs').onclick = () => { L.items.forEach(i => URL.revokeObjectURL(i.url)); L.items = []; idbClear(); drawImgs(); $('#imgMsg').textContent = 'Imágenes olvidadas.'; };
  const drop = $('#drop');
  ['dragenter', 'dragover'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.add('over'); }));
  ['dragleave', 'drop'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.remove('over'); }));
  drop.addEventListener('drop', e => { if (e.dataTransfer?.files?.length) ingest(e.dataTransfer.files); });

  App.findImagesForPage = pg => {
    if (!pg) return [];
    const k = norm(pg).replace(/\s+/g, '');
    return L.items.filter(i => norm(i.name.replace(/\.[^.]+$/, '')).replace(/\s+/g, '').startsWith(k)).map(i => i.url);
  };
  App.views.archivo = { show() { drawImgs(); } };
  (async () => { const all = await idbAll(); if (all.length) { all.forEach(addItem); $('#imgMsg').textContent = `${all.length} imágenes recordadas en este navegador.`; drawImgs(); } })();

  /* ---- ADN ---- */
  const DNA = [
    ['Europeo', 80.5, 0, '#1d4f8f'],
    ['Europeo noroccidental', 40.5, 1, '#4aa8d8'], ['Francés y alemán', 29.3, 2, '#00b4ef'], ['Escandinavo (Región Capital, Dinamarca)', 4.6, 2, '#0b7fa0'], ['Noroccidental europeo en general', 6.6, 2, '#5ac8e8'],
    ['Europeo meridional', 33.4, 1, '#2563c9'], ['Español y portugués (Castilla-La Mancha oriental +10 regiones)', 31.0, 2, '#7ab4ff'], ['Meridional europeo en general', 2.4, 2, '#1e6fd6'],
    ['Europeo oriental', 2.2, 1, '#0fb5a5'], ['Judío asquenazí', 0.7, 1, '#13857b'], ['Europeo en general', 3.7, 1, '#14509a'],
    ['Indígena americano', 15.4, 0, '#e5b83d'], ['Indígena americano', 15.4, 1, '#e5b83d']
  ];
  $('#dnaCard').innerHTML = `<h3>Resultado por regiones</h3>` + DNA.map(([n, v, lv, c]) => `<div class="dna-row ${lv === 2 ? 'sub' : ''}" style="${lv === 0 ? 'font-weight:600;margin-top:.8rem' : ''}"><span>${esc(n)}</span><span style="background:var(--bg2);border-radius:4px;display:block"><span class="b" style="display:block;width:${v}%;background:${c}"></span></span><b>${v.toFixed(1)} %</b></div>`).join('') +
    `<p class="small mute" style="margin-top:1rem">Esta lectura se limita a lo visible en la captura. Las regiones con fuerte componente alemán y escandinavo son coherentes con el linaje de Hamburgo; el componente ibérico e indígena americano encaja con las ramas con raíz en Perú, Chile, Argentina y México que aparecen en el Stammtafel Gerdes y la rama mexicana. Un resultado de ADN no prueba por sí solo una línea concreta del árbol.</p>`;
})();
