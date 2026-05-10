/* ═══════════════════════════════════════════════════
   app.js — Sonido de Esperanza
   Versión con validaciones completas en tiempo real
   ═══════════════════════════════════════════════════ */

import * as DB from './db.js';

/* ── Constantes ── */
const MESES   = ['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
const MESES_C = ['ENE','FEB','MAR','ABR','MAY','JUN','JUL','AGO','SEP','OCT','NOV','DIC'];

/* ── Estado de la UI ── */
const UI = {
  view:    'dashboard',
  month:   new Date().getMonth(),
  year:    new Date().getFullYear(),
  appName: 'Sonido de Esperanza',
  cuota:   500,
  moneda:  'RD$',
};

/* ════════════════════════════════════════════
   VALIDACIONES — Reglas y helpers
   ════════════════════════════════════════════ */

const V = {
  /* Nombre: solo letras, espacios, tildes, ñ — sin números */
  nombre: {
    regex:   /^[A-Za-záéíóúÁÉÍÓÚüÜñÑ\s''-]{2,60}$/,
    filter:  /[^A-Za-záéíóúÁÉÍÓÚüÜñÑ\s''-]/g,  // bloquea en tiempo real
    msg:     'Solo letras (mín. 2 caracteres, máx. 60). No se permiten números.',
    hint:    'Solo letras y espacios',
  },

  /* Cédula dominicana: 001-0000000-0 (11 dígitos = 13 con guiones) */
  cedula: {
    digits:  11,
    pattern: '###-#######-#',   // máscara visual
    regex:   /^\d{3}-\d{7}-\d{1}$/,
    msg:     'Cédula inválida. Formato: 001-1234567-8 (11 dígitos)',
    hint:    'Formato: 001-1234567-8',
    maxRaw:  11,
  },

  /* Teléfono dominicano: 809/829/849-000-0000 (10 dígitos) */
  telefono: {
    digits:  10,
    pattern: '###-###-####',
    regex:   /^(809|829|849)-\d{3}-\d{4}$/,
    msg:     'Teléfono inválido. Formato: 809-555-0000 (10 dígitos). Prefijo: 809, 829 o 849.',
    hint:    'Formato: 809-555-0000',
    maxRaw:  10,
  },

  /* Monto: número positivo, máx 10 millones */
  monto: {
    min: 1,
    max: 10_000_000,
    msg: 'Ingresa un monto válido (entre 1 y 10,000,000)',
  },

  /* Cuota */
  cuota: {
    min: 1,
    max: 1_000_000,
    msg: 'La cuota debe ser entre 1 y 1,000,000',
  },

  /* App name */
  appName: {
    min: 2,
    max: 40,
    msg: 'El nombre debe tener entre 2 y 40 caracteres',
  },
};

/* ── Formateadores de máscara ── */
function maskCedula(raw) {
  const d = raw.replace(/\D/g, '').slice(0, 11);
  if (d.length <= 3)  return d;
  if (d.length <= 10) return d.slice(0,3) + '-' + d.slice(3);
  return d.slice(0,3) + '-' + d.slice(3,10) + '-' + d.slice(10);
}

function maskTelefono(raw) {
  const d = raw.replace(/\D/g, '').slice(0, 10);
  if (d.length <= 3)  return d;
  if (d.length <= 6)  return d.slice(0,3) + '-' + d.slice(3);
  return d.slice(0,3) + '-' + d.slice(3,6) + '-' + d.slice(6);
}

/* ── Mostrar/quitar error en campo ── */
function setError(id, msg) {
  const inp = document.getElementById(id);
  if (!inp) return;
  inp.classList.add('invalid');
  let err = inp.parentElement.querySelector('.field-error');
  if (!err) {
    err = document.createElement('div');
    err.className = 'field-error';
    inp.after(err);
  }
  err.textContent = msg;
}

function clearError(id) {
  const inp = document.getElementById(id);
  if (!inp) return;
  inp.classList.remove('invalid');
  const err = inp.parentElement.querySelector('.field-error');
  if (err) err.remove();
}

function clearAllErrors() {
  document.querySelectorAll('.invalid').forEach(el => el.classList.remove('invalid'));
  document.querySelectorAll('.field-error').forEach(el => el.remove());
}

/* ── Validar campo individual → devuelve true si OK ── */
function validateField(id, rule) {
  const inp = document.getElementById(id);
  if (!inp) return true;
  const val = inp.value.trim();
  if (!val) { clearError(id); return true; }   // vacío = OK (campos opcionales)
  if (!rule.regex.test(val)) { setError(id, rule.msg); return false; }
  clearError(id); return true;
}

/* ── Bindear eventos en tiempo real a un input ── */
function bindNombre(id) {
  const inp = document.getElementById(id);
  if (!inp) return;
  inp.addEventListener('input', () => {
    // Bloquear números mientras escribe
    const pos = inp.selectionStart;
    const clean = inp.value.replace(V.nombre.filter, '');
    if (clean !== inp.value) { inp.value = clean; inp.setSelectionRange(pos-1,pos-1); }
    // Validar longitud
    const val = inp.value.trim();
    if (!val) { clearError(id); return; }
    if (val.length < 2) { setError(id, 'Mínimo 2 letras'); }
    else if (val.length > 60) { setError(id, 'Máximo 60 caracteres'); }
    else { clearError(id); }
  });
  inp.addEventListener('blur', () => {
    const val = inp.value.trim();
    if (!val) return;
    if (!V.nombre.regex.test(val)) setError(id, V.nombre.msg);
    else clearError(id);
  });
}

function bindCedula(id) {
  const inp = document.getElementById(id);
  if (!inp) return;
  inp.addEventListener('input', () => {
    const raw = inp.value.replace(/\D/g,'');
    inp.value = maskCedula(raw);
    const val = inp.value.trim();
    if (!val) { clearError(id); return; }
    if (raw.length < 11) { setError(id, `Cédula incompleta (${raw.length}/11 dígitos)`); }
    else if (!V.cedula.regex.test(val)) { setError(id, V.cedula.msg); }
    else { clearError(id); }
  });
  inp.addEventListener('keydown', (e) => {
    // Permitir solo: dígitos, borrar, flechas, tab
    if (!/^\d$/.test(e.key) && !['Backspace','Delete','ArrowLeft','ArrowRight','Tab'].includes(e.key)) {
      e.preventDefault();
    }
  });
  inp.addEventListener('blur', () => {
    const val = inp.value.trim();
    if (!val) { clearError(id); return; }
    if (!V.cedula.regex.test(val)) setError(id, V.cedula.msg);
    else clearError(id);
  });
}

function bindTelefono(id) {
  const inp = document.getElementById(id);
  if (!inp) return;
  inp.addEventListener('input', () => {
    const raw = inp.value.replace(/\D/g,'');
    inp.value = maskTelefono(raw);
    const val = inp.value.trim();
    if (!val) { clearError(id); return; }
    if (raw.length < 10) { setError(id, `Teléfono incompleto (${raw.length}/10 dígitos)`); }
    else if (!V.telefono.regex.test(val)) { setError(id, V.telefono.msg); }
    else { clearError(id); }
  });
  inp.addEventListener('keydown', (e) => {
    if (!/^\d$/.test(e.key) && !['Backspace','Delete','ArrowLeft','ArrowRight','Tab'].includes(e.key)) {
      e.preventDefault();
    }
  });
  inp.addEventListener('blur', () => {
    const val = inp.value.trim();
    if (!val) { clearError(id); return; }
    if (!V.telefono.regex.test(val)) setError(id, V.telefono.msg);
    else clearError(id);
  });
}

function bindMonto(id, min = 1, max = 10_000_000) {
  const inp = document.getElementById(id);
  if (!inp) return;
  inp.addEventListener('input', () => {
    // Solo números y punto decimal
    inp.value = inp.value.replace(/[^0-9.]/g, '').replace(/(\..*)\./g,'$1');
    const val = parseFloat(inp.value);
    if (!inp.value) { clearError(id); return; }
    if (isNaN(val) || val < min) { setError(id, `Mínimo ${min}`); }
    else if (val > max) { setError(id, `Máximo ${max.toLocaleString('es-DO')}`); }
    else { clearError(id); }
  });
  inp.addEventListener('keydown', (e) => {
    if (!/[\d.]/.test(e.key) && !['Backspace','Delete','ArrowLeft','ArrowRight','Tab'].includes(e.key)) {
      e.preventDefault();
    }
  });
}

function bindSaldoInicial(id) {
  const inp = document.getElementById(id);
  if (!inp) return;
  inp.addEventListener('input', () => {
    inp.value = inp.value.replace(/[^0-9.]/g, '').replace(/(\..*)\./g,'$1');
    const val = parseFloat(inp.value);
    if (inp.value === '' || inp.value === '0') { clearError(id); return; }
    if (isNaN(val) || val < 0) setError(id, 'Debe ser un número positivo');
    else clearError(id);
  });
}

/* ── Validar formulario completo antes de guardar ── */
function validatePersonaForm() {
  clearAllErrors();
  let ok = true;

  const nombre = document.getElementById('s-nombre')?.value.trim();
  if (!nombre) {
    setError('s-nombre', 'El nombre es obligatorio'); ok = false;
  } else if (nombre.length < 2) {
    setError('s-nombre', 'Mínimo 2 letras'); ok = false;
  } else if (!V.nombre.regex.test(nombre)) {
    setError('s-nombre', V.nombre.msg); ok = false;
  }

  const cedula = document.getElementById('s-cedula')?.value.trim();
  if (cedula && !V.cedula.regex.test(cedula)) {
    setError('s-cedula', V.cedula.msg); ok = false;
  }

  const tel = document.getElementById('s-tel')?.value.trim();
  if (tel && !V.telefono.regex.test(tel)) {
    setError('s-tel', V.telefono.msg); ok = false;
  }

  return ok;
}

function validateMontoForm(id = 's-monto', min = 1, max = 10_000_000) {
  clearAllErrors();
  const val = parseFloat(document.getElementById(id)?.value);
  if (isNaN(val) || val <= 0) { setError(id, `Ingresa un monto válido (mínimo ${min})`); return false; }
  if (val > max) { setError(id, `El monto máximo es ${max.toLocaleString('es-DO')}`); return false; }
  return true;
}

/* ═══════════════════
   ARRANQUE
   ═══════════════════ */
export async function init() {
  showSpinner();
  try {
    await DB.openDB();
    UI.appName = await DB.getConfig('appName', 'Sonido de Esperanza');
    UI.cuota   = await DB.getConfig('cuota',   500);
    UI.moneda  = await DB.getConfig('moneda',  'RD$');
    updateTopbar();
    await go('dashboard');
  } catch (err) {
    document.getElementById('view').innerHTML = `
      <div class="empty">
        <i class="ti ti-database-x" style="color:var(--danger)"></i>
        <p>No se pudo abrir la base de datos.</p>
        <p class="hint">${err.message}</p>
      </div>`;
  }
}

/* ═══════════════════
   NAVEGACIÓN
   ═══════════════════ */
export async function go(view) {
  UI.view = view;
  document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
  const btn = document.getElementById('nav-' + view);
  if (btn) btn.classList.add('active');
  document.getElementById('month-nav-wrap').style.display =
    (view === 'dashboard' || view === 'cuotas') ? 'flex' : 'none';
  showSpinner();
  const renders = { dashboard:renderDashboard, cuotas:renderCuotas, personas:renderPersonas, tesoro:renderTesoro, mas:renderMas };
  await (renders[view] || renderDashboard)();
}

export function changeMonth(d) {
  UI.month += d;
  if (UI.month > 11) { UI.month = 0; UI.year++; }
  if (UI.month < 0)  { UI.month = 11; UI.year--; }
  updateTopbar(); go(UI.view);
}

function updateTopbar() {
  document.getElementById('month-label').textContent = MESES_C[UI.month] + ' ' + UI.year;
  const t = UI.appName || 'Sonido de Esperanza';
  document.getElementById('app-title-label').textContent = t;
  document.getElementById('page-title').textContent      = t;
  document.getElementById('meta-app-name').content       = t;
}

function showSpinner() {
  document.getElementById('view').innerHTML = `
    <div class="spinner-wrap"><div class="spinner"></div><span>Cargando...</span></div>`;
}

function fmt(n) { return UI.moneda + ' ' + Number(n).toLocaleString('es-DO'); }
function initials(n) { return n.trim().split(/\s+/).map(x => x[0]).join('').toUpperCase().slice(0,2); }

/* ═══════════════════════
   DASHBOARD
   ═══════════════════════ */
async function renderDashboard() {
  const [personas, saldo] = await Promise.all([DB.getPersonas(), DB.calcularSaldo()]);
  const activos = personas.filter(p => p.activo);
  const m = UI.month, y = UI.year;
  const pagosArr = await Promise.all(activos.map(p => DB.getPago(p.id, y, m)));
  const pagados  = pagosArr.filter(Boolean).length;
  const monto    = pagados * UI.cuota;
  const meta     = activos.length * UI.cuota;
  const pct      = activos.length ? Math.round(pagados / activos.length * 100) : 0;
  const pendList = activos.filter((_, i) => !pagosArr[i]);

  let html = `
  <div class="stats-grid three">
    <div class="stat"><div class="stat-val c-blue">${activos.length}</div><div class="stat-label">Miembros</div></div>
    <div class="stat"><div class="stat-val c-green">${pagados}</div><div class="stat-label">Pagaron</div></div>
    <div class="stat"><div class="stat-val c-red">${activos.length - pagados}</div><div class="stat-label">Pendientes</div></div>
  </div>
  <div class="saldo-hero">
    <div>
      <div class="lbl">Saldo en tesorería</div>
      <div class="big">${fmt(saldo)}</div>
    </div>
    <i class="ti ti-piggy-bank" style="font-size:34px;color:var(--gold);opacity:.35"></i>
  </div>
  <div class="prog-wrap">
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:3px">
      <span style="font-size:12px;font-weight:700">${MESES[m]} ${y}</span>
      <span style="font-size:12px;font-weight:700;color:var(--gold);font-family:var(--font-mono)">${pct}%</span>
    </div>
    <div class="prog-bar"><div class="prog-fill" style="width:${pct}%"></div></div>
    <div class="prog-labels"><span>${fmt(monto)}</span><span>Meta ${fmt(meta)}</span></div>
  </div>
  <div class="section-title"><i class="ti ti-alert-triangle" style="color:var(--danger)"></i>Pendientes de pago</div>`;

  if (!pendList.length) {
    html += `<div class="empty" style="padding:22px">
      <i class="ti ti-circle-check" style="color:var(--success);font-size:36px"></i>
      <p style="color:var(--success);font-weight:700">¡Todos pagaron este mes!</p></div>`;
  } else {
    html += pendList.map(p => `
      <div class="pendiente-row">
        <div class="avatar">${initials(p.nombre)}</div>
        <div style="flex:1;min-width:0">
          <div class="person-name">${p.nombre}</div>
          <div class="person-sub">${p.ubicacion || 'Pendiente ' + fmt(UI.cuota)}</div>
        </div>
        <button class="pay-btn unpaid" onclick="App.pagar(${p.id})">
          <i class="ti ti-coin"></i> Pagar
        </button>
      </div>`).join('');
  }
  document.getElementById('view').innerHTML = html;
}

/* ═══════════════════════
   CUOTAS
   ═══════════════════════ */
async function renderCuotas() {
  const personas = await DB.getPersonas();
  const activos  = personas.filter(p => p.activo);
  const m = UI.month, y = UI.year;
  if (!activos.length) {
    document.getElementById('view').innerHTML = `
      <div class="empty"><i class="ti ti-users"></i>
        <p>No hay miembros activos.</p><p class="hint">Ve a Miembros y agrega personas.</p></div>`;
    return;
  }
  const pagosArr = await Promise.all(activos.map(p => DB.getPago(p.id, y, m)));
  document.getElementById('view').innerHTML = activos.map((p, i) => {
    const pagado = !!pagosArr[i], info = pagosArr[i];
    return `
    <div class="person-row">
      <div class="avatar ${pagado ? 'paid' : 'unpaid'}">${initials(p.nombre)}</div>
      <div class="person-info">
        <div class="person-name">${p.nombre}</div>
        <div class="person-sub">${pagado ? '✓ Pagado el ' + info.fecha : 'Sin pagar — ' + fmt(UI.cuota)}</div>
      </div>
      <button class="pay-btn ${pagado ? 'paid' : 'unpaid'}" onclick="${pagado ? `App.quitarPago(${p.id})` : `App.pagar(${p.id})`}">
        <i class="ti ti-${pagado ? 'circle-check' : 'circle-x'}"></i>${pagado ? 'Pagado' : 'Pagar'}
      </button>
    </div>`;
  }).join('');
}

/* ═══════════════════════
   PERSONAS
   ═══════════════════════ */
async function renderPersonas() {
  const personas = await DB.getPersonas();
  personas.sort((a, b) => a.nombre.localeCompare(b.nombre));

  let html = `
  <button class="action-btn primary" onclick="App.showAddPersona()" style="margin-bottom:12px;margin-top:2px">
    <i class="ti ti-user-plus"></i> Agregar miembro
  </button>`;

  if (!personas.length) {
    html += `<div class="empty"><i class="ti ti-users"></i>
      <p>No hay miembros registrados.</p>
      <p class="hint">Toca el botón de arriba para agregar el primero.</p></div>`;
  } else {
    html += personas.map(p => `
    <div class="manage-row">
      <div class="avatar neutral">${initials(p.nombre)}</div>
      <div class="manage-info">
        <div class="person-name">${p.nombre}</div>
        <div class="person-sub">${[p.cedula, p.telefono, p.ubicacion].filter(Boolean).join(' · ') || 'Sin datos adicionales'}</div>
        <span class="badge ${p.activo ? 'on' : 'off'}">${p.activo ? 'Activo' : 'Inactivo'}</span>
      </div>
      <div class="manage-actions">
        <button class="icon-btn" onclick="App.showEditPersona(${p.id})"><i class="ti ti-edit"></i></button>
        <button class="icon-btn" onclick="App.toggleActivo(${p.id})">
          <i class="ti ti-${p.activo ? 'user-off' : 'user-check'}"></i>
        </button>
        <button class="icon-btn del" onclick="App.confirmarEliminar(${p.id})"><i class="ti ti-trash"></i></button>
      </div>
    </div>`).join('');
  }
  document.getElementById('view').innerHTML = html;
}

/* ═══════════════════════
   TESORERÍA
   ═══════════════════════ */
async function renderTesoro() {
  const [movs, pagos, saldo, saldoManual] = await Promise.all([
    DB.getMovimientos(), DB.getPagos(), DB.calcularSaldo(), DB.getConfig('saldoManual', 0),
  ]);
  const totalDon    = movs.filter(m => m.tipo==='donacion').reduce((s,m)=>s+m.monto,0);
  const totalEg     = movs.filter(m => m.tipo==='egreso').reduce((s,m)=>s+m.monto,0);
  const totalCuotas = pagos.reduce((s,p)=>s+p.monto,0);
  const recientes   = [...movs].sort((a,b)=>b.timestamp-a.timestamp).slice(0,40);

  const movsHTML = recientes.length
    ? `<div class="card" style="padding:0 14px">${recientes.map(mv=>`
        <div class="mov-row">
          <div class="mov-icon ${mv.tipo==='egreso'?'eg':mv.tipo==='donacion'?'don':'ing'}">
            <i class="ti ti-${mv.tipo==='egreso'?'arrow-narrow-up':'arrow-narrow-down'}"></i>
          </div>
          <div style="flex:1;min-width:0">
            <div class="person-name">${mv.concepto}</div>
            <div class="person-sub">${mv.fecha} · ${mv.tipo}</div>
          </div>
          <div style="display:flex;align-items:center;gap:6px">
            <div style="font-size:13px;font-weight:700;font-family:var(--font-mono);color:${mv.tipo==='egreso'?'var(--danger)':'var(--success)'}">
              ${mv.tipo==='egreso'?'−':'+'}${fmt(mv.monto)}
            </div>
            <button class="icon-btn del" onclick="App.eliminarMovimiento(${mv.id})" style="width:26px;height:26px;font-size:12px"><i class="ti ti-x"></i></button>
          </div>
        </div>`).join('')}</div>`
    : `<div class="empty" style="padding:20px"><i class="ti ti-receipt"></i><p>Sin movimientos aún</p></div>`;

  document.getElementById('view').innerHTML = `
  <div style="background:linear-gradient(135deg,rgba(212,168,67,.12),rgba(240,201,106,.06));border:1px solid var(--border2);border-radius:var(--radius);padding:16px;margin-bottom:10px;text-align:center">
    <div style="font-size:10px;color:var(--text2);text-transform:uppercase;letter-spacing:.5px;margin-bottom:4px">Saldo total disponible</div>
    <div style="font-size:32px;font-weight:700;font-family:var(--font-mono);color:var(--gold2)">${fmt(saldo)}</div>
    <div style="font-size:10px;color:var(--text2);margin-top:4px">Cuotas + Aportes + Donaciones − Egresos</div>
  </div>
  <div class="stats-grid four" style="gap:7px">
    <div class="stat"><div class="stat-val c-green" style="font-size:14px">${fmt(totalCuotas)}</div><div class="stat-label">Cuotas</div></div>
    <div class="stat"><div class="stat-val c-warn" style="font-size:14px">${fmt(totalDon)}</div><div class="stat-label">Donaciones</div></div>
    <div class="stat"><div class="stat-val c-red" style="font-size:14px">${fmt(totalEg)}</div><div class="stat-label">Egresos</div></div>
    <div class="stat"><div class="stat-val c-blue" style="font-size:14px">${fmt(Number(saldoManual))}</div><div class="stat-label">Inicial</div></div>
  </div>
  <div class="btn-grid-2">
    <button class="action-btn" onclick="App.showAgregarFondo()" style="color:var(--success);border-color:rgba(74,222,128,.25)"><i class="ti ti-plus"></i> Fondos</button>
    <button class="action-btn" onclick="App.showDonacion()" style="color:var(--warn);border-color:rgba(251,191,36,.25)"><i class="ti ti-heart"></i> Donación</button>
    <button class="action-btn" onclick="App.showEgreso()" style="color:var(--danger);border-color:rgba(248,113,113,.25)"><i class="ti ti-minus"></i> Egreso</button>
    <button class="action-btn" onclick="App.showSaldoInicial()" style="color:var(--gold);border-color:var(--border2)"><i class="ti ti-edit"></i> Saldo inicial</button>
  </div>
  <div class="section-title"><i class="ti ti-list"></i>Movimientos recientes</div>
  ${movsHTML}`;
}

/* ═══════════════════════
   MÁS
   ═══════════════════════ */
async function renderMas() {
  const dbOk = !!window.indexedDB;
  document.getElementById('view').innerHTML = `
  <div class="section-title"><i class="ti ti-download"></i>Exportar reportes</div>
  <div class="card">
    <div class="card-hdr">Seleccionar meses y formato</div>
    <button class="action-btn" onclick="App.showExportSheet('excel')" style="margin-top:0">
      <i class="ti ti-file-spreadsheet" style="color:#1d6f42"></i> Exportar a Excel (.xlsx)
    </button>
    <button class="action-btn" onclick="App.showExportSheet('pdf')">
      <i class="ti ti-file-text" style="color:var(--danger)"></i> Exportar a PDF (imprimir)
    </button>
    <button class="action-btn" onclick="App.showExportSheet('csv')">
      <i class="ti ti-file-description" style="color:var(--info)"></i> Exportar a CSV
    </button>
  </div>
  <div class="section-title"><i class="ti ti-settings"></i>Configuración</div>
  <div class="card">
    <div class="config-row">
      <div><div class="config-label">Nombre de la app</div><div class="config-sub">Toca el título arriba para cambiar</div></div>
      <span class="config-val" onclick="App.showNombreEdit()">
        ${UI.appName.length > 14 ? UI.appName.slice(0,14)+'…' : UI.appName}
        <i class="ti ti-pencil" style="font-size:11px"></i>
      </span>
    </div>
    <div class="config-row">
      <div><div class="config-label">Cuota mensual</div></div>
      <span class="config-val" onclick="App.showCuotaEdit()">${fmt(UI.cuota)} <i class="ti ti-pencil" style="font-size:11px"></i></span>
    </div>
    <div class="config-row">
      <div><div class="config-label">Moneda</div></div>
      <span class="config-val" onclick="App.showMonedaEdit()">${UI.moneda} <i class="ti ti-pencil" style="font-size:11px"></i></span>
    </div>
  </div>
  <div class="section-title"><i class="ti ti-database"></i>Base de datos</div>
  <div class="card">
    <div class="config-row">
      <div><div class="config-label">Estado</div><div class="config-sub">IndexedDB — almacenada en tu dispositivo</div></div>
      <span class="db-status ${dbOk?'ok':'err'}"><i class="ti ti-${dbOk?'circle-check':'circle-x'}"></i>${dbOk?'Conectada':'Error'}</span>
    </div>
    <button class="action-btn" onclick="App.exportarJSON()" style="margin-top:4px"><i class="ti ti-database-export"></i> Descargar respaldo</button>
    <button class="action-btn" onclick="App.importarJSON()" style="color:var(--warn);border-color:rgba(251,191,36,.28)"><i class="ti ti-database-import"></i> Restaurar respaldo</button>
  </div>
  <div class="section-title"><i class="ti ti-device-mobile"></i>Instalar en tu teléfono</div>
  <div class="install-card">
    <div style="font-size:13px;font-weight:700;margin-bottom:10px;color:var(--gold)"><i class="ti ti-brand-android"></i> Cómo instalar en Android</div>
    <div class="step"><div class="step-num">1</div><div class="step-text">Copia la carpeta <strong>SonidoEsperanza</strong> completa a tu teléfono</div></div>
    <div class="step"><div class="step-num">2</div><div class="step-text">Abre <strong>Google Chrome</strong> y desde el explorador abre <strong>index.html</strong></div></div>
    <div class="step"><div class="step-num">3</div><div class="step-text">Toca el menú <strong>⋮</strong> → <strong>"Agregar a pantalla de inicio"</strong></div></div>
    <div class="step"><div class="step-num">4</div><div class="step-text">Toca <strong>Agregar</strong> — ¡aparece como app, sin internet!</div></div>
    <div style="background:rgba(212,168,67,.08);border:1px solid var(--border2);border-radius:9px;padding:9px 11px;margin-top:10px;font-size:11px;color:var(--gold)">
      <strong>Cambiar nombre:</strong> Toca el título en la barra superior o ve a Configuración → Nombre de la app.
    </div>
  </div>
  <div class="card danger-zone">
    <div class="card-hdr">Zona de peligro</div>
    <button class="action-btn" onclick="App.borrarTodo()" style="color:var(--danger);border-color:rgba(248,113,113,.28);margin-top:0">
      <i class="ti ti-trash"></i> Borrar todos los datos
    </button>
  </div>`;
}

/* ════════════════════════════════════════════
   ACCIONES — PAGOS
   ════════════════════════════════════════════ */
export async function pagar(personaId) {
  try {
    await DB.registrarPago(personaId, UI.year, UI.month, UI.cuota);
    showToast('✓ Pago registrado', 'success');
    await go(UI.view);
  } catch (e) { showToast('Error: ' + e.message, 'error'); }
}

export async function quitarPago(personaId) {
  showConfirm('¿Quitar este pago?', async () => {
    await DB.quitarPago(personaId, UI.year, UI.month);
    showToast('Pago eliminado');
    await go(UI.view);
  });
}

/* ════════════════════════════════════════════
   ACCIONES — PERSONAS (con validaciones)
   ════════════════════════════════════════════ */
export function showAddPersona() {
  showSheet(`
    <div class="sheet-handle"></div>
    <h3><i class="ti ti-user-plus"></i> Nuevo miembro</h3>

    <div class="field">
      <label>Nombre completo <span style="color:var(--gold)">*</span></label>
      <input id="s-nombre" placeholder="Ej: Juan Pérez" autocomplete="name" maxlength="60">
      <div class="field-hint">Solo letras. Obligatorio.</div>
    </div>

    <div class="field">
      <label>Cédula <span class="field-optional">opcional</span></label>
      <input id="s-cedula" placeholder="001-1234567-8" inputmode="numeric" maxlength="13">
      <div class="field-hint">11 dígitos — formato 001-1234567-8</div>
    </div>

    <div class="field">
      <label>Teléfono <span class="field-optional">opcional</span></label>
      <input id="s-tel" placeholder="809-555-0000" inputmode="numeric" maxlength="12">
      <div class="field-hint">10 dígitos — prefijo 809, 829 o 849</div>
    </div>

    <div class="field">
      <label>Ubicación / Dirección <span class="field-optional">opcional</span></label>
      <input id="s-ubicacion" placeholder="Ej: Calle 5 No. 12, Moca" maxlength="100">
    </div>

    <div class="field">
      <label>Nota <span class="field-optional">opcional</span></label>
      <textarea id="s-nota" placeholder="Información adicional..." maxlength="300"></textarea>
    </div>

    <div class="sheet-btns">
      <button class="btn secondary" onclick="App.closeSheet()">Cancelar</button>
      <button class="btn primary" onclick="App.guardarPersona()"><i class="ti ti-check"></i> Guardar</button>
    </div>`,
    () => {
      bindNombre('s-nombre');
      bindCedula('s-cedula');
      bindTelefono('s-tel');
    }
  );
}

export async function guardarPersona() {
  if (!validatePersonaForm()) { showToast('Corrige los errores en rojo', 'error'); return; }
  try {
    await DB.addPersona({
      nombre:    document.getElementById('s-nombre')?.value.trim(),
      cedula:    document.getElementById('s-cedula')?.value.trim() || null,
      telefono:  document.getElementById('s-tel')?.value.trim()    || null,
      ubicacion: document.getElementById('s-ubicacion')?.value.trim() || null,
      nota:      document.getElementById('s-nota')?.value.trim()   || null,
    });
    closeSheet();
    showToast('Miembro agregado ✓', 'success');
    await go('personas');
  } catch (e) { showToast('Error: ' + e.message, 'error'); }
}

export async function showEditPersona(id) {
  const p = await DB.getPersona(id);
  if (!p) return;
  showSheet(`
    <div class="sheet-handle"></div>
    <h3><i class="ti ti-edit"></i> Editar miembro</h3>

    <div class="field">
      <label>Nombre completo <span style="color:var(--gold)">*</span></label>
      <input id="s-nombre" value="${p.nombre}" maxlength="60">
      <div class="field-hint">Solo letras. Obligatorio.</div>
    </div>

    <div class="field">
      <label>Cédula <span class="field-optional">opcional</span></label>
      <input id="s-cedula" value="${p.cedula || ''}" placeholder="001-1234567-8" inputmode="numeric" maxlength="13">
      <div class="field-hint">11 dígitos — formato 001-1234567-8</div>
    </div>

    <div class="field">
      <label>Teléfono <span class="field-optional">opcional</span></label>
      <input id="s-tel" value="${p.telefono || ''}" placeholder="809-555-0000" inputmode="numeric" maxlength="12">
      <div class="field-hint">10 dígitos — prefijo 809, 829 o 849</div>
    </div>

    <div class="field">
      <label>Ubicación / Dirección <span class="field-optional">opcional</span></label>
      <input id="s-ubicacion" value="${p.ubicacion || ''}" placeholder="Ej: Calle 5 No. 12, Moca" maxlength="100">
    </div>

    <div class="field">
      <label>Nota <span class="field-optional">opcional</span></label>
      <textarea id="s-nota" maxlength="300">${p.nota || ''}</textarea>
    </div>

    <div class="sheet-btns">
      <button class="btn secondary" onclick="App.closeSheet()">Cancelar</button>
      <button class="btn primary" onclick="App.actualizarPersona(${id})"><i class="ti ti-check"></i> Guardar</button>
    </div>`,
    () => {
      bindNombre('s-nombre');
      bindCedula('s-cedula');
      bindTelefono('s-tel');
    }
  );
}

export async function actualizarPersona(id) {
  if (!validatePersonaForm()) { showToast('Corrige los errores en rojo', 'error'); return; }
  try {
    await DB.updatePersona(id, {
      nombre:    document.getElementById('s-nombre')?.value.trim(),
      cedula:    document.getElementById('s-cedula')?.value.trim() || null,
      telefono:  document.getElementById('s-tel')?.value.trim()    || null,
      ubicacion: document.getElementById('s-ubicacion')?.value.trim() || null,
      nota:      document.getElementById('s-nota')?.value.trim()   || null,
    });
    closeSheet();
    showToast('Datos actualizados ✓', 'success');
    await go('personas');
  } catch (e) { showToast('Error: ' + e.message, 'error'); }
}

export async function toggleActivo(id) {
  const p = await DB.togglePersonaActivo(id);
  showToast(p.activo ? 'Miembro activado' : 'Miembro desactivado');
  await go('personas');
}

export function confirmarEliminar(id) {
  showConfirm(
    'Esta acción eliminará al miembro y todos sus pagos. ¿Continuar?',
    async () => { await DB.deletePersona(id); showToast('Miembro eliminado'); await go('personas'); },
    'danger-btn'
  );
}

/* ════════════════════════════════════════════
   ACCIONES — TESORERÍA (con validaciones)
   ════════════════════════════════════════════ */
export function showAgregarFondo() {
  showSheet(`
    <div class="sheet-handle"></div>
    <h3><i class="ti ti-plus"></i> Agregar fondos</h3>
    <div class="field">
      <label>Monto <span style="color:var(--gold)">*</span></label>
      <input id="s-monto" inputmode="decimal" placeholder="Ej: 1500">
      <div class="field-hint">Solo números positivos</div>
    </div>
    <div class="field">
      <label>Concepto <span class="field-optional">opcional</span></label>
      <input id="s-concepto" placeholder="Ej: Aporte especial, colecta..." maxlength="100">
    </div>
    <div class="sheet-btns">
      <button class="btn secondary" onclick="App.closeSheet()">Cancelar</button>
      <button class="btn success-btn" onclick="App.registrarAporte()"><i class="ti ti-check"></i> Registrar</button>
    </div>`,
    () => bindMonto('s-monto')
  );
}

export async function registrarAporte() {
  if (!validateMontoForm('s-monto')) { showToast('Ingresa un monto válido', 'error'); return; }
  const m = parseFloat(document.getElementById('s-monto').value);
  const c = document.getElementById('s-concepto')?.value.trim() || 'Aporte';
  await DB.addMovimiento('ingreso', m, c);
  closeSheet(); showToast('Fondo registrado ✓', 'success'); await go('tesoro');
}

export function showDonacion() {
  showSheet(`
    <div class="sheet-handle"></div>
    <h3><i class="ti ti-heart"></i> Registrar donación</h3>
    <div class="field">
      <label>Donante <span class="field-optional">opcional</span></label>
      <input id="s-donante" placeholder="Nombre o Anónimo" maxlength="60">
      <div class="field-hint">Solo letras</div>
    </div>
    <div class="field">
      <label>Monto <span style="color:var(--gold)">*</span></label>
      <input id="s-monto" inputmode="decimal" placeholder="Ej: 500">
      <div class="field-hint">Solo números positivos</div>
    </div>
    <div class="field">
      <label>Nota <span class="field-optional">opcional</span></label>
      <textarea id="s-nota" placeholder="Descripción opcional..." maxlength="200"></textarea>
    </div>
    <div class="sheet-btns">
      <button class="btn secondary" onclick="App.closeSheet()">Cancelar</button>
      <button class="btn primary" onclick="App.registrarDonacion()"><i class="ti ti-check"></i> Registrar</button>
    </div>`,
    () => {
      bindMonto('s-monto');
      // Donante: bloquear números
      const inp = document.getElementById('s-donante');
      if (inp) inp.addEventListener('input', () => {
        inp.value = inp.value.replace(V.nombre.filter, '');
      });
    }
  );
}

export async function registrarDonacion() {
  if (!validateMontoForm('s-monto')) { showToast('Ingresa un monto válido', 'error'); return; }
  const m    = parseFloat(document.getElementById('s-monto').value);
  const don  = document.getElementById('s-donante')?.value.trim() || 'Anónimo';
  const nota = document.getElementById('s-nota')?.value.trim();
  await DB.addMovimiento('donacion', m, `Donación de ${don}${nota ? ' — ' + nota : ''}`);
  closeSheet(); showToast('Donación registrada ✓', 'success'); await go('tesoro');
}

export function showEgreso() {
  showSheet(`
    <div class="sheet-handle"></div>
    <h3><i class="ti ti-minus"></i> Egreso / Gasto</h3>
    <div class="field">
      <label>Concepto <span style="color:var(--gold)">*</span></label>
      <input id="s-concepto" placeholder="Ej: Pago de servicio, compra..." maxlength="100">
    </div>
    <div class="field">
      <label>Monto <span style="color:var(--gold)">*</span></label>
      <input id="s-monto" inputmode="decimal" placeholder="Ej: 300">
      <div class="field-hint">Solo números positivos</div>
    </div>
    <div class="sheet-btns">
      <button class="btn secondary" onclick="App.closeSheet()">Cancelar</button>
      <button class="btn danger-btn" onclick="App.registrarEgreso()"><i class="ti ti-check"></i> Registrar</button>
    </div>`,
    () => bindMonto('s-monto')
  );
}

export async function registrarEgreso() {
  clearAllErrors();
  const concepto = document.getElementById('s-concepto')?.value.trim();
  if (!concepto) { setError('s-concepto', 'El concepto es obligatorio'); showToast('Escribe el concepto', 'error'); return; }
  if (concepto.length < 3) { setError('s-concepto', 'Mínimo 3 caracteres'); return; }
  if (!validateMontoForm('s-monto')) { showToast('Ingresa un monto válido', 'error'); return; }
  const m = parseFloat(document.getElementById('s-monto').value);
  await DB.addMovimiento('egreso', m, concepto);
  closeSheet(); showToast('Egreso registrado ✓', 'success'); await go('tesoro');
}

export function showSaldoInicial() {
  DB.getConfig('saldoManual', 0).then(actual => {
    showSheet(`
      <div class="sheet-handle"></div>
      <h3><i class="ti ti-edit"></i> Dinero que ya tienes en caja</h3>
      <p style="font-size:12px;color:var(--text2);margin-bottom:12px;line-height:1.5">
        Ingresa el efectivo o dinero que ya tenías antes de empezar a registrar en esta app.
      </p>
      <div class="field">
        <label>Monto en caja (saldo inicial)</label>
        <input id="s-saldo" inputmode="decimal" value="${Number(actual)}">
        <div class="field-hint">Puede ser 0 si no tenías dinero previo</div>
      </div>
      <div class="sheet-btns">
        <button class="btn secondary" onclick="App.closeSheet()">Cancelar</button>
        <button class="btn primary" onclick="App.guardarSaldoInicial()">Guardar</button>
      </div>`,
      () => bindSaldoInicial('s-saldo')
    );
  });
}

export async function guardarSaldoInicial() {
  const v = parseFloat(document.getElementById('s-saldo')?.value);
  if (isNaN(v) || v < 0) { setError('s-saldo', 'Debe ser un número igual o mayor a 0'); return; }
  await DB.setConfig('saldoManual', v);
  closeSheet(); showToast('Saldo inicial guardado ✓', 'success'); await go('tesoro');
}

export async function eliminarMovimiento(id) {
  showConfirm('¿Eliminar este movimiento?', async () => {
    await DB.deleteMovimiento(id); showToast('Eliminado'); await go('tesoro');
  }, 'danger-btn');
}

/* ════════════════════════════════════════════
   CONFIG (con validaciones)
   ════════════════════════════════════════════ */
export function showNombreEdit() {
  showSheet(`
    <div class="sheet-handle"></div>
    <h3><i class="ti ti-pencil"></i> Nombre de la aplicación</h3>
    <p style="font-size:12px;color:var(--text2);margin-bottom:12px;line-height:1.5">
      Este nombre aparece en la barra superior y como título del ícono instalado.
    </p>
    <div class="field">
      <label>Nombre <span style="color:var(--gold)">*</span></label>
      <input id="s-appname" value="${UI.appName}" maxlength="40">
      <div class="field-hint">Entre 2 y 40 caracteres</div>
    </div>
    <div class="sheet-btns">
      <button class="btn secondary" onclick="App.closeSheet()">Cancelar</button>
      <button class="btn primary" onclick="App.guardarNombre()">Guardar</button>
    </div>`,
    () => {
      const inp = document.getElementById('s-appname');
      if (!inp) return;
      inp.addEventListener('input', () => {
        const v = inp.value.trim();
        if (v.length < 2)  setError('s-appname', 'Mínimo 2 caracteres');
        else if (v.length > 40) setError('s-appname', 'Máximo 40 caracteres');
        else clearError('s-appname');
      });
    }
  );
}

export async function guardarNombre() {
  const n = document.getElementById('s-appname')?.value.trim();
  if (!n || n.length < 2) { setError('s-appname', 'Mínimo 2 caracteres'); return; }
  if (n.length > 40)      { setError('s-appname', 'Máximo 40 caracteres'); return; }
  UI.appName = n;
  await DB.setConfig('appName', n);
  closeSheet(); updateTopbar(); showToast('Nombre actualizado ✓', 'success');
}

export function showCuotaEdit() {
  showSheet(`
    <div class="sheet-handle"></div>
    <h3>Cuota mensual</h3>
    <div class="field">
      <label>Monto <span style="color:var(--gold)">*</span></label>
      <input id="s-cuota" inputmode="numeric" value="${UI.cuota}">
      <div class="field-hint">Solo números enteros positivos (máx. 1,000,000)</div>
    </div>
    <div class="sheet-btns">
      <button class="btn secondary" onclick="App.closeSheet()">Cancelar</button>
      <button class="btn primary" onclick="App.guardarCuota()">Guardar</button>
    </div>`,
    () => bindMonto('s-cuota', 1, 1_000_000)
  );
}

export async function guardarCuota() {
  const v = parseInt(document.getElementById('s-cuota')?.value);
  if (!v || v < 1)          { setError('s-cuota', 'Ingresa un monto válido (mínimo 1)'); return; }
  if (v > 1_000_000)        { setError('s-cuota', 'Máximo 1,000,000'); return; }
  UI.cuota = v;
  await DB.setConfig('cuota', v);
  closeSheet(); showToast('Cuota actualizada ✓', 'success'); await go(UI.view);
}

export function showMonedaEdit() {
  const opts = ['RD$','$','€','₡','Q','L','B/','S/'];
  showSheet(`
    <div class="sheet-handle"></div>
    <h3>Moneda</h3>
    <div class="field">
      <label>Símbolo</label>
      <select id="s-moneda">${opts.map(o=>`<option value="${o}" ${UI.moneda===o?'selected':''}>${o}</option>`).join('')}</select>
    </div>
    <div class="sheet-btns">
      <button class="btn secondary" onclick="App.closeSheet()">Cancelar</button>
      <button class="btn primary" onclick="App.guardarMoneda()">Guardar</button>
    </div>`
  );
}

export async function guardarMoneda() {
  UI.moneda = document.getElementById('s-moneda')?.value;
  await DB.setConfig('moneda', UI.moneda);
  closeSheet(); showToast('Moneda actualizada ✓', 'success'); await go(UI.view);
}

/* ════════════════════════════════════════════
   EXPORTACIÓN
   ════════════════════════════════════════════ */
let _expType = 'excel', _expYear = new Date().getFullYear(), _expMeses = {};

export async function showExportSheet(type) {
  _expType = type; _expYear = new Date().getFullYear(); _expMeses = {};
  const pagos = await DB.getPagos();
  const years = [...new Set([new Date().getFullYear(), ...pagos.map(p => p.year)])].sort((a,b)=>b-a);
  const icons  = { excel:'ti-file-spreadsheet', pdf:'ti-file-text', csv:'ti-file-description' };
  const labels = { excel:'Excel (.xlsx)', pdf:'PDF', csv:'CSV' };

  showSheet(`
    <div class="sheet-handle"></div>
    <h3><i class="ti ${icons[type]}"></i> Exportar a ${labels[type]}</h3>
    <div class="field" style="margin-bottom:8px">
      <label>Año</label>
      <div class="year-tabs" id="year-tabs">
        ${years.map(y=>`<div class="year-tab ${y===_expYear?'sel':''}" onclick="App.selYear(${y})">${y}</div>`).join('')}
      </div>
    </div>
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:5px">
      <span style="font-size:10px;font-weight:700;color:var(--text2);text-transform:uppercase;letter-spacing:.5px">Meses a incluir</span>
      <button onclick="App.toggleAllMeses()" style="background:none;border:none;color:var(--gold);font-size:12px;font-weight:700;cursor:pointer" id="toggle-all-btn">Seleccionar todo</button>
    </div>
    <div class="mes-grid" id="mes-grid">
      ${MESES_C.map((mc,i)=>`<div class="mes-check" id="mc-${i}" onclick="App.toggleMes(${i})">${mc}</div>`).join('')}
    </div>
    <div class="card" style="margin-bottom:10px">
      <div class="card-hdr">Incluir en el reporte</div>
      <div class="chk-row"><input type="checkbox" id="inc-cuotas" checked><label for="inc-cuotas">Cuotas y pagos por persona</label></div>
      <div class="chk-row"><input type="checkbox" id="inc-tesoro" checked><label for="inc-tesoro">Movimientos de tesorería</label></div>
      <div class="chk-row"><input type="checkbox" id="inc-resumen" checked><label for="inc-resumen">Hoja de resumen general</label></div>
    </div>
    <div class="sheet-btns">
      <button class="btn secondary" onclick="App.closeSheet()">Cancelar</button>
      <button class="btn primary" onclick="App.runExport()"><i class="ti ti-download"></i> Exportar</button>
    </div>`
  );
}

export function selYear(y) {
  _expYear = y; _expMeses = {};
  document.querySelectorAll('.year-tab').forEach(el => el.classList.toggle('sel', parseInt(el.textContent) === y));
  document.querySelectorAll('.mes-check').forEach(el => el.classList.remove('sel'));
  document.getElementById('toggle-all-btn').textContent = 'Seleccionar todo';
}
export function toggleMes(i) {
  _expMeses[i] = !_expMeses[i];
  document.getElementById('mc-'+i)?.classList.toggle('sel', !!_expMeses[i]);
  const n = Object.values(_expMeses).filter(Boolean).length;
  document.getElementById('toggle-all-btn').textContent = n===12 ? 'Deseleccionar todo' : 'Seleccionar todo';
}
export function toggleAllMeses() {
  const n = Object.values(_expMeses).filter(Boolean).length, v = n!==12;
  for(let i=0;i<12;i++){_expMeses[i]=v; document.getElementById('mc-'+i)?.classList.toggle('sel',v);}
  document.getElementById('toggle-all-btn').textContent = v ? 'Deseleccionar todo' : 'Seleccionar todo';
}

function getMeses() {
  const m = Object.entries(_expMeses).filter(([,v])=>v).map(([k])=>parseInt(k));
  return m.length ? m : [...Array(12).keys()];
}

export async function runExport() {
  const meses = getMeses();
  const ic    = document.getElementById('inc-cuotas')?.checked !== false;
  const it    = document.getElementById('inc-tesoro')?.checked !== false;
  const ir    = document.getElementById('inc-resumen')?.checked !== false;
  closeSheet();
  const [personas, pagos, movs, saldo] = await Promise.all([
    DB.getPersonas(), DB.getPagos(), DB.getMovimientos(), DB.calcularSaldo()
  ]);
  if (_expType==='excel')      doExcel(meses,ic,it,ir,personas,pagos,movs,saldo);
  else if (_expType==='pdf')   doPDF(meses,ic,it,ir,personas,pagos,movs,saldo);
  else                         doCSV(meses,personas,pagos);
}

function doExcel(meses,ic,it,ir,personas,pagos,movs,saldo) {
  if (typeof XLSX==='undefined') { showToast('Cargando XLSX...','warn'); return; }
  const wb=XLSX.utils.book_new(), activos=personas.filter(p=>p.activo), appN=UI.appName;
  const isPaid=(pid,m)=>pagos.some(p=>p.personaId===pid&&p.year===_expYear&&p.month===m);
  if (ir) {
    const rows=[[appN+' — Reporte '+_expYear],[],['Resumen'],
      ['Personas activas',activos.length],['Cuota',UI.cuota],['Moneda',UI.moneda],['Saldo total',saldo],
      ['Exportado',new Date().toLocaleDateString('es-DO')],[],['Mes','Pagaron','Pendientes','Recaudado']];
    meses.forEach(m=>{let pg=0;activos.forEach(p=>{if(isPaid(p.id,m))pg++;});rows.push([MESES[m],pg,activos.length-pg,pg*UI.cuota]);});
    const ws=XLSX.utils.aoa_to_sheet(rows);ws['!cols']=[{wch:28},{wch:12},{wch:12},{wch:14}];
    XLSX.utils.book_append_sheet(wb,'Resumen',ws);
  }
  if (ic) {
    const hdr=['#','Nombre','Cédula','Teléfono','Ubicación',...meses.map(m=>MESES[m].slice(0,3)+' '+_expYear),'Total'];
    const rows=[hdr];
    activos.forEach((p,i)=>{
      let tot=0; const row=[i+1,p.nombre,p.cedula||'',p.telefono||'',p.ubicacion||''];
      meses.forEach(m=>{const pd=isPaid(p.id,m);if(pd)tot+=UI.cuota;row.push(pd?'✓':'');});
      row.push(tot);rows.push(row);
    });
    const ws=XLSX.utils.aoa_to_sheet(rows);ws['!cols']=[{wch:4},{wch:24},{wch:16},{wch:14},{wch:20},...meses.map(()=>({wch:10})),{wch:12}];
    XLSX.utils.book_append_sheet(wb,'Cuotas',ws);
  }
  if (it&&movs.length) {
    const rows=[['Tipo','Concepto','Monto','Fecha']];
    movs.forEach(m=>rows.push([m.tipo,m.concepto,m.monto,m.fecha]));
    rows.push([],[`SALDO TOTAL`,'',saldo,'']);
    const ws=XLSX.utils.aoa_to_sheet(rows);ws['!cols']=[{wch:12},{wch:36},{wch:14},{wch:16}];
    XLSX.utils.book_append_sheet(wb,'Tesorería',ws);
  }
  XLSX.writeFile(wb,`${UI.appName.replace(/\s+/g,'_')}_${_expYear}.xlsx`);
  showToast('Excel exportado ✓','success');
}

function doCSV(meses,personas,pagos) {
  let csv='Nombre,Cédula,Teléfono,Ubicación,Mes,Año,Estado,Monto,Fecha\n';
  personas.filter(p=>p.activo).forEach(p=>{
    meses.forEach(m=>{
      const pago=pagos.find(pg=>pg.personaId===p.id&&pg.year===_expYear&&pg.month===m);
      csv+=`"${p.nombre}","${p.cedula||''}","${p.telefono||''}","${p.ubicacion||''}","${MESES[m]}","${_expYear}","${pago?'Pagado':'Pendiente'}","${pago?UI.cuota:0}","${pago?pago.fecha:''}"\n`;
    });
  });
  dlFile('cuotas_'+_expYear+'.csv','text/csv;charset=utf-8','\uFEFF'+csv);
  showToast('CSV exportado ✓','success');
}

function doPDF(meses,ic,it,ir,personas,pagos,movs,saldo) {
  const appN=UI.appName, activos=personas.filter(p=>p.activo);
  const isPaid=(pid,m)=>pagos.find(p=>p.personaId===pid&&p.year===_expYear&&p.month===m);
  let html=`<!DOCTYPE html><html><head><meta charset="UTF-8"><title>${appN} — ${_expYear}</title>
  <style>*{box-sizing:border-box;margin:0;padding:0}body{font-family:Arial,sans-serif;font-size:11px;color:#111;padding:14mm}
  h1{font-size:17px;margin-bottom:3px}h2{font-size:12px;margin:12px 0 5px;border-bottom:1px solid #ddd;padding-bottom:3px}
  .sub{font-size:10px;color:#666;margin-bottom:10px}table{width:100%;border-collapse:collapse;margin-bottom:10px;font-size:10px}
  th{background:#1a1f2e;color:#fff;padding:5px 7px;text-align:left}td{padding:4px 7px;border-bottom:1px solid #eee}
  tr:nth-child(even)td{background:#f9f9f9}.ok{color:#15803d;font-weight:700}.no{color:#dc2626}
  .foot td{background:#fef3c7;font-weight:700;border-top:2px solid #92400e}
  .boxes{display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;margin-bottom:11px}
  .box{border:1px solid #ddd;border-radius:5px;padding:9px;text-align:center}
  .box .v{font-size:17px;font-weight:700}.box .l{font-size:9px;color:#666;text-transform:uppercase}
  @media print{body{padding:8mm}}</style></head><body>`;
  html+=`<h1>${appN}</h1><div class="sub">Reporte ${_expYear} · ${meses.map(m=>MESES[m]).join(', ')} · ${new Date().toLocaleDateString('es-DO')}</div>`;
  if (ir) {
    let rec=0;meses.forEach(m=>activos.forEach(p=>{if(isPaid(p.id,m))rec+=UI.cuota;}));
    html+=`<div class="boxes">
      <div class="box"><div class="v" style="color:#1d4ed8">${activos.length}</div><div class="l">Miembros activos</div></div>
      <div class="box"><div class="v" style="color:#15803d">${UI.moneda} ${rec.toLocaleString('es-DO')}</div><div class="l">Total recaudado</div></div>
      <div class="box"><div class="v" style="color:#92400e">${UI.moneda} ${saldo.toLocaleString('es-DO')}</div><div class="l">Saldo en caja</div></div></div>`;
  }
  if (ic) {
    meses.forEach(m=>{
      let pg=0,pnd=0;activos.forEach(p=>{isPaid(p.id,m)?pg++:pnd++;});
      html+=`<h2>${MESES[m]} ${_expYear} — Pagaron: ${pg} · Pendientes: ${pnd}</h2>
      <table><thead><tr><th>#</th><th>Nombre</th><th>Cédula</th><th>Ubicación</th><th>Estado</th><th>Monto</th><th>Fecha</th></tr></thead><tbody>`;
      activos.forEach((p,i)=>{
        const pago=isPaid(p.id,m);
        html+=`<tr><td>${i+1}</td><td>${p.nombre}</td><td>${p.cedula||'—'}</td><td>${p.ubicacion||'—'}</td>
          <td class="${pago?'ok':'no'}">${pago?'✓ Pagado':'Pendiente'}</td>
          <td>${pago?UI.moneda+' '+UI.cuota:''}</td><td>${pago?pago.fecha:''}</td></tr>`;
      });
      html+=`<tr class="foot"><td colspan="5">Total</td><td>${UI.moneda} ${(pg*UI.cuota).toLocaleString('es-DO')}</td><td></td></tr>`;
      html+='</tbody></table>';
    });
  }
  if (it&&movs.length) {
    html+=`<h2>Tesorería</h2><table><thead><tr><th>Tipo</th><th>Concepto</th><th>Monto</th><th>Fecha</th></tr></thead><tbody>`;
    movs.forEach(mv=>{
      const pos=mv.tipo!=='egreso';
      html+=`<tr><td>${mv.tipo}</td><td>${mv.concepto}</td><td style="color:${pos?'#15803d':'#dc2626'};font-weight:700">${pos?'+':'−'}${UI.moneda} ${mv.monto.toLocaleString('es-DO')}</td><td>${mv.fecha}</td></tr>`;
    });
    html+=`<tr class="foot"><td colspan="2">Saldo total</td><td>${UI.moneda} ${saldo.toLocaleString('es-DO')}</td><td></td></tr></tbody></table>`;
  }
  html+=`<div style="margin-top:12px;font-size:9px;color:#aaa;border-top:1px solid #eee;padding-top:5px">${appN} · ${new Date().toLocaleDateString('es-DO')}</div></body></html>`;
  const w=window.open('','_blank','width=820,height=640');
  if(w){w.document.write(html);w.document.close();setTimeout(()=>{w.focus();w.print();},700);showToast('PDF listo ✓','success');}
  else{dlFile('reporte_'+_expYear+'.html','text/html',html);showToast('Descarga el archivo e imprímelo','warn');}
}

/* ════════════════════════════════════════════
   DATOS — BACKUP
   ════════════════════════════════════════════ */
export async function exportarJSON() {
  const data=await DB.exportarTodo();
  dlFile(`respaldo_${UI.appName.replace(/\s+/g,'_')}.json`,'application/json',JSON.stringify(data,null,2));
  showToast('Respaldo descargado ✓','success');
}
export function importarJSON() {
  showConfirm('¿Restaurar un respaldo? Reemplazará TODOS los datos actuales.',()=>{
    const inp=document.createElement('input');inp.type='file';inp.accept='.json';
    inp.onchange=async e=>{
      const f=e.target.files[0];if(!f)return;
      const r=new FileReader();
      r.onload=async ev=>{
        try{
          const data=JSON.parse(ev.target.result);
          await DB.importarTodo(data);
          UI.appName=await DB.getConfig('appName','Sonido de Esperanza');
          UI.cuota=await DB.getConfig('cuota',500);
          UI.moneda=await DB.getConfig('moneda','RD$');
          updateTopbar();await go('dashboard');showToast('Respaldo restaurado ✓','success');
        }catch{showToast('Archivo inválido','error');}
      };r.readAsText(f);
    };inp.click();
  });
}
export function borrarTodo() {
  showConfirm('¿BORRAR TODOS LOS DATOS? Esta acción no se puede deshacer.',async()=>{
    await DB.importarTodo({personas:[],pagos:[],movimientos:[],config:[]});
    UI.appName='Sonido de Esperanza';UI.cuota=500;UI.moneda='RD$';
    updateTopbar();await go('dashboard');showToast('Datos borrados');
  },'danger-btn');
}

/* ════════════════════════════════════════════
   UI HELPERS
   ════════════════════════════════════════════ */
export function showSheet(html, afterRender) {
  document.getElementById('overlay-content').innerHTML = `<div class="sheet">${html}</div>`;
  document.getElementById('overlay').className = 'overlay';
  document.getElementById('overlay').onclick = e => { if (e.target.id==='overlay') closeSheet(); };
  // Ejecutar bindings de validación después del render
  setTimeout(() => {
    if (afterRender) afterRender();
    document.querySelector('.sheet input:not([type=checkbox])')?.focus();
  }, 80);
}

export function closeSheet() {
  document.getElementById('overlay').className = 'overlay hidden';
}

export function showConfirm(msg, cb, btnClass='primary') {
  document.getElementById('overlay-content').innerHTML = `
    <div class="confirm-wrap">
      <div class="confirm-box">
        <h4>¿Estás seguro?</h4>
        <p>${msg}</p>
        <div class="sheet-btns">
          <button class="btn secondary" onclick="App.closeSheet()">Cancelar</button>
          <button class="btn ${btnClass}" id="cok">Confirmar</button>
        </div>
      </div>
    </div>`;
  document.getElementById('overlay').className = 'overlay';
  document.getElementById('cok').onclick = () => { closeSheet(); cb(); };
  document.getElementById('overlay').onclick = e => { if (e.target.id==='overlay') closeSheet(); };
}

let _toastT;
export function showToast(msg, type='') {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.className   = 'toast show' + (type ? ' ' + type : '');
  clearTimeout(_toastT);
  _toastT = setTimeout(() => { t.className = 'toast'; }, 2800);
}

function dlFile(filename, type, content) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([content], { type }));
  a.download = filename; a.click();
}
