/* ═══════════════════════════════════════════════════
   db.js — Base de datos IndexedDB para Sonido de Esperanza
   Stores: personas, pagos, movimientos, config
   ═══════════════════════════════════════════════════ */

const DB_NAME    = 'sonido_esperanza';
const DB_VERSION = 1;

let _db = null;

/* ── Abrir / inicializar la BD ── */
export function openDB() {
  return new Promise((resolve, reject) => {
    if (_db) { resolve(_db); return; }

    const req = indexedDB.open(DB_NAME, DB_VERSION);

    req.onupgradeneeded = (e) => {
      const db = e.target.result;

      /* ── Personas ── */
      if (!db.objectStoreNames.contains('personas')) {
        const ps = db.createObjectStore('personas', { keyPath: 'id', autoIncrement: true });
        ps.createIndex('nombre',    'nombre',    { unique: false });
        ps.createIndex('activo',    'activo',    { unique: false });
      }

      /* ── Pagos ── */
      if (!db.objectStoreNames.contains('pagos')) {
        const pg = db.createObjectStore('pagos', { keyPath: 'id', autoIncrement: true });
        pg.createIndex('personaId', 'personaId', { unique: false });
        pg.createIndex('clave',     'clave',     { unique: true  }); // "pid_year_month"
      }

      /* ── Movimientos de tesorería ── */
      if (!db.objectStoreNames.contains('movimientos')) {
        const mv = db.createObjectStore('movimientos', { keyPath: 'id', autoIncrement: true });
        mv.createIndex('tipo', 'tipo', { unique: false });
      }

      /* ── Configuración (clave-valor) ── */
      if (!db.objectStoreNames.contains('config')) {
        db.createObjectStore('config', { keyPath: 'key' });
      }
    };

    req.onsuccess  = (e) => { _db = e.target.result; resolve(_db); };
    req.onerror    = (e) => reject(e.target.error);
  });
}

/* ═══════════════════════
   Helpers internos
   ═══════════════════════ */
function tx(storeName, mode = 'readonly') {
  return _db.transaction(storeName, mode).objectStore(storeName);
}

function promisify(req) {
  return new Promise((res, rej) => {
    req.onsuccess = (e) => res(e.target.result);
    req.onerror   = (e) => rej(e.target.error);
  });
}

function getAll(storeName) {
  return promisify(tx(storeName).getAll());
}

function getOne(storeName, key) {
  return promisify(tx(storeName).get(key));
}

function put(storeName, value) {
  return promisify(tx(storeName, 'readwrite').put(value));
}

function add(storeName, value) {
  return promisify(tx(storeName, 'readwrite').add(value));
}

function del(storeName, key) {
  return promisify(tx(storeName, 'readwrite').delete(key));
}

/* ═══════════════════════
   API — CONFIG
   ═══════════════════════ */
export async function getConfig(key, defaultVal = null) {
  try {
    const row = await getOne('config', key);
    return row ? row.value : defaultVal;
  } catch { return defaultVal; }
}

export async function setConfig(key, value) {
  return put('config', { key, value });
}

/* ═══════════════════════
   API — PERSONAS
   ═══════════════════════ */
export async function getPersonas() {
  return getAll('personas');
}

export async function getPersona(id) {
  return getOne('personas', id);
}

export async function addPersona(data) {
  /* Solo nombre es obligatorio */
  const persona = {
    nombre:    data.nombre.trim(),
    cedula:    data.cedula    ? data.cedula.trim()    : null,
    telefono:  data.telefono  ? data.telefono.trim()  : null,
    ubicacion: data.ubicacion ? data.ubicacion.trim() : null,
    nota:      data.nota      ? data.nota.trim()      : null,
    activo:    true,
    creado:    new Date().toISOString(),
  };
  const id = await add('personas', persona);
  return { ...persona, id };
}

export async function updatePersona(id, data) {
  const existing = await getOne('personas', id);
  if (!existing) throw new Error('Persona no encontrada');
  const updated = {
    ...existing,
    nombre:    data.nombre.trim(),
    cedula:    data.cedula    ? data.cedula.trim()    : null,
    telefono:  data.telefono  ? data.telefono.trim()  : null,
    ubicacion: data.ubicacion ? data.ubicacion.trim() : null,
    nota:      data.nota      ? data.nota.trim()      : null,
    actualizado: new Date().toISOString(),
  };
  await put('personas', updated);
  return updated;
}

