/* Registro de visitas (solo con sesión iniciada y permiso de escritura) */
(function () {
  const V = { id: null, logged: false, views: {}, pending: {}, timer: null, chain: Promise.resolve(), err: null };
  const fmt = t => t ? new Date(t).toLocaleString('es-MX', { dateStyle: 'medium', timeStyle: 'short' }) : '–';
  const SEC = { inicio: 'Inicio', historia: 'Historia', heraldica: 'Heráldica', arbol: 'Árbol', analisis: 'Análisis', mapa: 'Mapa', archivo: 'Archivo', adn: 'ADN', visitas: 'Visitas' };

  async function logVisit() {
    const db = App.caps.db, user = App.user;
    if (!db || !user) return;
    try {
      const id = await user.id(); if (!id) return;
      V.id = id;
      const ref = db.doc('visits/' + id);
      const s = await ref.get(); const d = s.exists ? s.data() : {};
      const now = Date.now();
      const body = { first: d.first || now, last: now, count: (d.count || 0) + 1, views: d.views || {} };
      if (s.exists) await ref.update(body); else await ref.set(body);
      V.views = body.views; V.logged = true;
      $('#sizeNote').textContent = ' Esta página registra tu visita (identificador, fecha y secciones abiertas) para el propietario.';
      if (V.pending[currentView] === undefined && currentView) V.pending[currentView] = 1;
      schedule();
    } catch (e) { V.err = (e && (e.code || e.message)) || String(e); }
  }
  function schedule() { clearTimeout(V.timer); V.timer = setTimeout(flush, 6000); }
  function flush() {
    if (!V.logged || !Object.keys(V.pending).length) return;
    const add = V.pending; V.pending = {};
    const views = { ...V.views }; for (const k in add) views[k] = (views[k] || 0) + add[k];
    V.chain = V.chain.then(async () => {
      try { await App.caps.db.doc('visits/' + V.id).update({ views, last: Date.now() }); V.views = views; }
      catch (e) { for (const k in add) V.pending[k] = (V.pending[k] || 0) + add[k]; }
    });
  }
  const prevNav = App.onNavigate;
  App.onNavigate = h => { V.pending[h] = (V.pending[h] || 0) + 1; if (V.logged) schedule(); };
  App.onCaps = () => { logVisit(); if (currentView === 'visitas') show(); };
  document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); });

  async function show() {
    const box = $('#visitsBox');
    if (!App.owner) { box.innerHTML = '<p class="mute">Solo el propietario puede ver este panel.</p>'; return; }
    if (!App.caps.db || !App.user) {
      box.innerHTML = `<div class="note">El registro de visitas necesita que la página esté publicada con base de datos y que se abra con sesión iniciada. Aquí no está disponible (por ejemplo, en una vista previa). Abre la página desde su enlace en claude.ai.</div>`; return;
    }
    box.innerHTML = '<p class="mute">Cargando visitas…</p>';
    try {
      const snap = await App.caps.db.collection('visits').get();
      const rows = snap.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => (b.last || 0) - (a.last || 0));
      const ids = rows.map(r => r.id);
      let prof = {}; try { prof = await App.user.profiles(ids); } catch (e) { }
      const total = rows.reduce((s, r) => s + (r.count || 0), 0);
      const week = rows.filter(r => r.last > Date.now() - 7 * 864e5).length;
      const secTot = {}; rows.forEach(r => Object.entries(r.views || {}).forEach(([k, n]) => secTot[k] = (secTot[k] || 0) + n));
      const topSec = Object.entries(secTot).sort((a, b) => b[1] - a[1]);
      box.innerHTML = `<div class="kpis"><div class="kpi"><b>${rows.length}</b><span>visitantes identificados</span></div><div class="kpi"><b>${total}</b><span>visitas en total</span></div><div class="kpi"><b>${week}</b><span>activos en 7 días</span></div><div class="kpi"><b>${topSec[0] ? esc(SEC[topSec[0][0]] || topSec[0][0]) : '–'}</b><span>sección más vista</span></div></div>
        ${rows.length ? `<div class="tbl"><table class="vtable"><thead><tr><th>Visitante</th><th>Visitas</th><th>Primera</th><th>Última</th><th>Secciones más vistas</th></tr></thead><tbody>${rows.map(r => {
        const nm = (prof[r.id]?.name) || ('Visitante ' + r.id.slice(0, 6)); const mine = r.id === V.id;
        const top = Object.entries(r.views || {}).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, n]) => `${esc(SEC[k] || k)} (${n})`).join(', ');
        return `<tr><td>${esc(nm)}${mine ? ' <span class="badge">tú</span>' : ''}</td><td>${r.count || 0}</td><td>${esc(fmt(r.first))}</td><td>${esc(fmt(r.last))}</td><td class="small">${top || '–'}</td></tr>`;
      }).join('')}</tbody></table></div>` : '<p class="mute">Todavía no hay visitas registradas.</p>'}
        <div class="note">Se registran las personas que abren la página con sesión iniciada y permiso para escribir (colaborador o superior). Quien tenga solo acceso de lectura, o abra el enlace sin sesión, no queda en este registro. En el menú Compartir de claude.ai, el propietario también puede ver quién abrió la página dentro de su organización.${V.err ? '<br>Aviso al registrar tu propia visita: ' + esc(V.err) : ''}</div>`;
    } catch (e) {
      box.innerHTML = `<div class="note">No se pudo leer el registro (${esc((e && (e.code || e.message)) || e)}).</div>`;
    }
  }
  App.views.visitas = { show };
})();
