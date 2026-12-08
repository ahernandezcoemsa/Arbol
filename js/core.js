/* Núcleo: datos, privacidad, lugares, router */
const App = { people: [], byId: {}, kids: {}, owner: false, privacy: true, refreshers: [], views: {}, caps: {} };
const MONTHS = ['ene.', 'feb.', 'mar.', 'abr.', 'may.', 'jun.', 'jul.', 'ago.', 'sep.', 'oct.', 'nov.', 'dic.'];
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

function fmtDate(s, bapt) {
  if (!s) return '';
  const m = /^(\d{4})(?:-(\d{2}))?(?:-(\d{2}))?$/.exec(s);
  if (!m) return s;
  let out = m[1];
  if (m[2]) out = MONTHS[+m[2] - 1] + ' ' + out;
  if (m[3]) out = +m[3] + ' ' + out;
  return (bapt ? 'baut. ' : '') + out;
}

/* ---- Lugares (coordenadas aproximadas) ---- */
const PLACES = [
  ['ciudad de mexico', 'Ciudad de México', 19.43, -99.13, 'México'], ['tapachula', 'Tapachula (Chiapas)', 14.9, -92.26, 'México'],
  ['chiapas', 'Chiapas', 16.75, -93.1, 'México'], ['mexico', 'México', 19.43, -99.13, 'México'],
  ['nueva orleans', 'Nueva Orleans', 29.95, -90.07, 'EE. UU.'], ['san francisco', 'San Francisco', 37.77, -122.42, 'EE. UU.'],
  ['santos', 'Santos', -23.96, -46.33, 'Brasil'], ['brasil', 'Brasil', -14.2, -51.9, 'Brasil'],
  ['tacna', 'Tacna', -18.01, -70.25, 'Perú'], ['lima', 'Lima', -12.05, -77.04, 'Perú'], ['chiclayo', 'Chiclayo', -6.77, -79.84, 'Perú'],
  ['valparaiso', 'Valparaíso', -33.05, -71.62, 'Chile'], ['chile', 'Chile', -33.45, -70.67, 'Chile'],
  ['sudafrica', 'Sudáfrica', -26.2, 28.05, 'Sudáfrica'], ['nueva zelanda', 'Nueva Zelanda', -41.29, 174.78, 'Nueva Zelanda'],
  ['land hadeln', 'Land Hadeln', 53.65, 8.95, 'Alemania'], ['cuxhaven', 'Cuxhaven', 53.87, 8.7, 'Alemania'],
  ['endenich', 'Endenich (Bonn)', 50.73, 7.1, 'Alemania'], ['bad harzburg', 'Bad Harzburg', 51.88, 10.56, 'Alemania'],
  ['bremerhaven', 'Bremerhaven', 53.55, 8.58, 'Alemania'], ['hamburgo', 'Hamburgo', 53.55, 9.99, 'Alemania'],
  ['berlin', 'Berlín', 52.52, 13.4, 'Alemania'], ['colonia', 'Colonia', 50.94, 6.96, 'Alemania'], ['essen', 'Essen', 51.46, 7.01, 'Alemania'],
  ['munich', 'Múnich', 48.14, 11.58, 'Alemania'], ['bochum', 'Bochum', 51.48, 7.22, 'Alemania'], ['schwerin', 'Schwerin', 53.63, 11.41, 'Alemania'],
  ['alemania', 'Alemania', 51.0, 10.0, 'Alemania'], ['soldin', 'Soldin (hoy Myślibórz)', 52.92, 14.86, 'Polonia'], ['polonia', 'Polonia', 52.2, 21.0, 'Polonia'],
  ['londres', 'Londres', 51.51, -0.13, 'Reino Unido'], ['teddington', 'Teddington', 51.42, -0.33, 'Reino Unido'], ['hampton wick', 'Hampton Wick', 51.41, -0.31, 'Reino Unido'],
  ['headingley', 'Headingley', 53.82, -1.58, 'Reino Unido'], ['riga', 'Riga', 56.95, 24.1, 'Letonia'], ['san petersburgo', 'San Petersburgo', 59.93, 30.34, 'Rusia'],
  ['staroe selo', 'Staroe Selo (Járkov)', 49.99, 36.23, 'Ucrania'], ['sebastopol', 'Sebastopol', 44.62, 33.52, 'Ucrania'], ['rusia', 'Rusia', 55.75, 37.6, 'Rusia'],
  ['milan', 'Milán', 45.46, 9.19, 'Italia'], ['oslo', 'Oslo', 59.91, 10.75, 'Noruega'], ['sandefjord', 'Sandefjord', 59.13, 10.22, 'Noruega'],
  ['zurich', 'Zúrich', 47.37, 8.54, 'Suiza'], ['suiza', 'Suiza', 46.8, 8.2, 'Suiza'], ['francia', 'Francia', 46.6, 2.2, 'Francia'],
  ['alemania del sur', 'Alemania del sur', 48.5, 10.0, 'Alemania'], ['angola', 'Angola', -10.0, 14.9, 'Angola']
];
const placeCache = {};
function geo(str) {
  if (!str) return null;
  if (str in placeCache) return placeCache[str];
  const n = norm(str);
  let hit = null, at = 1e9;
  for (const p of PLACES) { const i = n.indexOf(p[0]); if (i >= 0 && (i < at || (i === at && p[0].length > hit[0].length))) { hit = p; at = i; } }
  return placeCache[str] = hit ? { name: hit[1], lat: hit[2], lon: hit[3], country: hit[4] } : null;
}

