const fs = require('fs');
const path = require('path');

const URL_INVENTARIO = process.env.INVENTARIO_URL || '';
const LLAVE = process.env.INVENTARIO_API_KEY || '';
const ENCABEZADO = process.env.INVENTARIO_HEADER || 'x-api-key';
const ARCHIVO = path.join(__dirname, '..', 'inventario-mx.json');
const REPORTE = path.join(__dirname, '..', 'inventario-sin-empatar.json');

const BASE = 'https://docs.google.com/spreadsheets/d/e/2PACX-1vRH5QGmUxpghfQ4ksUmtL-79fJkke-pq7xBI7Pbv63H9DiJzksny0XSyOJzgJxKlxgM0ALjFD2FegOS/pub';
const URL_PRODUCTOS = `${BASE}?gid=0&single=true&output=csv`;
const URL_VARIANTES = `${BASE}?gid=1834938244&single=true&output=csv`;

function clave(texto) {
  return String(texto || '').replace(/\|/g, ' ').trim().replace(/\s+/g, ' ').toLowerCase();
}

async function pedir(url, opciones) {
  for (let intento = 1; intento <= 4; intento++) {
    try {
      const r = await fetch(url, opciones);
      if (r.ok) return r;
      if (r.status === 401 || r.status === 403) throw new Error('El sistema de inventario rechazó la llave (HTTP ' + r.status + ').');
    } catch (e) {
      if (/rechaz/.test(e.message)) throw e;
    }
    await new Promise(res => setTimeout(res, 2000 * intento));
  }
  throw new Error('No se pudo leer ' + url.split('?')[0]);
}

function parsearCsv(texto) {
  const resultado = [];
  let fila = [];
  let celda = '';
  let comillas = false;
  for (let i = 0; i < texto.length; i++) {
    const c = texto[i];
    const s = texto[i + 1];
    if (c === '"' && comillas && s === '"') { celda += '"'; i++; continue; }
    if (c === '"') { comillas = !comillas; continue; }
    if (c === ',' && !comillas) { fila.push(celda.trim()); celda = ''; continue; }
    if ((c === '\n' || c === '\r') && !comillas) {
      if (c === '\r' && s === '\n') i++;
      fila.push(celda.trim());
      if (fila.some(v => v !== '')) resultado.push(fila);
      fila = [];
      celda = '';
      continue;
    }
    celda += c;
  }
  fila.push(celda.trim());
  if (fila.some(v => v !== '')) resultado.push(fila);
  const [encabezados, ...filas] = resultado;
  return filas.map(f => Object.fromEntries(encabezados.map((h, i) => [h, f[i] || ''])));
}

async function leerInventario() {
  const items = [];
  let url = URL_INVENTARIO;
  for (let pagina = 1; url && pagina <= 60; pagina++) {
    const r = await pedir(url, { headers: { [ENCABEZADO]: LLAVE, accept: 'application/json' } });
    const json = await r.json();
    items.push(...(Array.isArray(json.items) ? json.items : []));
    const siguiente = json.next || json.nextPage || '';
    url = typeof siguiente === 'string' && siguiente ? new URL(siguiente, url).toString() : '';
  }
  return items;
}

async function reporte(nombresInventario, coloresInventario) {
  try {
    const [p, v] = await Promise.all([
      pedir(URL_PRODUCTOS).then(r => r.text()),
      pedir(URL_VARIANTES).then(r => r.text())
    ]);
    const productos = parsearCsv(p).filter(x => /^(si|sí|true|1)$/i.test(x.activo || '') && String(x.categoria || '').trim().toLowerCase() !== 'propio');
    const variantes = parsearCsv(v).filter(x => /^(si|sí|true|1)$/i.test(x.activo || ''));
    const sinNombre = [];
    const sinColor = [];
    productos.forEach(prod => {
      const n = clave(prod.nombre);
      if (!nombresInventario.has(n)) { sinNombre.push(prod.nombre); return; }
      variantes.filter(x => x.producto_slug === prod.slug).forEach(x => {
        if (x.color && !['unico', 'único'].includes(x.color.trim().toLowerCase()) && !coloresInventario.has(n + '|' + clave(x.color))) {
          sinColor.push(prod.nombre + ' — ' + x.color);
        }
      });
    });
    fs.writeFileSync(REPORTE, JSON.stringify({ actualizado: new Date().toISOString(), productos_sin_empatar: sinNombre, colores_sin_empatar: sinColor }, null, 1));
    console.log(`Sin empatar: ${sinNombre.length} productos, ${sinColor.length} colores.`);
  } catch (e) {
    console.log('No se pudo armar el reporte de productos sin empatar: ' + e.message);
  }
}

(async () => {
  if (!URL_INVENTARIO || !LLAVE) {
    console.log('INVENTARIO_URL o INVENTARIO_API_KEY no están configurados; se omite.');
    return;
  }

  const todos = await leerInventario();
  const activos = todos.filter(i => i && i.isActive !== false && i.productName);

  if (activos.length < 1) throw new Error('El inventario llegó vacío.');

  const e = {};
  const o = {};
  const nombres = new Set();
  const colores = new Set();

  activos.forEach(i => {
    const n = clave(i.productName);
    const c = clave(i.color);
    const t = clave(i.size);
    const base = `${n}|${c}|${t}`;
    const cantidad = Math.max(0, Number(i.available) || 0);
    e[base] = (e[base] || 0) + cantidad;
    nombres.add(n);
    colores.add(`${n}|${c}`);
    const partes = String(i.options || '').split('·').map(x => clave(x)).filter(Boolean);
    const extras = partes.filter(x => x !== c && x !== t);
    if (extras.length) {
      const k = `${base}|${extras.join(' · ')}`;
      o[k] = (o[k] || 0) + cantidad;
    }
  });

  if (fs.existsSync(ARCHIVO)) {
    try {
      const anterior = JSON.parse(fs.readFileSync(ARCHIVO, 'utf8'));
      if (Object.keys(e).length < Object.keys(anterior.e || {}).length * 0.6) {
        console.log('Hay muchos menos artículos que antes; no se actualiza.');
        return;
      }
    } catch (x) {}
  }

  const nuevo = JSON.stringify({ e, o });
  let previo = '';
  if (fs.existsSync(ARCHIVO)) {
    try { previo = JSON.stringify({ e: JSON.parse(fs.readFileSync(ARCHIVO, 'utf8')).e, o: JSON.parse(fs.readFileSync(ARCHIVO, 'utf8')).o }); } catch (x) {}
  }

  if (previo !== nuevo) {
    fs.writeFileSync(ARCHIVO, JSON.stringify({ actualizado: new Date().toISOString(), e, o }));
    console.log(`Inventario actualizado: ${Object.keys(e).length} artículos.`);
  } else {
    console.log('Sin cambios.');
  }

  await reporte(nombres, colores);
})().catch(err => {
  console.error(err.message);
  process.exit(1);
});