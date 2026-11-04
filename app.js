/* Mis finanzas — app local, sin servidor. Los datos viven solo en este navegador (IndexedDB). */
(() => {
'use strict';

/* ───────────── utilidades ───────────── */
const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = (n) => String(n).padStart(2, '0');
const DIAS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
const DIAS_LARGOS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const MESES_LARGOS = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];

const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parse = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d, 12); };
const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return iso(d); };
const weekStart = (s) => { const d = parse(s); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return iso(d); };
const monthStart = (s) => s.slice(0, 8) + '01';
const monthEnd = (s) => { const d = parse(s); return iso(new Date(d.getFullYear(), d.getMonth() + 1, 0, 12)); };
const addMonths = (key, n) => { const [y, m] = key.split('-').map(Number); const d = new Date(y, m - 1 + n, 1, 12); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`; };
const today = () => iso(new Date());
const fmt = (c) => (c / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const soles = (c) => 'S/ ' + fmt(c);
const fmtB = (c) => (c % 100 === 0 ? String(c / 100) : fmt(c));
const rangeLabel = (a, b) => {
  const x = parse(a), y = parse(b);
  return x.getMonth() === y.getMonth() ? `${x.getDate()}–${y.getDate()} ${MESES[y.getMonth()]}` : `${x.getDate()} ${MESES[x.getMonth()]}–${y.getDate()} ${MESES[y.getMonth()]}`;
};
const shortDate = (s) => { const d = parse(s); return `${d.getDate()} ${MESES[d.getMonth()]}`; };
const dateLabel = (s) => {
  const t = today();
  if (s === t) return 'Hoy, ' + shortDate(s);
  if (s === addDays(t, -1)) return 'Ayer, ' + shortDate(s);
  return `${DIAS[parse(s).getDay()]} ${shortDate(s)}`;
};
const parseCents = (str) => {
  const n = parseFloat(String(str).replace(/,/g, '').replace(/[^\d.\-]/g, ''));
  return Number.isFinite(n) ? Math.round(n * 100) : null;
};
const hexRgba = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; };

/* ───────────── datos iniciales ───────────── */
const SCHEMA = 2;

// Actualiza un estado guardado SIN borrar ni reemplazar nada: solo rellena lo que falte.
function migrate(st) {
  const d = defaults();
  st.settings = Object.assign({}, d.settings, st.settings || {});
  ['weeklyBudgets', 'monthlyBudgets'].forEach((k) => { if (!Array.isArray(st.settings[k]) || !st.settings[k].length) st.settings[k] = d.settings[k]; });
  if (!Array.isArray(st.categories) || !st.categories.length) st.categories = d.categories;
  st.categories.forEach((c) => {
    if (!Array.isArray(c.subs)) c.subs = [];
    if (!c.emoji) c.emoji = '🏷️';
    if (!c.color) c.color = '#22D3EE';
    if (c.budget !== 'w' && c.budget !== 'm') c.budget = 'w';
  });
  if (!Array.isArray(st.movements)) st.movements = [];
  const maxId = st.movements.reduce((a, m) => Math.max(a, Number(m.id) || 0), 0);
  st.nextId = Math.max(Number(st.nextId) || 1, maxId + 1);
  st.v = SCHEMA;
  return st;
}
const PALETA = ['#22D3EE', '#A78BFA', '#F472B6', '#60A5FA', '#FB923C', '#2DD4BF', '#A3E635', '#E879F9', '#94A3B8'];

function defaults() {
  const C = (id, name, emoji, color, budget, subs) => ({ id, name, emoji, color, budget, subs });
  return {
    v: 2,
    nextId: 1,
    settings: {
      openingBalance: 843581,
      openingDate: '2026-10-19',
      greenMax: 80,
      amberMax: 100,
      weeklyBudgets: [{ from: '0000-01-01', c: 12500 }],
      monthlyBudgets: [{ from: '0000-01-01', c: 33000 }]
    },
    categories: [
      C('alim', 'Alimentación', '🍽️', '#A78BFA', 'w', ['Café y cafeterías', 'Snacks y piqueos', 'Bebidas energéticas', 'Almuerzos fuera', 'Cenas fuera', 'Delivery', 'Supermercado y alimentos', 'Comidas en el trabajo']),
      C('pareja', 'Pareja', '❤️', '#22D3EE', 'w', ['Citas y restaurantes', 'Cafés y postres', 'Cine y entretenimiento', 'Regalos para Gaby', 'Detalles y sorpresas', 'Paseos y actividades', 'Aniversarios y ocasiones especiales']),
      C('social', 'Social', '🍻', '#F472B6', 'w', ['Salidas con amigos', 'Reuniones con excompañeros de trabajo', 'Discotecas y bares', 'Salidas familiares', 'Piqueos compartidos']),
      C('transp', 'Transporte', '🚕', '#60A5FA', 'w', ['Transporte público', 'Taxi y aplicaciones', 'Movilidad al trabajo', 'Movilidad por salidas', 'Otros transportes']),
      C('eventos', 'Eventos', '🎉', '#FB923C', 'w', ['Halloween y disfraces', 'Cumpleaños y regalos', 'Celebraciones', 'Viajes y paseos especiales', 'Entradas a eventos', 'Eventos y fiestas', 'Otros eventos']),
      C('compras', 'Compras', '🛍️', '#A3E635', 'm', ['Ropa', 'Zapatillas y calzado', 'Mochilas y bolsos', 'Accesorios', 'Cuidado personal', 'Tecnología y accesorios', 'Otros artículos personales']),
      C('gym', 'Gimnasio', '💪', '#2DD4BF', 'm', ['Membresía del gimnasio', 'Proteína y suplementos', 'Implementos de entrenamiento', 'Ropa deportiva', 'Otros gastos deportivos']),
      C('subs', 'Suscripciones', '📺', '#818CF8', 'm', ['Streaming', 'Aplicaciones y software', 'Almacenamiento digital', 'Telefonía móvil', 'Otros servicios recurrentes']),
      C('salud', 'Salud', '🩺', '#38BDF8', 'm', ['Consultas médicas', 'Medicamentos', 'Odontología', 'Exámenes', 'Higiene']),
      C('edu', 'Educación', '📚', '#E879F9', 'm', ['Cursos', 'Certificaciones', 'Libros y materiales', 'Herramientas profesionales', 'Otros gastos de aprendizaje']),
      C('hogar', 'Hogar', '🏠', '#C4B5FD', 'm', ['Aporte al hogar', 'Servicios', 'Artículos para el hogar', 'Mantenimiento', 'Otros compromisos']),
      C('fin', 'Finanzas', '💳', '#94A3B8', 'm', ['Comisiones bancarias', 'Intereses', 'Impuestos', 'Donaciones', 'Otros gastos financieros'])
    ],
    movements: []
  };
}

/* ───────────── almacenamiento ───────────── */
const Store = {
  mode: 'idb', db: null, failed: false,
  _open() {
    return new Promise((res, rej) => {
      if (!window.indexedDB) return rej(new Error('sin IndexedDB'));
      const r = indexedDB.open('finanzas-personales', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('kv');
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
      r.onblocked = () => rej(new Error('bloqueado'));
    });
  },
  async load() {
    try {
      this.db = await this._open();
      return await new Promise((res, rej) => {
        const q = this.db.transaction('kv').objectStore('kv').get('state');
        q.onsuccess = () => res(q.result || null);
        q.onerror = () => rej(q.error);
      });
    } catch (e) {
      try { this.mode = 'ls'; const s = localStorage.getItem('finanzas-state'); return s ? JSON.parse(s) : null; }
      catch (_) { this.mode = 'mem'; return null; }
    }
  },
  // Copia de seguridad interna: se escribe una sola vez por nombre y nunca se sobrescribe.
  async backupOnce(name, state) {
    if (this.mode !== 'idb' || !this.db) return false;
    try {
      return await new Promise((res) => {
        const tx = this.db.transaction('kv', 'readwrite'), os = tx.objectStore('kv');
        const g = os.get(name);
        g.onsuccess = () => { if (g.result == null) os.put(JSON.parse(JSON.stringify(state)), name); };
        tx.oncomplete = () => res(true);
        tx.onerror = tx.onabort = () => res(false);
      });
    } catch (e) { return false; }
  },
  save(state) {
    const snap = JSON.parse(JSON.stringify(state));
    if (this.mode === 'idb') {
      return new Promise((res) => {
        try {
          const tx = this.db.transaction('kv', 'readwrite');
          tx.objectStore('kv').put(snap, 'state');
          tx.oncomplete = () => { this.failed = false; res(true); };
          tx.onerror = tx.onabort = () => { this.failed = true; res(false); };
        } catch (e) { this.failed = true; res(false); }
      });
    }
    if (this.mode === 'ls') {
      try { localStorage.setItem('finanzas-state', JSON.stringify(snap)); this.failed = false; return Promise.resolve(true); }
      catch (e) { this.failed = true; return Promise.resolve(false); }
    }
    this.failed = true;
    return Promise.resolve(false);
  }
};

/* ───────────── estado ───────────── */
const S = {
  state: null,
  ui: { tab: 'home', donut: 'week', homeOpen: null, calMonth: null, calDay: null, ch: { month: null, scope: 'all', cat: null }, hist: { month: 'cur', cat: '', sub: '', from: null, to: null }, sheet: null, dialog: null, persisted: null }
};

function commit(render = true) {
  Store.save(S.state).then(() => { if (Store.failed) renderBanner(); });
  if (render) renderAll();
}

/* ───────────── cálculos ───────────── */
const cats = () => S.state.categories;
const catById = (id) => cats().find((c) => c.id === id);
const OTHER = { name: 'Sin categoría', emoji: '❓', color: '#94A3B8', budget: 'w', subs: [] };

function budgetAt(kind, periodStart) {
  const list = kind === 'w' ? S.state.settings.weeklyBudgets : S.state.settings.monthlyBudgets;
  let c = list[0].c;
  for (const b of list) if (b.from <= periodStart) c = b.c;
  return c;
}
function setBudget(kind, c) {
  const key = kind === 'w' ? 'weeklyBudgets' : 'monthlyBudgets';
  const from = kind === 'w' ? weekStart(today()) : monthStart(today());
  const list = S.state.settings[key].filter((b) => b.from !== from);
  list.push({ from, c });
  list.sort((a, b) => (a.from < b.from ? -1 : 1));
  S.state.settings[key] = list;
}
function sumRange(type, from, to, budget) {
  let t = 0;
  for (const m of S.state.movements) {
    if (m.type !== type || m.date < from || m.date > to) continue;
    if (budget && m.budget !== budget) continue;
    t += m.c;
  }
  return t;
}
const weekSpent = (ws) => sumRange('expense', ws, addDays(ws, 6), 'w');
const monthSpent = (key) => sumRange('expense', key + '-01', monthEnd(key + '-01'), 'm');

function level(spent, budget) {
  const { greenMax, amberMax } = S.state.settings;
  if (budget <= 0) return spent > 0 ? 'red' : 'green';
  if (spent * 100 <= greenMax * budget) return 'green';
  if (spent * 100 <= amberMax * budget) return 'amber';
  return 'red';
}
const COLOR = { green: '#34D399', amber: '#FBBF24', red: '#F87171' };
const pct = (spent, budget) => (budget > 0 ? Math.round((spent * 100) / budget) : spent > 0 ? 999 : 0);

function available() {
  const { openingBalance, openingDate } = S.state.settings;
  const t = today();
  let v = openingBalance;
  for (const m of S.state.movements) {
    if (m.date < openingDate || m.date > t) continue;
    if (m.type === 'income') v += m.c; else v -= m.c;
  }
  return v;
}
function categoryTotals(from, to, budget) {
  const map = new Map();
  for (const m of S.state.movements) {
    if (m.type !== 'expense' || m.date < from || m.date > to) continue;
    if (budget && m.budget !== budget) continue;
    map.set(m.cat, (map.get(m.cat) || 0) + m.c);
  }
  return [...map.entries()].map(([id, c]) => ({ id, c, cat: catById(id) || OTHER })).sort((a, b) => b.c - a.c);
}
function dayTotals(key) {
  const out = {};
  const from = key + '-01', to = monthEnd(from);
  for (const m of S.state.movements) {
    if (m.type !== 'expense' || m.date < from || m.date > to) continue;
    out[m.date] = (out[m.date] || 0) + m.c;
  }
  return out;
}

/* ───────────── plantillas ───────────── */
const ICON = {
  home: '<path d="M3 11.5 12 4l9 7.5"/><path d="M5.5 10v9.5h13V10"/>',
  cal: '<rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  chart: '<path d="M5 20V11M12 20V5M19 20v-7"/>',
  list: '<path d="M4 6h16M4 12h16M4 18h10"/>',
  set: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
  left: '<path d="M15 5l-7 7 7 7"/>',
  right: '<path d="M9 5l7 7-7 7"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  back: '<path d="M9 5h10a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H9l-6-7z"/><path d="m12.5 9.5 5 5M17.5 9.5l-5 5"/>',
  chev: '<path d="M9 5l7 7-7 7"/>'
};
const svg = (name, size = 22, sw = 1.8) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[name]}</svg>`;

const TABS = [['home', 'Inicio', 'home'], ['cal', 'Calendario', 'cal'], ['charts', 'Gráficos', 'chart'], ['hist', 'Historial', 'list'], ['set', 'Ajustes', 'set']];

function renderNav() {
  $('#nav').innerHTML = TABS.map(([id, label, ic]) =>
    `<button type="button" data-act="tab" data-tab="${id}" class="${S.ui.tab === id ? 'on' : ''}" aria-label="${label}" ${S.ui.tab === id ? 'aria-current="page"' : ''}>${svg(ic)}${label}</button>`).join('');
  $('#fab').hidden = S.ui.tab === 'home' || S.ui.tab === 'set';
}

function renderBanner() {
  if (!Store.failed) return;
  const v = $('#view');
  if (v && !v.querySelector('.warn')) v.insertAdjacentHTML('afterbegin', '<div class="warn">No se pudo guardar en este navegador. Si estás en modo privado, abre la app en una pestaña normal o instálala en la pantalla de inicio.</div>');
}

/* ── Inicio ── */
function donutSvg(items, total, center) {
  const R = 52, C = 2 * Math.PI * R;
  let off = 0;
  const segs = total > 0 ? items.map((it) => {
    const len = (it.c / total) * C, gap = items.length > 1 ? 2 : 0;
    const s = `<circle cx="64" cy="64" r="${R}" stroke="${it.color}" stroke-dasharray="${Math.max(len - gap, 0.01).toFixed(2)} ${C.toFixed(2)}" stroke-dashoffset="${(-off).toFixed(2)}"/>`;
    off += len; return s;
  }).join('') : '';
  return `<svg width="128" height="128" viewBox="0 0 128 128" role="img" aria-label="Gasto por categoría">
    <circle cx="64" cy="64" r="${R}" fill="none" stroke="#1F2A3A" stroke-width="14"/>
    <g transform="rotate(-90 64 64)" fill="none" stroke-width="14">${segs}</g>
    <text x="64" y="64" text-anchor="middle" fill="#E6EDF6" font-family="var(--head)" font-size="${center.length > 9 ? 14 : 16}" font-weight="700">${esc(center)}</text>
    <text x="64" y="82" text-anchor="middle" fill="#8A99AD" font-size="11">${S.ui.donut === 'week' ? 'esta semana' : 'este mes'}</text></svg>`;
}

function homeDetail(open, byCat, otrosIds, range) {
  if (!open) return '';
  if (open === '__otros') {
    const rows = otrosIds.map((id) => {
      const c = catById(id) || OTHER, e = byCat.get(id);
      return `<button type="button" class="drow" data-act="home-open" data-cat="${esc(id)}"><span class="dot" style="background:${c.color}"></span><span class="nm">${esc(c.emoji)} ${esc(c.name)}</span><span class="am">${fmt(e.c)}</span></button>`;
    }).join('');
    return `<div class="detail"><div class="dtitle"><b>Otras categorías</b></div>${rows}</div>`;
  }
  const e = byCat.get(open);
  if (!e) return '';
  const c = catById(open) || OTHER;
  const rows = subBreakdown(e, c.color).map((s) => `<div class="drow"><span class="dot" style="background:${s.color}"></span><span class="nm">${esc(s.name)}</span><span class="mb"><i style="width:${Math.max(4, Math.round((s.c * 100) / e.c))}%;background:${s.color}"></i></span><span class="am">${fmt(s.c)}</span></div>`).join('');
  return `<div class="detail"><div class="dtitle"><b>${esc(c.emoji)} ${esc(c.name)}</b><span class="muted">${soles(e.c)}</span></div>${rows}
    <button type="button" class="linkbtn" style="margin-top:6px" data-act="goto-hist" data-cat="${esc(open)}" data-sub="" data-from="${range[0]}" data-to="${range[1]}">Ver movimientos <b>›</b></button></div>`;
}

function renderHome() {
  const t = today(), ws = weekStart(t), key = t.slice(0, 7);
  const wBud = budgetAt('w', ws), wSp = weekSpent(ws), wLv = level(wSp, wBud);
  const mBud = budgetAt('m', monthStart(t)), mSp = monthSpent(key), mLv = level(mSp, mBud);
  const left = 7 - ((parse(t).getDay() + 6) % 7);
  const pws = addDays(ws, -7), pBud = budgetAt('w', pws), pSp = weekSpent(pws), pLv = level(pSp, pBud);
  const g = S.state.settings.greenMax;
  const d = parse(t);

  const week = S.ui.donut === 'week';
  const range = week ? [ws, addDays(ws, 6)] : [monthStart(t), monthEnd(t)];
  // Semana: solo lo que cuenta en el presupuesto semanal (así el círculo explica el %). Mes: todos los gastos del mes.
  const byCat = expTotals(range[0], range[1], week ? 'w' : 'all');
  const tot = [...byCat.entries()].map(([id, e]) => ({ id, c: e.c, cat: catById(id) || OTHER })).sort((a, b) => b.c - a.c);
  const total = tot.reduce((a, x) => a + x.c, 0);
  const items = tot.slice(0, 4).map((x) => ({ id: x.id, c: x.c, color: x.cat.color, name: `${x.cat.emoji} ${x.cat.name}` }));
  const otrosIds = tot.slice(4).map((x) => x.id);
  const rest = tot.slice(4).reduce((a, x) => a + x.c, 0);
  if (rest > 0) items.push({ id: '__otros', c: rest, color: '#64748B', name: 'Otros' });

  let open = S.ui.homeOpen;
  if (open && !(open === '__otros' ? otrosIds.length : byCat.has(open))) open = null;
  const legend = items.length
    ? items.map((it) => {
      const on = open === it.id || (it.id === '__otros' && open && otrosIds.includes(open));
      return `<button type="button" data-act="home-open" data-cat="${esc(it.id)}" class="${on ? 'on' : ''}" aria-expanded="${on ? 'true' : 'false'}"><span class="dot" style="background:${it.color}"></span><span class="nm">${esc(it.name)}</span><span class="am">${fmt(it.c)}</span></button>`;
    }).join('')
    : '<div class="empty">Aún no hay gastos en este periodo.</div>';

  return `
  <div class="top"><div><div class="mono">${DIAS_LARGOS[d.getDay()].slice(0, 3)} ${d.getDate()} ${MESES[d.getMonth()]} ${d.getFullYear()}</div><h1>Resumen</h1></div>
    <div class="avail"><span class="mono">Disponible</span><b>${soles(available())}</b></div></div>
  <div class="pair">
    <div class="card kpi wide"><div class="mono">Esta semana</div>
      <div class="big" style="color:${COLOR[wLv]}">${pct(wSp, wBud)}%</div>
      <div class="bar"><i style="width:${Math.min(100, wBud ? (wSp * 100) / wBud : 100)}%;background:${COLOR[wLv]}"></i><u style="left:${g}%"></u></div>
      <div><b>${soles(wSp)}</b><small>de S/ ${fmtB(wBud)} · ${left === 1 ? 'queda 1 día' : `quedan ${left} días`}</small></div></div>
    <div class="card kpi"><div class="mono">Mes</div>
      <div class="big" style="color:${COLOR[mLv]}">${pct(mSp, mBud)}%</div>
      <div class="bar"><i style="width:${Math.min(100, mBud ? (mSp * 100) / mBud : 100)}%;background:${COLOR[mLv]}"></i><u style="left:${g}%"></u></div>
      <div><b>${soles(mSp)}</b><small>de S/ ${fmtB(mBud)}</small></div></div>
  </div>
  <div class="prev"><div><b class="lbl2" style="font-weight:600">Semana pasada</b> <span class="lbl2">${rangeLabel(pws, addDays(pws, 6))}</span></div>
    <div class="row gap10"><div class="mini"><i style="width:${Math.min(100, pBud ? (pSp * 100) / pBud : 100)}%;background:${COLOR[pLv]}"></i></div><b>${soles(pSp)}</b><b style="color:${COLOR[pLv]}">${pct(pSp, pBud)}%</b></div></div>
  <div class="card">
    <div class="row between"><h2>En qué gastaste</h2>
      <div class="seg" role="group" aria-label="Periodo"><button type="button" data-act="donut" data-v="week" class="${week ? 'on' : ''}">Semana</button><button type="button" data-act="donut" data-v="month" class="${!week ? 'on' : ''}">Mes</button></div></div>
    <div class="donut-row">${donutSvg(items, total, soles(total))}<div class="legend">${legend}</div></div>
    ${items.length ? `<div class="hint">Toca una categoría para ver sus subcategorías</div>` : ''}
    ${homeDetail(open, byCat, otrosIds, range)}
  </div>
  <button type="button" class="cta" data-act="add">${svg('plus', 20, 2.4)}Gasto</button>`;
}

/* ── Calendario ── */
function renderCal() {
  const t = today();
  const key = S.ui.calMonth || t.slice(0, 7);
  const first = key + '-01', last = monthEnd(first);
  const totals = dayTotals(key);
  const maxV = Math.max(0, ...Object.values(totals));
  const sel = S.ui.calDay && S.ui.calDay.slice(0, 7) === key ? S.ui.calDay : (t.slice(0, 7) === key ? t : first);
  const start = weekStart(first), end = addDays(weekStart(last), 6);
  let cells = '';
  for (let d = start; d <= end; d = addDays(d, 1)) {
    const inM = d >= first && d <= last;
    if (!inM) { cells += `<div class="day out" aria-hidden="true"><span class="n">${parse(d).getDate()}</span></div>`; continue; }
    const v = totals[d] || 0;
    const cls = ['day', d > t ? 'fut' : '', d === t ? 'today' : '', v > 0 && v === maxV ? 'max' : '', d === sel ? 'picked' : ''].join(' ');
    const amt = v ? (v >= 1000000 ? Math.round(v / 100000) / 10 + 'k' : v >= 100000 ? Math.round(v / 100) : fmt(v)) : '';
    cells += `<button type="button" class="${cls}" data-act="day" data-date="${d}" aria-label="${parse(d).getDate()} de ${MESES_LARGOS[parse(d).getMonth()].toLowerCase()}${v ? ', gastaste ' + soles(v) : ''}"><span class="n">${parse(d).getDate()}</span>${v ? `<span class="a">${amt}</span>` : ''}</button>`;
  }
  const [y, m] = key.split('-').map(Number);
  const dayMov = S.state.movements.filter((x) => x.date === sel).sort((a, b) => b.id - a.id);
  const dayExp = dayMov.filter((x) => x.type === 'expense').reduce((a, x) => a + x.c, 0);
  const sd = parse(sel);
  return `
  <div class="calhead">
    <button type="button" class="iconbtn" data-act="cal-nav" data-n="-1" aria-label="Mes anterior">${svg('left', 20, 2)}</button>
    <div class="calttl"><h1>${MESES_LARGOS[m - 1]} ${y}</h1>
      <button type="button" class="pill" data-act="cal-today">Ir a hoy</button>
      <input class="monthpick" type="month" value="${key}" data-bind="calmonth" aria-label="Elegir mes y año"></div>
    <button type="button" class="iconbtn" data-act="cal-nav" data-n="1" aria-label="Mes siguiente">${svg('right', 20, 2)}</button>
  </div>
  <div class="dow"><span>L</span><span>M</span><span>M</span><span>J</span><span>V</span><span>S</span><span>D</span></div>
  <div class="grid">${cells}</div>
  <div class="legend2"><span><b>12.50</b> gasto del día</span><span><i></i>día de mayor gasto</span></div>
  <div class="card daypanel">
    <div class="row between"><div class="mono">${DIAS_LARGOS[sd.getDay()]} ${sd.getDate()}${sel === t ? ' · Hoy' : ''}</div><div class="daytotal">${soles(dayExp)}</div></div>
    ${dayMov.length ? dayMov.map((m) => mvRow(m)).join('') : '<div class="empty" style="padding:6px">Sin movimientos este día.</div>'}
    <button type="button" class="btn-o" data-act="add" data-date="${sel}">${svg('plus', 18, 2.2)}Agregar a este día</button>
  </div>`;
}

function mvRow(m, showDate) {
  let ic = '💰', name = 'Ingreso', color = '#34D399', sub = m.note || '', cls = 'inc', sign = '+';
  if (m.type === 'expense') {
    const c = catById(m.cat) || OTHER;
    ic = c.emoji; name = c.name; color = c.color; cls = ''; sign = '';
    sub = [m.sub, m.note].filter(Boolean).join(' · ');
  } else if (m.type === 'saving') { ic = '🏦'; name = 'Aporte a ahorro'; color = '#22D3EE'; cls = 'sav'; sign = '→ '; }
  const bud = m.type === 'expense' ? (m.budget === 'm' ? 'Mensual' : 'Semanal') : '';
  return `<button type="button" class="mv" data-act="edit" data-id="${m.id}" aria-label="Editar ${esc(name)} ${fmt(m.c)} soles">
    <span class="ic" style="background:${hexRgba(color, 0.12)};border-color:${hexRgba(color, 0.35)}">${ic}</span>
    <span class="tx"><b>${esc(name)}</b><small>${esc([showDate ? shortDate(m.date) : '', sub, bud].filter(Boolean).join(' · '))}</small></span>
    <span class="am ${cls}">${sign}${fmt(m.c)}</span></button>`;
}

/* ── Gráficos ── */
function hexToHsl(hex) {
  const n = parseInt(hex.slice(1), 16);
  const r = ((n >> 16) & 255) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
  let h = 0, s = 0;
  const l = (mx + mn) / 2;
  if (mx !== mn) {
    const d = mx - mn;
    s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
    if (mx === r) h = (g - b) / d + (g < b ? 6 : 0);
    else if (mx === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
  }
  return [Math.round(h), Math.round(s * 100), Math.round(l * 100)];
}
function shade(hex, i, n) {
  const [h, s] = hexToHsl(hex);
  const t = n <= 1 ? 0 : i / (n - 1);
  return `hsl(${h} ${s}% ${Math.round(70 - t * 38)}%)`;
}
function subBreakdown(entry, color) {
  const arr = [...entry.subs.entries()].map(([k, c]) => ({ name: k || 'Sin subcategoría', key: k || '__none', c })).sort((a, b) => b.c - a.c);
  return arr.map((x, i) => ({ ...x, color: shade(color, i, arr.length) }));
}
// Gastos agrupados por categoría y subcategoría. scope: 'all' | 'w' | 'm' (presupuesto).
function expTotals(from, to, scope) {
  const byCat = new Map();
  for (const m of S.state.movements) {
    if (m.type !== 'expense' || m.date < from || m.date > to) continue;
    if (scope && scope !== 'all' && m.budget !== scope) continue;
    let e = byCat.get(m.cat);
    if (!e) { e = { c: 0, subs: new Map() }; byCat.set(m.cat, e); }
    e.c += m.c;
    const k = m.sub || '';
    e.subs.set(k, (e.subs.get(k) || 0) + m.c);
  }
  return byCat;
}
const kmoney = (c) => (c >= 1000000 ? 'S/ ' + (c / 100000).toFixed(1).replace(/\.0$/, '') + 'k' : soles(c));
const sumEntries = (map) => [...map.values()].reduce((a, e) => a + e.c, 0);
const periodRange = (m) => (m === 'all' ? ['0000-01-01', '9999-12-31'] : [m + '-01', monthEnd(m + '-01')]);
const monthName = (k) => `${MESES_LARGOS[Number(k.slice(5)) - 1]} ${k.slice(0, 4)}`;

function chMonths() {
  const t = today().slice(0, 7);
  let first = t, last = t;
  for (const m of S.state.movements) { const k = m.date.slice(0, 7); if (k < first) first = k; if (k > last) last = k; }
  const out = [];
  for (let k = first; k <= last && out.length < 120; k = addMonths(k, 1)) out.push(k);
  return out;
}

function bars({ labels, values, budget, colors, unit = 'S/', h = 150, hits, sel = -1 }) {
  const W = 340, H = h, padB = 22, padT = 18;
  const max = Math.max(...values, budget || 0, 1) * 1.12;
  const n = values.length, step = W / n, bw = Math.min(30, step * 0.62), ih = H - padB - padT;
  const y = (v) => H - padB - (v / max) * ih;
  let out = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Gráfico de barras">`;
  out += `<line x1="0" y1="${H - padB}" x2="${W}" y2="${H - padB}" stroke="#243042"/>`;
  values.forEach((v, i) => {
    const x = step * i + (step - bw) / 2, hh = (v / max) * ih;
    const op = sel >= 0 && i !== sel ? 0.45 : 1;
    out += `<rect x="${x.toFixed(1)}" y="${(H - padB - hh).toFixed(1)}" width="${bw.toFixed(1)}" height="${Math.max(hh, v > 0 ? 2 : 0).toFixed(1)}" rx="5" fill="${colors ? colors[i] : '#22D3EE'}" opacity="${op}"/>`;
    if (v > 0) out += `<text x="${(x + bw / 2).toFixed(1)}" y="${(H - padB - hh - 5).toFixed(1)}" text-anchor="middle" font-size="10" fill="#E6EDF6">${Math.round(v / 100)}</text>`;
    out += `<text x="${(x + bw / 2).toFixed(1)}" y="${H - 6}" text-anchor="middle" font-size="10" fill="${i === sel ? '#22D3EE' : '#8A99AD'}" ${i === sel ? 'font-weight="700"' : ''}>${esc(labels[i])}</text>`;
  });
  if (budget) {
    const yy = y(budget);
    out += `<line x1="0" y1="${yy.toFixed(1)}" x2="${W}" y2="${yy.toFixed(1)}" stroke="#8A99AD" stroke-dasharray="4 4"/><text x="${W}" y="${(yy - 4).toFixed(1)}" text-anchor="end" font-size="10" fill="#8A99AD">${unit} ${Math.round(budget / 100)}</text>`;
  }
  if (hits) values.forEach((_, i) => { if (hits[i]) out += `<rect x="${(step * i).toFixed(1)}" y="0" width="${step.toFixed(1)}" height="${H}" fill="transparent" ${hits[i]} style="cursor:pointer"/>`; });
  return out + '</svg>';
}

// Barras apiladas por categoría, una por mes. Tocar una barra selecciona ese mes.
function stackBars(win, scope, selected) {
  const agg = {};
  win.forEach((k) => { agg[k] = {}; });
  for (const m of S.state.movements) {
    if (m.type !== 'expense') continue;
    if (scope !== 'all' && m.budget !== scope) continue;
    const k = m.date.slice(0, 7);
    if (!agg[k]) continue;
    agg[k][m.cat] = (agg[k][m.cat] || 0) + m.c;
  }
  const W = 340, H = 176, padB = 22, padT = 18, n = win.length, step = W / n, bw = Math.min(28, step * 0.68), ih = H - padB - padT;
  const tots = win.map((k) => Object.values(agg[k]).reduce((a, b) => a + b, 0));
  const budget = scope === 'm' ? budgetAt('m', monthStart(today())) : 0;
  const max = Math.max(...tots, budget, 1) * 1.1;
  let out = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Gasto por mes apilado por categoría">`;
  out += `<line x1="0" y1="${H - padB}" x2="${W}" y2="${H - padB}" stroke="#243042"/>`;
  win.forEach((k, i) => {
    const x = step * i + (step - bw) / 2;
    const dim = selected !== 'all' && k !== selected;
    let y = H - padB;
    Object.keys(agg[k]).sort((a, b) => agg[k][b] - agg[k][a]).forEach((id) => {
      const hh = (agg[k][id] / max) * ih;
      y -= hh;
      const c = catById(id) || OTHER;
      out += `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${bw.toFixed(1)}" height="${Math.max(hh, 0.5).toFixed(1)}" fill="${c.color}" stroke="#121821" stroke-width="1" opacity="${dim ? 0.4 : 1}"/>`;
    });
    if (tots[i] > 0 && (n <= 8 || k === selected)) out += `<text x="${(x + bw / 2).toFixed(1)}" y="${(y - 5).toFixed(1)}" text-anchor="middle" font-size="10" fill="#E6EDF6">${Math.round(tots[i] / 100)}</text>`;
    const sel = k === selected;
    out += `<text x="${(x + bw / 2).toFixed(1)}" y="${H - 6}" text-anchor="middle" font-size="10" fill="${sel ? '#22D3EE' : '#8A99AD'}" ${sel ? 'font-weight="700"' : ''}>${MESES[Number(k.slice(5)) - 1]}</text>`;
  });
  if (budget) {
    const yy = H - padB - (budget / max) * ih;
    out += `<line x1="0" y1="${yy.toFixed(1)}" x2="${W}" y2="${yy.toFixed(1)}" stroke="#8A99AD" stroke-dasharray="4 4"/><text x="${W}" y="${(yy - 4).toFixed(1)}" text-anchor="end" font-size="10" fill="#8A99AD">S/ ${Math.round(budget / 100)}</text>`;
  }
  win.forEach((k, i) => { out += `<rect x="${(step * i).toFixed(1)}" y="0" width="${step.toFixed(1)}" height="${H}" fill="transparent" data-act="pick-month" data-m="${k}" style="cursor:pointer"/>`; });
  return out + '</svg>';
}

function bigDonut(items, total, l1, l2) {
  const R = 60, C = 2 * Math.PI * R;
  let off = 0;
  const segs = total > 0 ? items.map((it) => {
    const len = (it.c / total) * C, gap = items.length > 1 ? 2 : 0;
    const s = `<circle cx="80" cy="80" r="${R}" stroke="${it.color}" stroke-dasharray="${Math.max(len - gap, 0.01).toFixed(2)} ${C.toFixed(2)}" stroke-dashoffset="${(-off).toFixed(2)}" ${it.attr || ''} style="${it.attr ? 'cursor:pointer' : ''}"/>`;
    off += len;
    return s;
  }).join('') : '';
  return `<svg viewBox="0 0 160 160" width="176" height="176" style="flex-shrink:0" role="img" aria-label="Gasto por categoría">
    <circle cx="80" cy="80" r="${R}" fill="none" stroke="#1F2A3A" stroke-width="18"/>
    <g transform="rotate(-90 80 80)" fill="none" stroke-width="18">${segs}</g>
    <text x="80" y="78" text-anchor="middle" fill="#E6EDF6" font-family="var(--head)" font-size="${l1.length > 10 ? 15 : 18}" font-weight="700">${esc(l1)}</text>
    <text x="80" y="97" text-anchor="middle" fill="#8A99AD" font-size="11">${esc(l2)}</text></svg>`;
}

function deltaHtml(cur, prev, label) {
  if (cur === 0 && prev === 0) return '';
  const d = cur - prev;
  if (d === 0) return `<small class="muted">igual que ${label}</small>`;
  return `<small class="${d > 0 ? 'bad' : 'good'}">${d > 0 ? '▲ +' : '▼ −'}${fmt(Math.abs(d))} vs ${label}</small>`;
}

function renderCharts() {
  const t = today(), cur = t.slice(0, 7), ch = S.ui.ch;
  const months = chMonths();
  if (!ch.month || (ch.month !== 'all' && !months.includes(ch.month))) ch.month = cur;
  const [from, to] = periodRange(ch.month);
  const sc = ch.scope;
  const byCat = expTotals(from, to, sc);
  const total = sumEntries(byCat);
  const prevKey = ch.month === 'all' ? null : addMonths(ch.month, -1);
  // Mes en curso: se compara con el mismo tramo del mes anterior (hasta el mismo día), no con el mes completo.
  const isCur = ch.month === cur;
  let prevTo = prevKey ? monthEnd(prevKey + '-01') : null;
  if (prevKey && isCur) { const dn = parse(t).getDate(), last = parse(prevTo).getDate(); prevTo = prevKey + '-' + pad(Math.min(dn, last)); }
  const prevCat = prevKey ? expTotals(prevKey + '-01', prevTo, sc) : null;
  const prevTotal = prevCat ? sumEntries(prevCat) : 0;
  const prevLbl = prevKey ? MESES[Number(prevKey.slice(5)) - 1] + (isCur ? ' al ' + parse(t).getDate() : '') : '';
  const income = sumRange('income', from, to), saving = sumRange('saving', from, to);
  if (ch.cat && !byCat.has(ch.cat)) ch.cat = null;

  // Selector de meses (tipo segmentador)
  const slicer = [['all', 'Todo']].concat(months.map((k) => [k, MESES[Number(k.slice(5)) - 1] + (k.slice(0, 4) !== cur.slice(0, 4) ? " '" + k.slice(2, 4) : '')]))
    .map(([k, l]) => `<button type="button" class="chip2 ${ch.month === k ? 'on' : ''}" data-act="pick-month" data-m="${k}">${esc(l)}</button>`).join('');
  const scopeSeg = [['all', 'Todo'], ['w', 'Semanal'], ['m', 'Mensual']]
    .map(([k, l]) => `<button type="button" data-act="ch-scope" data-v="${k}" class="${sc === k ? 'on' : ''}">${l}</button>`).join('');

  // KPIs
  const kpis = `<div class="kpis">
    <div class="card kp"><span class="mono">Gastos</span><b>${kmoney(total)}</b>${prevKey ? deltaHtml(total, prevTotal, prevLbl) : '<small class="muted">todo el tiempo</small>'}</div>
    <div class="card kp"><span class="mono">Ingresos</span><b class="inc">${kmoney(income)}</b><small class="muted">${income ? 'registrados' : 'sin registros'}</small></div>
    <div class="card kp"><span class="mono">Ahorro</span><b class="sav">${kmoney(saving)}</b><small class="muted">${income > 0 ? Math.round((saving * 100) / income) + '% de ingresos' : 'enviado'}</small></div></div>`;

  // Círculo por categoría / subcategoría
  let donutCard;
  const ids = [...byCat.keys()].sort((a, b) => byCat.get(b).c - byCat.get(a).c);
  if (!total) {
    donutCard = `<div class="card"><h2>Por categoría</h2><div class="empty">Sin gastos en este periodo${sc !== 'all' ? ' y presupuesto' : ''}.</div></div>`;
  } else if (!ch.cat) {
    const items = ids.map((id) => { const c = catById(id) || OTHER; return { id, c: byCat.get(id).c, color: c.color, attr: `data-act="drill" data-cat="${esc(id)}"` }; });
    const rows = ids.map((id) => {
      const c = catById(id) || OTHER, e = byCat.get(id), p = Math.round((e.c * 100) / total);
      let d = '';
      if (prevCat) { const pv = prevCat.has(id) ? prevCat.get(id).c : 0; const dd = e.c - pv; d = pv === 0 ? ' · nuevo' : dd === 0 ? '' : ` · <span class="${dd > 0 ? 'bad' : 'good'}">${dd > 0 ? '▲' : '▼'} ${fmt(Math.abs(dd))}</span>`; }
      return `<button type="button" class="lrow" data-act="drill" data-cat="${esc(id)}"><span class="em" style="background:${hexRgba(c.color, 0.14)};border-color:${hexRgba(c.color, 0.4)}">${esc(c.emoji)}</span><span class="nm">${esc(c.name)}<small>${p}%${d}</small><i class="mb2"><u style="width:${p}%;background:${c.color}"></u></i></span><span class="am">${fmt(e.c)}</span><span class="muted">${svg('chev', 16, 2)}</span></button>`;
    }).join('');
    donutCard = `<div class="card"><div class="row between"><h2>Por categoría</h2><span class="muted" style="font-size:12px">toca para ver subcategorías</span></div>
      <div class="donut-row" style="justify-content:center;margin:10px 0 6px">${bigDonut(items, total, soles(total), ch.month === 'all' ? 'todo' : MESES[Number(ch.month.slice(5)) - 1])}</div>
      <div class="lrows">${rows}</div></div>`;
  } else {
    const c = catById(ch.cat) || OTHER, e = byCat.get(ch.cat), subs = subBreakdown(e, c.color);
    const items = subs.map((s) => ({ id: s.key, c: s.c, color: s.color, attr: `data-act="goto-hist" data-cat="${esc(ch.cat)}" data-sub="${esc(s.key)}" data-from="${ch.month === 'all' ? '' : from}" data-to="${ch.month === 'all' ? '' : to}"` }));
    const rows = subs.map((s) => {
      const p = Math.round((s.c * 100) / e.c);
      return `<button type="button" class="lrow" data-act="goto-hist" data-cat="${esc(ch.cat)}" data-sub="${esc(s.key)}" data-from="${ch.month === 'all' ? '' : from}" data-to="${ch.month === 'all' ? '' : to}"><span class="dot" style="background:${s.color};width:12px;height:12px"></span><span class="nm">${esc(s.name)}<small>${p}% de ${esc(c.name)}</small><i class="mb2"><u style="width:${p}%;background:${s.color}"></u></i></span><span class="am">${fmt(s.c)}</span><span class="muted">${svg('chev', 16, 2)}</span></button>`;
    }).join('');
    donutCard = `<div class="card"><div class="row between"><button type="button" class="pill" style="margin:0" data-act="undrill">‹ Todas</button><h2>${esc(c.emoji)} ${esc(c.name)}</h2></div>
      <div class="donut-row" style="justify-content:center;margin:10px 0 6px">${bigDonut(items, e.c, soles(e.c), Math.round((e.c * 100) / total) + '% del gasto')}</div>
      <div class="lrows">${rows}</div>
      <button type="button" class="btn-o" style="margin-top:10px" data-act="goto-hist" data-cat="${esc(ch.cat)}" data-sub="" data-from="${ch.month === 'all' ? '' : from}" data-to="${ch.month === 'all' ? '' : to}">Ver todos los movimientos</button></div>`;
  }

  // Comparación con el mes anterior
  let cmpCard = '';
  if (prevKey && (total > 0 || prevTotal > 0)) {
    const all = new Set([...byCat.keys(), ...prevCat.keys()]);
    const rows = [...all].map((id) => ({ id, cur: byCat.has(id) ? byCat.get(id).c : 0, prev: prevCat.has(id) ? prevCat.get(id).c : 0 }))
      .sort((a, b) => Math.max(b.cur, b.prev) - Math.max(a.cur, a.prev));
    const mx = Math.max(...rows.map((r) => Math.max(r.cur, r.prev)), 1);
    const html = rows.map((r) => {
      const c = catById(r.id) || OTHER;
      return `<div class="cmp"><div class="cl"><span>${esc(c.emoji)} ${esc(c.name)}</span><b>${fmt(r.cur)} <small>vs ${fmt(r.prev)}</small></b></div>
        <div class="cb"><i style="width:${(r.cur * 100) / mx}%;background:${c.color}"></i></div><div class="cb"><i style="width:${(r.prev * 100) / mx}%;background:#4B5A70"></i></div></div>`;
    }).join('');
    cmpCard = `<div class="card chart"><h2>${esc(MESES_LARGOS[Number(ch.month.slice(5)) - 1])} frente a ${esc(MESES_LARGOS[Number(prevKey.slice(5)) - 1].toLowerCase())}</h2>
      <p>Barra de color = este mes · barra gris = mes anterior${isCur ? ' (hasta el día ' + parse(t).getDate() + ', para comparar parejo)' : ''}.</p>${html}</div>`;
  }

  // Evolución mensual apilada
  let s0 = Math.max(0, months.length - 12);
  const si = months.indexOf(ch.month);
  if (si >= 0 && si < s0) s0 = si;
  const win = months.slice(s0, s0 + 12);
  const evo = `<div class="card chart"><h2>Evolución por mes</h2><p>${sc === 'm' ? 'Presupuesto mensual (línea).' : sc === 'w' ? 'Gastos del presupuesto semanal.' : 'Todos los gastos.'} Toca una barra para ver ese mes. Cada color es una categoría.</p>${stackBars(win, sc, ch.month)}</div>`;

  // Semanas
  let wsList = [];
  if (ch.month === 'all') { for (let i = 7; i >= 0; i--) wsList.push(addDays(weekStart(t), -7 * i)); }
  else { for (let s = weekStart(from); s <= to; s = addDays(s, 7)) wsList.push(s); }
  const wv = wsList.map(weekSpent), wc = wsList.map((s, i) => COLOR[level(wv[i], budgetAt('w', s))]);
  const weeks = `<div class="card chart"><h2>Semanas · presupuesto semanal</h2><p>Semana completa (lun–dom), con la línea de tu presupuesto. Color según tus umbrales.</p>${bars({ labels: wsList.map(shortDate), values: wv, budget: budgetAt('w', wsList[wsList.length - 1]), colors: wc })}</div>`;

  // Día de la semana
  const wd = [0, 0, 0, 0, 0, 0, 0];
  for (const m of S.state.movements) {
    if (m.type !== 'expense' || m.date < from || m.date > to) continue;
    if (sc !== 'all' && m.budget !== sc) continue;
    wd[(parse(m.date).getDay() + 6) % 7] += m.c;
  }
  const wdMax = Math.max(...wd);
  const dow = `<div class="card chart"><h2>Gasto por día de la semana</h2><p>En el periodo elegido.</p>${bars({ labels: ['L', 'M', 'M', 'J', 'V', 'S', 'D'], values: wd, colors: wd.map((v) => (v > 0 && v === wdMax ? '#F87171' : '#A78BFA')) })}</div>`;

  // Ahorro por mes
  const base = ch.month === 'all' ? months[months.length - 1] : ch.month;
  const sw = [];
  for (let i = 5; i >= 0; i--) sw.push(addMonths(base, -i));
  const sv = sw.map((k) => sumRange('saving', k + '-01', monthEnd(k + '-01')));
  const sav = `<div class="card chart"><h2>Ahorro enviado por mes</h2><p>${sv.some((v) => v) ? 'Aportes a ahorro de los últimos 6 meses.' : 'Registra un “Aporte a ahorro” para verlo aquí.'}</p>${bars({ labels: sw.map((k) => MESES[Number(k.slice(5)) - 1]), values: sv, colors: sv.map(() => '#22D3EE'), hits: sw.map((k) => `data-act="pick-month" data-m="${k}"`), sel: ch.month === 'all' ? -1 : sw.indexOf(ch.month) })}</div>`;

  // Mayores gastos
  const top = S.state.movements.filter((m) => m.type === 'expense' && m.date >= from && m.date <= to && (sc === 'all' || m.budget === sc)).sort((a, b) => b.c - a.c).slice(0, 5);
  const topCard = top.length ? `<div class="card"><h2 style="margin-bottom:4px">Mayores gastos</h2>${top.map((m) => mvRow(m, true)).join('')}</div>` : '';

  return `<div class="top"><div><div class="mono">${ch.month === 'all' ? 'Todo el tiempo' : monthName(ch.month)}</div><h1>Gráficos</h1></div></div>
  <div class="slicer" role="group" aria-label="Mes">${slicer}</div>
  <div class="seg wide" role="group" aria-label="Presupuesto" style="margin:10px 0 14px">${scopeSeg}</div>
  <div class="stack">${kpis}${donutCard}${cmpCard}${evo}${weeks}${dow}${sav}${topCard}</div>`;
}

/* ── Historial ── */
function histRows() {
  const t = today(), h = S.ui.hist;
  let from = '0000', to = '9999-99-99';
  if (h.from) { from = h.from; to = h.to || '9999-99-99'; }
  else if (h.month === 'cur') { from = t.slice(0, 7) + '-01'; to = monthEnd(from); }
  else if (h.month !== 'all') { from = h.month + '-01'; to = monthEnd(from); }
  return S.state.movements
    .filter((m) => m.date >= from && m.date <= to)
    .filter((m) => !h.cat || (h.cat === '_inc' ? m.type === 'income' : h.cat === '_sav' ? m.type === 'saving' : m.cat === h.cat))
    .filter((m) => !h.sub || (h.sub === '__none' ? !m.sub : m.sub === h.sub))
    .sort((a, b) => (a.date === b.date ? b.id - a.id : a.date < b.date ? 1 : -1));
}

/* CSV: una fila por movimiento, listo para pegar en Excel o Google Sheets. */
function csvCell(v) {
  let s = v == null ? '' : String(v);
  if (/^[=+@]/.test(s)) s = "'" + s;
  return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}
function buildCsv(rows) {
  const head = 'fecha,tipo,categoria,subcategoria,monto_soles,presupuesto,nota';
  const T = { expense: 'gasto', income: 'ingreso', saving: 'ahorro' };
  const lines = rows.slice().sort((a, b) => (a.date === b.date ? a.id - b.id : a.date < b.date ? -1 : 1)).map((m) => [
    m.date, T[m.type] || m.type,
    m.type === 'expense' ? (catById(m.cat) || OTHER).name : '',
    m.type === 'expense' ? m.sub || '' : '',
    (m.c / 100).toFixed(2),
    m.type === 'expense' ? (m.budget === 'm' ? 'mensual' : 'semanal') : '',
    m.note || ''
  ].map(csvCell).join(','));
  return [head, ...lines].join('\n');
}
function legacyCopy(text) {
  const ta = document.createElement('textarea');
  ta.value = text; ta.setAttribute('readonly', '');
  ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0';
  document.body.appendChild(ta);
  ta.select(); ta.setSelectionRange(0, text.length);
  let ok = false;
  try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
  ta.remove();
  return ok;
}
function copyText(text) {
  if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text).then(() => true, () => legacyCopy(text));
  return Promise.resolve(legacyCopy(text));
}
function doCopy(rows) {
  if (!rows.length) return toast('No hay movimientos para copiar');
  const text = buildCsv(rows);
  copyText(text).then((ok) => {
    if (ok) toast(`Copiado: ${rows.length} ${rows.length === 1 ? 'movimiento' : 'movimientos'}`);
    else { S.ui.sheet = { kind: 'csv', d: { text } }; showSheet(true); }
  });
}
function renderCsvSheet() {
  const d = S.ui.sheet.d;
  return `<div class="shead"><h2>Copiar historial</h2><button type="button" class="iconbtn" style="border:0;background:var(--bg2);color:var(--muted)" data-act="close-sheet" aria-label="Cerrar">${svg('x', 18, 2.2)}</button></div>
  <p class="note" style="margin:0">No pude copiar automáticamente. Toca “Seleccionar todo” y luego “Copiar” en el menú de iOS.</p>
  <textarea id="csvta" class="inp" readonly style="min-height:240px;font-family:var(--mono);font-size:12px">${esc(d.text)}</textarea>
  <button type="button" class="save" data-act="csv-select">Seleccionar todo</button>`;
}

function renderHist() {
  const t = today(), h = S.ui.hist;
  const rows = histRows();
  const months = new Set([t.slice(0, 7)]);
  S.state.movements.forEach((m) => months.add(m.date.slice(0, 7)));
  const list = [...months].sort().reverse();
  let html = '', lastD = '', sumE = 0;
  for (const m of rows) {
    if (m.type === 'expense') sumE += m.c;
    if (m.date !== lastD) {
      const dt = rows.filter((x) => x.date === m.date && x.type === 'expense').reduce((a, x) => a + x.c, 0);
      html += `<div class="dayh"><span class="mono">${DIAS[parse(m.date).getDay()]} ${shortDate(m.date)}${m.date === t ? ' · hoy' : ''}</span><span class="muted" style="font-size:12px">${dt ? 'gastos ' + fmt(dt) : ''}</span></div>`;
      lastD = m.date;
    }
    html += mvRow(m);
  }
  const monthOpts = [`<option value="cur">Este mes</option>`]
    .concat(list.filter((k) => k !== t.slice(0, 7)).map((k) => `<option value="${k}">${MESES_LARGOS[Number(k.slice(5)) - 1]} ${k.slice(0, 4)}</option>`))
    .concat('<option value="all">Todo</option>').join('');
  const catOpts = ['<option value="">Todas las categorías</option>']
    .concat(cats().map((c) => `<option value="${c.id}">${c.emoji} ${esc(c.name)}</option>`))
    .concat('<option value="_inc">💰 Ingresos</option><option value="_sav">🏦 Ahorro</option>').join('');
  const chipTxt = [h.from ? `${shortDate(h.from)} – ${shortDate(h.to || h.from)}` : '', h.sub ? (h.sub === '__none' ? 'Sin subcategoría' : h.sub) : ''].filter(Boolean).join(' · ');
  return `<div class="top"><div><div class="mono">${rows.length} movimientos</div><h1>Historial</h1></div><div class="avail"><span class="mono">Gastos</span><b>${soles(sumE)}</b></div></div>
  <div class="two" style="margin-bottom:8px">
    <select class="sel" data-bind="hmonth" aria-label="Mes">${monthOpts.replace(`value="${h.from ? '' : h.month}"`, `value="${h.month}" selected`)}</select>
    <select class="sel" data-bind="hcat" aria-label="Categoría">${catOpts.replace(`value="${h.cat}"`, `value="${h.cat}" selected`)}</select>
  </div>
  ${chipTxt ? `<div style="margin-bottom:8px"><button type="button" class="chip" data-act="clear-range">${esc(chipTxt)} ✕</button></div>` : ''}
  <div class="two" style="margin-bottom:12px">
    <button type="button" class="btn-o" data-act="copy-all">Copiar todo (CSV)</button>
    <button type="button" class="btn-o" data-act="copy-view">Copiar lo filtrado</button>
  </div>
  <div class="card" style="padding:8px 16px">${html || '<div class="empty">No hay movimientos con este filtro.</div>'}</div>`;
}

/* ── Ajustes ── */
function renderSet() {
  const s = S.state.settings, t = today();
  const catRows = cats().map((c) => `<button type="button" class="catrow" data-act="cat-edit" data-cat="${c.id}"><span class="em" style="background:${hexRgba(c.color, 0.14)};border:1px solid ${hexRgba(c.color, 0.4)}">${esc(c.emoji)}</span><span class="nm">${esc(c.name)}<br><small>${c.budget === 'w' ? 'Semanal' : 'Mensual'} · ${c.subs.length} subcategorías</small></span><span class="muted">${svg('chev', 18, 2)}</span></button>`).join('');
  return `<div class="top"><div><div class="mono">Todo editable</div><h1>Ajustes</h1></div></div>
  <div class="card" style="margin-bottom:14px"><h2 style="margin-bottom:4px">Presupuestos</h2>
    <div class="setrow"><span>Semanal (100%)<small>Desde esta semana en adelante</small></span><input class="inp" inputmode="decimal" data-bind="set-w" value="${fmt(budgetAt('w', weekStart(t)))}" aria-label="Presupuesto semanal"></div>
    <div class="setrow"><span>Mensual (100%)<small>Desde este mes en adelante</small></span><input class="inp" inputmode="decimal" data-bind="set-m" value="${fmt(budgetAt('m', monthStart(t)))}" aria-label="Presupuesto mensual"></div>
    <div class="setrow"><span>Verde hasta (%)</span><input class="inp" inputmode="numeric" data-bind="set-g" value="${s.greenMax}" aria-label="Verde hasta"></div>
    <div class="setrow"><span>Ámbar hasta (%)<small>Después es rojo</small></span><input class="inp" inputmode="numeric" data-bind="set-a" value="${s.amberMax}" aria-label="Ámbar hasta"></div></div>
  <div class="card" style="margin-bottom:14px"><h2 style="margin-bottom:4px">Dinero disponible</h2>
    <div class="setrow"><span>Saldo inicial (S/)</span><input class="inp" inputmode="decimal" data-bind="set-ob" value="${fmt(s.openingBalance)}" aria-label="Saldo inicial"></div>
    <div class="setrow"><span>Desde la fecha<small>Antes de esta fecha nada resta</small></span><input class="inp" type="date" data-bind="set-od" value="${s.openingDate}" aria-label="Fecha del saldo inicial"></div>
    <div class="note" style="margin-top:8px">Disponible = saldo inicial + ingresos − gastos − aportes a ahorro, hasta hoy.</div></div>
  <div class="card" style="margin-bottom:14px"><div class="row between"><h2>Categorías</h2><button type="button" class="pill" style="margin:0" data-act="cat-new">+ Nueva</button></div>${catRows}</div>
  <div class="card"><h2 style="margin-bottom:6px">Tus datos</h2>
    <p class="note" style="margin:0">Se guardan solo en este iPhone, no en internet ni en GitHub. No hay respaldo: si borras los datos de Safari, eliminas la app o cambias de celular, el historial se pierde. Úsala siempre desde el ícono de la pantalla de inicio.</p>
    <p class="note" style="margin:8px 0 0">Versión 2. Para guardar tu historial fuera de la app, usa “Copiar todo (CSV)” en la pestaña Historial.</p>
    <p class="note" style="margin:8px 0 0">Almacenamiento protegido por el sistema: <b style="color:var(--text)">${S.ui.persisted === true ? 'sí' : S.ui.persisted === false ? 'no confirmado por iOS' : 'sin información'}</b>.</p></div>`;
}

/* ───────────── hoja: agregar / editar movimiento ───────────── */
function openMov(opts = {}) {
  let d;
  if (opts.id) {
    const m = S.state.movements.find((x) => x.id === opts.id);
    if (!m) return;
    d = { id: m.id, type: m.type, amt: (m.c / 100).toFixed(2).replace(/\.00$/, ''), date: m.date, cat: m.cat || '', sub: m.sub || '', note: m.note || '', budget: m.budget || 'w', group: m.budget || 'w' };
  } else {
    d = { id: null, type: 'expense', amt: '', date: opts.date || today(), cat: '', sub: '', note: '', budget: 'w', group: 'w' };
  }
  S.ui.sheet = { kind: 'mov', d };
  showSheet(true);
}

function renderMovSheet() {
  const d = S.ui.sheet.d, ex = d.type === 'expense';
  const bAmt = budgetAt(d.budget, d.budget === 'w' ? weekStart(d.date) : monthStart(d.date));
  const list = cats().filter((c) => c.budget === d.group);
  const cat = catById(d.cat);
  const chips = list.map((c) => `<button type="button" class="cchip ${d.cat === c.id ? 'on' : ''}" data-act="pick-cat" data-cat="${c.id}" style="--cc:${c.color};--cc-b:${hexRgba(c.color, 0.35)};--cc-bg:${hexRgba(c.color, 0.08)};--cc-on:${hexRgba(c.color, 0.18)}"><span aria-hidden="true">${esc(c.emoji)}</span>${esc(c.name)}</button>`).join('');
  const subs = cat ? `<option value="">Subcategoría</option>` + cat.subs.map((s) => `<option value="${esc(s)}" ${d.sub === s ? 'selected' : ''}>${esc(s)}</option>`).join('') : '<option value="">Subcategoría</option>';
  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', 'del'].map((k) => `<button type="button" data-act="key" data-k="${k}" ${k === 'del' ? 'aria-label="Borrar"' : ''}>${k === 'del' ? svg('back') : k}</button>`).join('');
  const titles = { expense: 'gasto', income: 'ingreso', saving: 'aporte' };
  return `
  <div class="shead"><h2>${d.id ? 'Editar movimiento' : 'Nuevo movimiento'}</h2><button type="button" class="iconbtn" style="border:0;background:var(--bg2);color:var(--muted)" data-act="close-sheet" aria-label="Cerrar">${svg('x', 18, 2.2)}</button></div>
  <div class="typeseg" role="group" aria-label="Tipo">
    <button type="button" data-act="mtype" data-v="expense" class="${d.type === 'expense' ? 'on' : ''}">Gasto</button>
    <button type="button" data-act="mtype" data-v="income" class="${d.type === 'income' ? 'on' : ''}">Ingreso</button>
    <button type="button" data-act="mtype" data-v="saving" class="${d.type === 'saving' ? 'on' : ''}">Aporte a ahorro</button></div>
  <div class="amount" aria-label="Monto"><span class="cur">S/</span><span class="val ${d.amt ? '' : 'ph'}">${d.amt || '0.00'}</span><span class="caret"></span></div>
  ${ex ? `<div class="catsec"><div class="row between"><span class="lbl">Categoría</span>
      <div class="seg" role="group" aria-label="Lista de categorías"><button type="button" data-act="mgroup" data-v="w" class="${d.group === 'w' ? 'on' : ''}">Semanal</button><button type="button" data-act="mgroup" data-v="m" class="${d.group === 'm' ? 'on' : ''}">Mensual</button></div></div>
      <div class="catlist" style="margin-top:8px">${chips}</div></div>` : ''}
  <div class="metarow">
    <label class="datebtn">${svg('cal', 16)}<span>${dateLabel(d.date)}</span><input type="date" value="${d.date}" data-bind="mdate" aria-label="Fecha"></label>
    ${ex ? `<button type="button" class="linkbtn" data-act="mbudget" aria-label="Cambiar presupuesto, ahora ${d.budget === 'w' ? 'semanal' : 'mensual'}, 100% igual a S/ ${fmt(bAmt)}">Cuenta en el ${d.budget === 'w' ? 'semanal' : 'mensual'} · <b>cambiar</b></button>` : ''}</div>
  <div class="${ex ? 'two' : ''}">
    ${ex ? `<select class="sel" data-bind="msub" aria-label="Subcategoría" ${cat ? '' : 'disabled'}>${subs}</select>` : ''}
    <input class="inp" type="text" data-bind="mnote" value="${esc(d.note)}" placeholder="${ex ? 'Nota (opcional)' : 'Descripción (opcional)'}" maxlength="80" aria-label="Nota"></div>
  <div class="keys">${keys}</div>
  ${d.id ? '<button type="button" class="danger" data-act="del-mov">Eliminar este movimiento</button>' : ''}
  <button type="button" class="save" data-act="save-mov">${d.id ? 'Guardar cambios' : 'Guardar ' + titles[d.type]}</button>`;
}

function pressKey(k) {
  const d = S.ui.sheet.d; let a = d.amt;
  if (k === 'del') a = a.slice(0, -1);
  else if (k === '.') { if (!a.includes('.')) a = (a || '0') + '.'; }
  else if (a === '0') a = k;
  else {
    const [i, f] = a.split('.');
    if (f !== undefined && f.length >= 2) return;
    if (f === undefined && i.length >= 7) return;
    a += k;
  }
  d.amt = a;
}

function saveMov() {
  const d = S.ui.sheet.d, c = parseCents(d.amt || '0');
  if (!(c > 0)) return toast('Ingresa un monto mayor a cero');
  if (d.type === 'expense' && !d.cat) return toast('Elige una categoría');
  if (!d.date) return toast('Elige una fecha');
  const rec = { type: d.type, date: d.date, c, cat: d.type === 'expense' ? d.cat : null, sub: d.type === 'expense' ? d.sub : '', note: d.note.trim(), budget: d.type === 'expense' ? d.budget : null };
  if (d.id) {
    const i = S.state.movements.findIndex((x) => x.id === d.id);
    if (i >= 0) S.state.movements[i] = { ...S.state.movements[i], ...rec };
  } else {
    S.state.movements.push({ id: S.state.nextId++, createdAt: Date.now(), ...rec });
  }
  closeSheet();
  commit();
  toast(d.id ? 'Cambios guardados' : { expense: 'Gasto guardado', income: 'Ingreso guardado', saving: 'Aporte guardado' }[d.type]);
}

let undoBuf = null, toastTimer = null;
function deleteMov(id) {
  const i = S.state.movements.findIndex((m) => m.id === id);
  if (i < 0) return;
  undoBuf = S.state.movements.splice(i, 1)[0];
  closeSheet(); closeDialog();
  commit();
  toast('Movimiento eliminado', 'Deshacer', () => {
    if (undoBuf) { S.state.movements.push(undoBuf); undoBuf = null; commit(); }
  }, 6000);
}

/* ───────────── hoja: categorías ───────────── */
function openCat(id) {
  const c = id ? catById(id) : { id: null, name: '', emoji: '🏷️', color: PALETA[0], budget: 'w', subs: [] };
  S.ui.sheet = { kind: 'cat', d: { id: c.id, name: c.name, emoji: c.emoji, color: c.color, budget: c.budget, subs: c.subs.join('\n') } };
  showSheet(true);
}
function renderCatSheet() {
  const d = S.ui.sheet.d;
  const sw = PALETA.map((c) => `<button type="button" class="sw ${d.color === c ? 'on' : ''}" data-act="cat-color" data-c="${c}" style="background:${c}" aria-label="Color ${c}"></button>`).join('');
  return `<div class="shead"><h2>${d.id ? 'Editar categoría' : 'Nueva categoría'}</h2><button type="button" class="iconbtn" style="border:0;background:var(--bg2);color:var(--muted)" data-act="close-sheet" aria-label="Cerrar">${svg('x', 18, 2.2)}</button></div>
  <div class="two"><div class="field"><label for="cn">Nombre</label><input id="cn" class="inp" data-bind="cname" value="${esc(d.name)}" maxlength="24"></div>
  <div class="field"><label for="ce">Emoji</label><input id="ce" class="inp" data-bind="cemoji" value="${esc(d.emoji)}" maxlength="4" style="text-align:center"></div></div>
  <div class="field"><span class="lbl">Color</span><div class="swatches">${sw}</div></div>
  <div class="field"><span class="lbl">Cuenta en el presupuesto</span><div class="typeseg"><button type="button" data-act="cat-budget" data-v="w" class="${d.budget === 'w' ? 'on' : ''}">Semanal</button><button type="button" data-act="cat-budget" data-v="m" class="${d.budget === 'm' ? 'on' : ''}">Mensual</button></div></div>
  <div class="field"><label for="cs">Subcategorías (una por línea)</label><textarea id="cs" class="inp" data-bind="csubs">${esc(d.subs)}</textarea></div>
  ${d.id ? '<button type="button" class="danger" data-act="cat-del">Eliminar categoría</button>' : ''}
  <button type="button" class="save" data-act="cat-save">Guardar categoría</button>`;
}
function saveCat() {
  const d = S.ui.sheet.d, name = d.name.trim();
  if (!name) return toast('Escribe un nombre');
  const rec = { name, emoji: d.emoji.trim() || '🏷️', color: d.color, budget: d.budget, subs: d.subs.split('\n').map((s) => s.trim()).filter(Boolean) };
  if (d.id) Object.assign(catById(d.id), rec);
  else S.state.categories.push({ id: 'c' + S.state.nextId++, ...rec });
  closeSheet(); commit(); toast('Categoría guardada');
}

/* ───────────── hojas y diálogos ───────────── */
function showSheet(first) {
  const el = $('#sheet'), body = $('#sheet-body');
  const keep = body.scrollTop;
  body.innerHTML = { mov: renderMovSheet, cat: renderCatSheet, csv: renderCsvSheet }[S.ui.sheet.kind]();
  if (first) { el.hidden = false; $('.sheet', el).style.animation = 'none'; void el.offsetWidth; $('.sheet', el).style.animation = ''; body.scrollTop = 0; }
  else body.scrollTop = keep;
}
function closeSheet() { S.ui.sheet = null; $('#sheet').hidden = true; }
function openDialog(html) { $('#dialog-body').innerHTML = html; $('#dialog').hidden = false; }
function closeDialog() { S.ui.dialog = null; $('#dialog').hidden = true; }

function toast(msg, actionLabel, onAction, ms = 2600) {
  const el = $('#toast');
  clearTimeout(toastTimer);
  el.innerHTML = `<span>${esc(msg)}</span>${actionLabel ? `<button type="button" id="toast-act">${esc(actionLabel)}</button>` : ''}`;
  el.hidden = false;
  if (actionLabel) $('#toast-act').onclick = () => { el.hidden = true; onAction && onAction(); };
  toastTimer = setTimeout(() => { el.hidden = true; }, ms);
}

function askDeleteMov() {
  const id = S.ui.sheet.d.id;
  S.ui.dialog = { kind: 'delmov', id };
  openDialog(`<h2>¿Eliminar este movimiento?</h2><p>Podrás deshacerlo unos segundos después.</p><div class="acts"><button type="button" data-act="close-dialog">Cancelar</button><button type="button" class="del" data-act="confirm-del-mov">Eliminar</button></div>`);
}
function askDeleteCat() {
  const id = S.ui.sheet.d.id, n = S.state.movements.filter((m) => m.cat === id).length;
  const others = cats().filter((c) => c.id !== id);
  if (!others.length) return toast('Debe quedar al menos una categoría');
  S.ui.dialog = { kind: 'delcat', id };
  const pick = n ? `<p>Esta categoría tiene ${n} ${n === 1 ? 'movimiento' : 'movimientos'}. Elige a cuál categoría se pasan:</p><select class="sel" id="reassign">${others.map((c) => `<option value="${c.id}">${c.emoji} ${esc(c.name)}</option>`).join('')}</select>` : '<p>Esta categoría no tiene movimientos.</p>';
  openDialog(`<h2>¿Eliminar categoría?</h2>${pick}<div class="acts"><button type="button" data-act="close-dialog">Cancelar</button><button type="button" class="del" data-act="confirm-del-cat">Eliminar</button></div>`);
}
function confirmDelCat() {
  const id = S.ui.dialog.id, to = $('#reassign') ? $('#reassign').value : null;
  if (to) S.state.movements.forEach((m) => { if (m.cat === id) { m.cat = to; m.sub = ''; } });
  S.state.categories = S.state.categories.filter((c) => c.id !== id);
  if (S.ui.hist.cat === id) S.ui.hist.cat = '';
  closeDialog(); closeSheet(); commit(); toast('Categoría eliminada');
}

/* ───────────── render general ───────────── */
function renderAll() {
  const v = $('#view'), keep = v.scrollTop;
  const fn = { home: renderHome, cal: renderCal, charts: renderCharts, hist: renderHist, set: renderSet }[S.ui.tab];
  v.innerHTML = fn();
  v.scrollTop = keep;
  renderNav();
  const sl = $('.slicer');
  if (sl) { const on = sl.querySelector('.on'); if (on) sl.scrollLeft = on.offsetLeft - sl.clientWidth / 2 + on.offsetWidth / 2; }
  renderBanner();
  if (S.ui.sheet && !$('#sheet').hidden) showSheet(false);
}

/* ───────────── eventos ───────────── */
document.addEventListener('click', (e) => {
  const t = e.target.closest('[data-act]');
  if (!t) return;
  const a = t.dataset.act, u = S.ui;
  switch (a) {
    case 'tab': u.tab = t.dataset.tab; if (u.tab === 'hist') { u.hist.from = null; u.hist.to = null; u.hist.sub = ''; } $('#view').scrollTop = 0; renderAll(); break;
    case 'donut': u.donut = t.dataset.v; renderAll(); break;
    case 'add': openMov({ date: t.dataset.date }); break;
    case 'edit': openMov({ id: Number(t.dataset.id) }); break;
    case 'day': u.calDay = t.dataset.date; renderAll(); break;
    case 'cal-nav': u.calMonth = addMonths(u.calMonth || today().slice(0, 7), Number(t.dataset.n)); u.calDay = null; renderAll(); break;
    case 'cal-today': u.calMonth = today().slice(0, 7); u.calDay = today(); renderAll(); break;
    case 'home-open': u.homeOpen = u.homeOpen === t.dataset.cat ? null : t.dataset.cat; renderAll(); break;
    case 'goto-hist': {
      u.hist = { month: 'cur', cat: t.dataset.cat || '', sub: t.dataset.sub || '', from: t.dataset.from || null, to: t.dataset.to || null };
      if (!u.hist.from) u.hist.month = 'all';
      u.tab = 'hist'; $('#view').scrollTop = 0; renderAll(); break;
    }
    case 'pick-month': u.ch.month = t.dataset.m; u.ch.cat = null; renderAll(); break;
    case 'ch-scope': u.ch.scope = t.dataset.v; renderAll(); break;
    case 'drill': u.ch.cat = t.dataset.cat; renderAll(); break;
    case 'undrill': u.ch.cat = null; renderAll(); break;
    case 'copy-all': doCopy(S.state.movements); break;
    case 'copy-view': doCopy(histRows()); break;
    case 'csv-select': { const ta = $('#csvta'); if (ta) { ta.focus(); ta.select(); ta.setSelectionRange(0, ta.value.length); try { document.execCommand('copy'); } catch (_) {} } break; }
    case 'clear-range': u.hist.from = null; u.hist.to = null; u.hist.sub = ''; renderAll(); break;
    case 'close-sheet': closeSheet(); break;
    case 'close-dialog': closeDialog(); break;
    case 'mtype': u.sheet.d.type = t.dataset.v; showSheet(false); break;
    case 'mgroup': u.sheet.d.group = t.dataset.v; showSheet(false); break;
    case 'pick-cat': { const d = u.sheet.d, c = catById(t.dataset.cat); d.cat = c.id; d.budget = c.budget; d.group = c.budget; d.sub = ''; showSheet(false); break; }
    case 'mbudget': u.sheet.d.budget = u.sheet.d.budget === 'w' ? 'm' : 'w'; showSheet(false); break;
    case 'key': pressKey(t.dataset.k); showSheet(false); break;
    case 'save-mov': saveMov(); break;
    case 'del-mov': askDeleteMov(); break;
    case 'confirm-del-mov': deleteMov(u.dialog.id); break;
    case 'cat-edit': openCat(t.dataset.cat); break;
    case 'cat-new': openCat(null); break;
    case 'cat-color': u.sheet.d.color = t.dataset.c; showSheet(false); break;
    case 'cat-budget': u.sheet.d.budget = t.dataset.v; showSheet(false); break;
    case 'cat-save': saveCat(); break;
    case 'cat-del': askDeleteCat(); break;
    case 'confirm-del-cat': confirmDelCat(); break;
  }
});

document.addEventListener('change', (e) => {
  const t = e.target, b = t.dataset && t.dataset.bind;
  if (!b) return;
  const u = S.ui, s = S.state.settings;
  switch (b) {
    case 'calmonth': if (/^\d{4}-\d{2}$/.test(t.value)) { u.calMonth = t.value; u.calDay = null; renderAll(); } break;
    case 'hmonth': u.hist.month = t.value; u.hist.from = null; renderAll(); break;
    case 'hcat': u.hist.cat = t.value; u.hist.sub = ''; renderAll(); break;
    case 'mdate': if (t.value) { u.sheet.d.date = t.value; showSheet(false); } break;
    case 'msub': u.sheet.d.sub = t.value; break;
    case 'set-w': { const c = parseCents(t.value); if (c !== null && c > 0) { setBudget('w', c); commit(); } else renderAll(); break; }
    case 'set-m': { const c = parseCents(t.value); if (c !== null && c > 0) { setBudget('m', c); commit(); } else renderAll(); break; }
    case 'set-g': { const n = parseInt(t.value, 10); if (n > 0 && n < s.amberMax) { s.greenMax = n; commit(); } else { toast('El verde debe ser menor que el ámbar'); renderAll(); } break; }
    case 'set-a': { const n = parseInt(t.value, 10); if (n > s.greenMax && n <= 500) { s.amberMax = n; commit(); } else { toast('El ámbar debe ser mayor que el verde'); renderAll(); } break; }
    case 'set-ob': { const c = parseCents(t.value); if (c !== null) { s.openingBalance = c; commit(); } else renderAll(); break; }
    case 'set-od': if (t.value) { s.openingDate = t.value; commit(); } break;
  }
});

document.addEventListener('input', (e) => {
  const t = e.target, b = t.dataset && t.dataset.bind;
  if (!b || !S.ui.sheet) return;
  const d = S.ui.sheet.d;
  if (b === 'mnote') d.note = t.value;
  else if (b === 'cname') d.name = t.value;
  else if (b === 'cemoji') d.emoji = t.value;
  else if (b === 'csubs') d.subs = t.value;
});

document.addEventListener('visibilitychange', () => { if (!document.hidden && S.state) renderAll(); });

/* ───────────── arranque ───────────── */
async function init() {
  let st = await Store.load();
  if (!st) { st = defaults(); await Store.save(st); }
  else if (st.v !== SCHEMA || !st.settings || !Array.isArray(st.movements) || !Array.isArray(st.categories)) {
    // Datos existentes: primero una copia interna intacta, luego se completa lo que falte (nunca se reemplaza).
    await Store.backupOnce('backup-v' + (st.v || 1), st);
    st = migrate(st);
    await Store.save(st);
  }
  S.state = st;
  S.ui.ch.month = today().slice(0, 7);
  S.ui.calMonth = today().slice(0, 7);
  S.ui.calDay = today();
  renderAll();
  try { if (navigator.storage && navigator.storage.persist) { S.ui.persisted = (await navigator.storage.persisted()) || (await navigator.storage.persist()); } } catch (_) {}
  if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
}
window.__fd = { S, level, budgetAt, weekStart, addDays, monthEnd, available, parseCents, fmt };
init();
})();