/* ---- Datos ---- */
function isLiving(p) {
  if (p.dy || /fallecid|murió|nacido muerto/i.test(p.n)) return false;
  if (p.by) return p.by >= 1925;
  return p.gen >= 9;
}
function spouseLiving(s) {
  const y = (s.b.match(/\d{4}/) || [])[0];
  if (s.d) return false;
  if (/\bex\b|\(ex\)/i.test(s.info)) return !!y && +y >= 1925;
  return y ? +y >= 1925 : false;
}
function branchOf(p) {
  if (p.tree !== 'vdm') return { gerdes: 'Gerdes', poppe: 'Poppe' }[p.tree];
  if (p.gen < 5) return 'Troncal (gen. 1-4)';
  let a = p; while (a.parent && a.gen > 8) a = App.byId[a.parent];
  if (p.gen >= 8) { let r = p; while (r.gen > 7) r = App.byId[r.parent]; if (r.name === 'Rudolf von der Meden' && r.by === 1871) { let h = p; while (h.gen > 8) h = App.byId[h.parent]; return 'Rudolf › ' + h.name.replace(' von der Meden', '') + (h.by ? ' (' + h.by + ')' : ''); } }
  let q = p; while (q.gen > 5) q = App.byId[q.parent];
  return (q.name.replace(' von der Meden', '') + (q.by ? ' (' + q.by + ')' : ''));
}
const OCC = [
  ['Cargos públicos', /senador|juez|camerarius|praeses|oberalter|aeltermann|vicec[oó]nsul|bürgerschaft|ciudadano de hamburgo|ministro|gran duque|empleado del servicio municipal|empleada del senado/i],
  ['Medicina', /m[eé]dic|medicina|cirujano|enfermero/i], ['Derecho', /derecho|abogado|jurista/i],
  ['Artes', /actor|actriz|m[uú]sic|compositor|cantante|arquitecto|director de m/i], ['Educación', /maestr|profesor|pedagog|escuela|gimnasta/i],
  ['Militar', /coronel|teniente|capit[aá]n|oficial de polic/i], ['Agro e industria', /terrateniente|agricultor|caficultor|fabricante/i],
  ['Corretaje', /corredor|makler|comisionista/i], ['Comercio', /comerciante|kaufmann|mercader|minas de oro/i]
];
function occCat(oc) { if (!oc) return null; for (const [c, re] of OCC) if (re.test(oc)) return c; return 'Otro'; }

function countryOf(p) {
  const g = geo(p.res) || geo(p.dt) || geo(p.at);
  return g ? g.country : null;
}

function enrich() {
  for (const p of App.people) { p.living = isLiving(p); p.sp.forEach(s => s.living = spouseLiving(s)); }
  for (const p of App.people) (App.kids[p.parent || 'root:' + p.tree] ||= []).push(p);
  for (const p of App.people) { p.branch = branchOf(p); p.cat = occCat(p.oc); p.country = countryOf(p); }
}
/* Vista con privacidad aplicada */
function masked(p) { return App.privacy && p.living; }
function view(p) {
  if (!masked(p)) {
    return { ...p, sp: p.sp.map(s => (App.privacy && s.living) ? { name: 'Cónyuge (vivo/a)', b: '', d: '', info: '', m: '', living: true, masked: true } : s) };
  }
  return { ...p, name: 'Persona viva', masked: true, b: '', by: null, d: '', at: '', dt: '', res: '', oc: '', cat: null, country: null, sp: [], n: '', bapt: false, pg: '' };
}
function lifeSpan(p) { // etiqueta corta
  if (p.masked) return 'privado';
  const b = p.by ? (p.approx ? '~' : '') + p.by : '?', d = p.dy || '';
  if (!p.by && !p.dy) return '';
  return `${p.bapt ? 'bt. ' : ''}${b}–${d}`;
}
function refreshAll() { App.refreshers.forEach(f => { try { f(); } catch (e) { console.error(e); } }); }