export async function togglePersonaActivo(id) {
  const p = await getOne('personas', id);
  if (!p) throw new Error('No encontrada');
  p.activo = !p.activo;
  await put('personas', p);
  return p;
}

export async function deletePersona(id) {
  /* Eliminar también sus pagos */
  const pagos = await getPagosByPersona(id);
  const store = tx('pagos', 'readwrite');
  await Promise.all(pagos.map(pg => promisify(store.delete(pg.id))));
  return del('personas', id);
}

/* ═══════════════════════
   API — PAGOS
   ═══════════════════════ */
export function pagoKey(personaId, year, month) {
  return `${personaId}_${year}_${month}`;
}

export async function getPagos() {
  return getAll('pagos');
}

export async function getPagosByPersona(personaId) {
  const all = await getAll('pagos');
  return all.filter(p => p.personaId === personaId);
}

export async function getPago(personaId, year, month) {
  /* Busca por índice de clave única */
  return new Promise((res, rej) => {
    const store = tx('pagos');
    const idx   = store.index('clave');
    const req   = idx.get(pagoKey(personaId, year, month));
    req.onsuccess = e => res(e.target.result || null);
    req.onerror   = e => rej(e.target.error);
  });
}

export async function registrarPago(personaId, year, month, monto) {
  const existing = await getPago(personaId, year, month);
  if (existing) return existing;          // ya existe, no duplicar
  const pago = {
    personaId,
    year,
    month,
    clave:  pagoKey(personaId, year, month),
    monto,
    fecha:  new Date().toLocaleDateString('es-DO'),
    timestamp: Date.now(),
  };
  const id = await add('pagos', pago);
  return { ...pago, id };
}

export async function quitarPago(personaId, year, month) {
  const existing = await getPago(personaId, year, month);
  if (existing) await del('pagos', existing.id);
}

/* ═══════════════════════
   API — MOVIMIENTOS
   ═══════════════════════ */
export async function getMovimientos() {
  return getAll('movimientos');
}

export async function addMovimiento(tipo, monto, concepto) {
  const mov = {
    tipo,
    monto,
    concepto: concepto || tipo,
    fecha: new Date().toLocaleDateString('es-DO'),
    timestamp: Date.now(),
  };
  const id = await add('movimientos', mov);
  return { ...mov, id };
}

export async function deleteMovimiento(id) {
  return del('movimientos', id);
}

/* ═══════════════════════
   API — RESUMEN / SALDO
   ═══════════════════════ */
export async function calcularSaldo() {
  const [movs, pagos, saldoInicial] = await Promise.all([
    getMovimientos(),
    getPagos(),
    getConfig('saldoManual', 0),
  ]);

  let total = Number(saldoInicial) || 0;

  movs.forEach(m => {
    if (m.tipo === 'egreso') total -= m.monto;
    else total += m.monto;
  });

  pagos.forEach(p => total += p.monto);

  return total;
}

/* ═══════════════════════
   API — EXPORT (datos crudos)
   ═══════════════════════ */
export async function exportarTodo() {
  const [personas, pagos, movimientos, config] = await Promise.all([
    getAll('personas'),
    getAll('pagos'),
    getAll('movimientos'),
    getAll('config'),
  ]);
  return { personas, pagos, movimientos, config, exportado: new Date().toISOString() };
}

export async function importarTodo(data) {
  /* Limpia y reimporta todo */
  const stores = ['personas', 'pagos', 'movimientos', 'config'];

  for (const name of stores) {
    await new Promise((res, rej) => {
      const req = tx(name, 'readwrite').clear();
      req.onsuccess = res;
      req.onerror   = e => rej(e.target.error);
    });
  }

  const ops = [
    ...(data.personas    || []).map(r => add('personas',    r)),
    ...(data.pagos       || []).map(r => add('pagos',       r)),
    ...(data.movimientos || []).map(r => add('movimientos', r)),
    ...(data.config      || []).map(r => put('config',      r)),
  ];

  await Promise.all(ops);
}
