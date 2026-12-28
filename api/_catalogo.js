const PRODUCTOS_CSV_URL =
  'https://docs.google.com/spreadsheets/d/e/2PACX-1vRH5QGmUxpghfQ4ksUmtL-79fJkke-pq7xBI7Pbv63H9DiJzksny0XSyOJzgJxKlxgM0ALjFD2FegOS/pub?gid=0&single=true&output=csv';

const VARIANTES_CSV_URL =
  'https://docs.google.com/spreadsheets/d/e/2PACX-1vRH5QGmUxpghfQ4ksUmtL-79fJkke-pq7xBI7Pbv63H9DiJzksny0XSyOJzgJxKlxgM0ALjFD2FegOS/pub?gid=1834938244&single=true&output=csv';

let cache = { datos: null, hasta: 0 };

function parsearCsv(texto) {
  const filas = [];
  let fila = [];
  let campo = '';
  let enComillas = false;
  const limpio = texto.replace(/^\uFEFF/, '');

  for (let i = 0; i < limpio.length; i++) {
    const c = limpio[i];

    if (enComillas) {
      if (c === '"') {
        if (limpio[i + 1] === '"') {
          campo += '"';
          i++;
        } else {
          enComillas = false;
        }
      } else {
        campo += c;
      }
    } else if (c === '"') {
      enComillas = true;
    } else if (c === ',') {
      fila.push(campo);
      campo = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && limpio[i + 1] === '\n') i++;
      fila.push(campo);
      campo = '';
      filas.push(fila);
      fila = [];
    } else {
      campo += c;
    }
  }

  if (campo !== '' || fila.length) {
    fila.push(campo);
    filas.push(fila);
  }

  if (!filas.length) return [];

  const columnas = filas[0].map(nombre => nombre.trim());

  return filas
    .slice(1)
    .filter(f => f.some(valor => valor.trim() !== ''))
    .map(f => {
      const objeto = {};
      columnas.forEach((columna, i) => {
        objeto[columna] = (f[i] || '').trim();
      });
      return objeto;
    });
}

async function leerCsv(url) {
  const respuesta = await fetch(url);

  if (!respuesta.ok) {
    throw new Error('No se pudo leer el catálogo de productos.');
  }

  return parsearCsv(await respuesta.text());
}

async function cargarCatalogo() {
  if (cache.datos && Date.now() < cache.hasta) {
    return cache.datos;
  }

  const [productos, variantes] = await Promise.all([
    leerCsv(PRODUCTOS_CSV_URL),
    leerCsv(VARIANTES_CSV_URL)
  ]);

  cache = { datos: { productos, variantes }, hasta: Date.now() + 60 * 1000 };
  return cache.datos;
}