/* ---- Línea de tiempo ---- */
const TIMELINE = [
  [1251, 'Albertus dicti Mitiln reside en Leustetten, cerca de Salem (primer registro de la variante).', 0],
  [1359, 'Petermann Mitter reside en Basilea.', 0],
  [1422, 'Un Mittler, curtidor, reside en Isny.', 0],
  [1426, 'Hans Schweiher «genannt Mettel» reside en Wilmandingen, cerca de Reutlingen.', 0],
  [1654, 'Daniel von der Meden, nacido en Land Hadeln, se casa en Hamburgo con la viuda Anna Hofmann, nacida Olffsen. Es el fundador del linaje hamburgués.', 1],
  [1664, 'Muere Daniel; había sido ciudadano de Hamburgo y administrador de la Sociedad de Navegantes de Inglaterra.', 1],
  [1720, 'Jürgen von der Meden, comerciante de especias, es elegido Senador de Hamburgo tras ser Oberalter y Praeses.', 1],
  [1767, 'Daniel (1742-1803) se casa con Catharina Poppe, enlace con la familia Poppe.', 1],
  [1848, 'Marianus Wilhelm von der Meden emigra a Nueva Orleans.', 1],
  [1857, 'Nacen en Santos (Brasil) los hijos del médico Friedrich Wilhelm von der Meden.', 1],
  [1866, 'Nace en Cuxhaven Gustav von der Meden, quien será comerciante en México.', 1],
  [1890, 'Se publica <i>Hamburgische Wappen und Genealogien</i> (Lorenz-Meyer / Tesdorpf), obra de referencia del linaje.', 1],
  [1901, 'Rudolf von der Meden se casa en Hamburgo con Dora Gerdes Muñoz-Cabrera, nacida en Tacna (Perú).', 1],
  [1923, 'Hermann von der Meden se instala como comerciante en México; allí nace la rama mexicana.', 1],
  [1942, 'Wolfgang von der Meden cae en combate en Sebastopol.', 1],
  [1994, 'Se emite el certificado de la historia del apellido y del blasón (16 de febrero).', 0]
];

/* ---- Router ---- */
const VIEWS = ['inicio', 'historia', 'heraldica', 'arbol', 'analisis', 'mapa', 'archivo', 'adn', 'visitas'];
let currentView = null;
function route() {
  let h = (location.hash || '#inicio').slice(1);
  if (!VIEWS.includes(h)) h = 'inicio';
  if (h === 'visitas' && !App.owner) h = 'inicio';
  if (h === 'adn' && App.privacy) h = 'inicio';
  currentView = h;
  $$('section.view').forEach(s => s.classList.toggle('on', s.id === 'v-' + h));
  $$('#tabs a').forEach(a => a.classList.toggle('on', a.dataset.v === h));
  App.views[h]?.show?.();
  window.scrollTo(0, 0);
  App.onNavigate?.(h);
}
window.addEventListener('hashchange', route);

function renderStatic() {
  $('#timeline').innerHTML = TIMELINE.map(([y, t, f]) => `<li class="${f ? 'fam' : ''}"><b class="y">${y}</b>${t}</li>`).join('');
  const P = App.people.filter(p => p.tree === 'vdm').map(view);
  const sp = App.people.reduce((n, p) => n + p.sp.length, 0);
  const countries = new Set(P.map(p => p.country).filter(Boolean));
  const mx = App.people.filter(p => p.tree === 'vdm' && p.country === 'México').length;
  const maxGen = Math.max(...App.people.filter(p => p.tree === 'vdm').map(p => p.gen));
  const k = [[P.length, 'personas en el linaje'], [sp, 'cónyuges registrados'], [maxGen, 'generaciones (1654–hoy)'], [countries.size, 'países de residencia'], [mx, 'personas con residencia en México']];
  $('#kpisHome').innerHTML = k.map(([n, l]) => `<div class="kpi"><b>${n}</b><span>${l}</span></div>`).join('');
  $('#sizeNote').textContent = '';
}

function applyMode() {
  $('#modeBadge').textContent = App.owner ? (App.privacy ? 'Propietario · vista de visitante' : 'Propietario · datos completos') : 'Vista pública';
  $('#modeBadge').className = 'badge' + (App.owner && !App.privacy ? ' warn' : '');
  $('#modeBadge').style.cursor = App.owner ? 'pointer' : 'default';
  $('#modeBadge').title = App.owner ? 'Clic para alternar entre datos completos y vista de visitante' : 'Las personas vivas se muestran como «Persona viva»';
  $('#tabAdn').hidden = App.privacy;
  $('#tabVis').hidden = !App.owner;
  renderStatic();
  refreshAll();
  if (currentView === 'adn' && App.privacy) location.hash = '#inicio';
}
$('#modeBadge').addEventListener('click', () => { if (!App.owner) return; App.privacy = !App.privacy; applyMode(); });

/* ---- Arranque ---- */
(async function init() {
  const res = await fetch('data/people.json');
  App.people = await res.json();
  App.people.forEach(p => App.byId[p.id] = p);
  enrich();
  applyMode();
  route();
  // Capacidades de la plataforma (pueden no estar disponibles)
  try {
    if (typeof claude !== 'undefined' && claude.use) {
      const user = await claude.use('user');
      if (user) {
        App.user = user;
        App.owner = !!(await user.isOwner());
        if (App.owner) { App.privacy = false; }
        applyMode();
        if (location.hash === '#visitas' || location.hash === '#adn') route();
      }
      App.caps.downloads = await claude.use('downloads');
      App.caps.db = await claude.use('db');
      App.onCaps?.();
    }
  } catch (e) { console.warn('capabilities', e); }
})();