function normalizar(texto) {
  return String(texto || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase();
}

function numero(valor) {
  return Number(String(valor || '').replace(/[^0-9.\-]/g, ''));
}

function errorCatalogo(mensaje, status = 400) {
  const error = new Error(mensaje);
  error.status = status;
  error.paraCliente = true;
  return error;
}

let cacheMaximilian = { datos: null, hasta: 0 };

async function leerMaximilian() {
  if (cacheMaximilian.datos && Date.now() < cacheMaximilian.hasta) return cacheMaximilian.datos;

  const todos = [];
  for (let pagina = 1; pagina <= 6; pagina++) {
    const controlador = new AbortController();
    const reloj = setTimeout(() => controlador.abort(), 4000);
    try {
      const r = await fetch(`https://maximilianequestrian.com/products.json?limit=250&page=${pagina}`, {
        signal: controlador.signal,
        headers: { accept: 'application/json' }
      });
      if (!r.ok) return null;
      const lista = (await r.json()).products || [];
      todos.push(...lista);
      if (lista.length < 250) break;
    } catch (e) {
      return null;
    } finally {
      clearTimeout(reloj);
    }
  }

  cacheMaximilian = { datos: todos, hasta: Date.now() + 2 * 60 * 1000 };
  return todos;
}

function claveTitulo(texto) {
  return String(texto || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '');
}

async function tallaAgotadaEnMaximilian(nombre, color, handle, talla, grip, belt) {
  const lista = await leerMaximilian();
  if (!lista) return false;

  const h = String(handle || '').trim().toLowerCase();
  const claves = [claveTitulo(`${nombre} (${color})`), claveTitulo(`${nombre} ${color}`)];
  const mx = (h && lista.find(p => p.handle === h)) || lista.find(p => claves.includes(claveTitulo(p.title)));
  if (!mx || !(mx.variants || []).length) return false;

  const claveColor = claveTitulo(color);
  const deColor = mx.variants.filter(v => [v.option1, v.option2, v.option3].some(o => claveTitulo(o) === claveColor));
  const variantesColor = deColor.length ? deColor : mx.variants;
  const claveGrip = claveTitulo(grip);
  const deGrip = claveGrip
    ? variantesColor.filter(v => [v.option1, v.option2, v.option3].some(o => claveTitulo(o) === claveGrip))
    : [];
  const variantesGrip = deGrip.length ? deGrip : variantesColor;
  const claveBelt = claveTitulo(belt);
  const deBelt = claveBelt
    ? variantesGrip.filter(v => [v.option1, v.option2, v.option3].some(o => claveTitulo(o) === claveBelt))
    : [];
  const variantesBase = deBelt.length ? deBelt : variantesGrip;

  const clave = claveTitulo(talla);
  const coinciden = clave
    ? variantesBase.filter(v => [v.option1, v.option2, v.option3].some(o => claveTitulo(String(o || '').split('(')[0]) === clave))
    : [];
  const revisar = coinciden.length ? coinciden : variantesBase;

  return revisar.every(v => !v.available);
}

let cacheInventarioMx = { datos: null, hasta: 0 };

async function leerInventarioMx() {
  if (cacheInventarioMx.datos && Date.now() < cacheInventarioMx.hasta) return cacheInventarioMx.datos;
  const controlador = new AbortController();
  const reloj = setTimeout(() => controlador.abort(), 4000);
  try {
    const r = await fetch('https://www.inequestrian.com.mx/inventario-mx.json', { signal: controlador.signal });
    if (!r.ok) return null;
    const json = await r.json();
    if (!json || !json.e) return null;
    const datos = { e: json.e, o: json.o || {}, nombres: new Set(), colores: new Set() };
    Object.keys(json.e).forEach(k => {
      const [n, c] = k.split('|');
      datos.nombres.add(n);
      datos.colores.add(n + '|' + c);
    });
    cacheInventarioMx = { datos, hasta: Date.now() + 2 * 60 * 1000 };
    return datos;
  } catch (e) {
    return null;
  } finally {
    clearTimeout(reloj);
  }
}

function claveInv(texto) {
  return String(texto || '').replace(/\|/g, ' ').trim().replace(/\s+/g, ' ').toLowerCase();
}

function textoPlano(texto) {
  return String(texto || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();
}

function consultarInventarioMx(inv, nombre, color, talla, grip, belt) {
  const n = claveInv(nombre);
  if (!inv) return null;
  if (!inv.nombres.has(n)) return false;

  const sinColor = !color || ['unico', 'color unico', 'sin color'].includes(textoPlano(color));
  const c = claveInv(color);
  if (!sinColor && !inv.colores.has(n + '|' + c)) return false;

  const sinTalla = !talla || ['sin talla', 'unica', 'talla unica', 'unitalla', 'one size', 'talla one size'].includes(textoPlano(talla));
  const t = claveInv(talla);
  const extras = [claveInv(grip), claveInv(belt)].filter(Boolean);
  const candidatos = [extras.join(' · ')].concat(extras.length > 1 ? [extras[0]] : []).filter(Boolean);

  let total = 0;
  let existe = false;
  Object.keys(inv.e).forEach(k => {
    const [kn, kc, kt] = k.split('|');
    if (kn !== n) return;
    if (!sinColor && kc !== c) return;
    if (!sinTalla && kt !== t) return;
    existe = true;
    let cantidad = inv.e[k];
    for (const extra of candidatos) {
      const clave = k + '|' + extra;
      if (clave in inv.o) { cantidad = inv.o[clave]; break; }
    }
    total += Number(cantidad) || 0;
  });

  return existe ? total > 0 : false;
}

function tieneExcepcionMx(fila) {
  const limpiar = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();
  const clave = Object.keys(fila || {}).find(k => /^ex[a-z]*cion$/.test(limpiar(k)));
  return clave ? /^(si|1|true|x)$/.test(limpiar(fila[clave])) : false;
}

async function calcularOrigenPedido(productosPedido) {
  try {
    const [{ productos }, inv] = await Promise.all([cargarCatalogo(), leerInventarioMx()]);
    let hayEspana = false;
    let hayDesconocido = false;
    let hayMexico = false;

    (productosPedido || []).forEach(item => {
      const nombre = claveInv(item.nombre);
      const producto = productos.find(p => claveInv(p.nombre) === nombre);
      if (!producto) { hayDesconocido = true; return; }
      const propio = String(producto.categoria || '').trim().toLowerCase() === 'propio';
      const inmediato = /peluche/i.test(producto.nombre || '') || /^(si|sí|1|true)$/i.test(String(producto.entrega_inmediata || '').trim());
      if (propio || inmediato || tieneExcepcionMx(producto)) { hayMexico = true; return; }
      const hay = consultarInventarioMx(inv, producto.nombre, item.color, item.talla, item.grip, item.belt);
      if (hay === null) hayDesconocido = true;
      else if (hay) hayMexico = true;
      else hayEspana = true;
    });

    if (hayEspana) return 'España';
    if (hayMexico && !hayDesconocido) return 'México';
    return '';
  } catch (error) {
    return '';
  }
}

const COSTO_ENVIO = 280;
const ENVIO_GRATIS_DESDE = 5000;

function normalizarTipoEntrega(tipo) {
  return String(tipo || '').toLowerCase() === 'tienda' ? 'tienda' : 'envio';
}

function calcularEnvio(subtotal, tipo) {
  if (normalizarTipoEntrega(tipo) === 'tienda') return 0;
  if (!(Number(subtotal) > 0)) return 0;
  return Number(subtotal) >= ENVIO_GRATIS_DESDE ? 0 : COSTO_ENVIO;
}

async function agotadoParaCompra(producto, colorMax, handleMax, item, variantes, productos) {
  const marca = String(producto.categoria || '').trim().toLowerCase();
  const esMaximilian = !['propio', 'tá, tchau', 'black saddle', 'equorum & hbc', 'horse equipment', 'riders gene'].includes(marca);
  const usaHandle = (variantes[0] && 'handle_maximilian' in variantes[0]) || (productos[0] && 'handle_maximilian' in productos[0]);

  if (esMaximilian && usaHandle) {
    const [inv, lista] = await Promise.all([leerInventarioMx(), leerMaximilian()]);

    if (inv && lista) {
      const handle = String(handleMax || '').trim().toLowerCase();
      const enMaximilian = Boolean(handle) && lista.some(p => p.handle === handle);
      const hayEnSistema = consultarInventarioMx(inv, producto.nombre, colorMax || item.color, item.talla, item.grip, item.belt) === true;

      if (!enMaximilian) return !hayEnSistema;
      if (hayEnSistema) return false;
    }
  }

  return tallaAgotadaEnMaximilian(producto.nombre, colorMax, handleMax, item.talla, item.grip, item.belt);
}

async function validarProductos(productosCliente, tipoEntrega) {
  if (!Array.isArray(productosCliente) || productosCliente.length === 0) {
    throw errorCatalogo('Tu carrito está vacío.');
  }

  const { productos, variantes } = await cargarCatalogo();
  const verificados = [];
  let total = 0;

  for (const item of productosCliente) {
    const nombre = normalizar(item.nombre);
    const producto = productos.find(
      p => p.activo === 'SI' && normalizar(p.nombre) === nombre
    );

    if (!producto) {
      throw errorCatalogo(`El producto "${item.nombre}" ya no está disponible.`);
    }

    const susVariantes = variantes.filter(
      v => v.activo === 'SI' && v.producto_slug === producto.slug
    );

    let precio;
    let handleMax = '';
    let colorMax = '';

    if (susVariantes.length) {
      const color = normalizar(item.color);
      let variante = susVariantes.find(v => normalizar(v.color) === color);

      if (!variante && susVariantes.length === 1) {
        variante = susVariantes[0];
      }

      if (!variante) {
        throw errorCatalogo(
          `No encontramos el color elegido de "${producto.nombre}". Recarga la página e intenta de nuevo.`
        );
      }

      precio = numero(variante.precio);
      handleMax = variante.handle_maximilian || '';
      colorMax = variante.color || '';
    } else {
      precio = numero(producto.precio);
      handleMax = producto.handle_maximilian || '';
    }

    if (!(precio > 0)) {
      throw errorCatalogo(`El producto "${producto.nombre}" no tiene un precio válido.`);
    }

    if (Math.abs(precio - Number(item.precio)) > 0.01) {
      throw errorCatalogo(
        `El precio de "${producto.nombre}" cambió. Recarga la página e intenta de nuevo.`,
        409
      );
    }

    if (await agotadoParaCompra(producto, colorMax, handleMax, item, variantes, productos)) {
      throw errorCatalogo(
        `"${producto.nombre}"${item.talla ? ' en talla ' + item.talla : ''} se agotó. Quítalo del carrito o elige otra opción.`,
        409
      );
    }

    const cantidad = Math.min(50, Math.max(1, Math.floor(Number(item.cantidad) || 1)));

    verificados.push({
      nombre: producto.nombre,
      cantidad,
      precio,
      talla: item.talla || '',
      color: item.color || '',
      grip: item.grip || '',
      belt: item.belt || ''
    });

    total += precio * cantidad;
  }

  const subtotal = Number(total.toFixed(2));
  const tipo = normalizarTipoEntrega(tipoEntrega);
  const envio = verificados.length ? calcularEnvio(subtotal, tipo) : 0;

  return {
    productos: verificados,
    subtotal,
    tipo,
    envio,
    total: Number((subtotal + envio).toFixed(2))
  };
}

module.exports = { calcularOrigenPedido, cargarCatalogo, normalizar, validarProductos, parsearCsv, COSTO_ENVIO, ENVIO_GRATIS_DESDE, calcularEnvio, normalizarTipoEntrega };