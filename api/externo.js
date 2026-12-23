const crypto = require('crypto');
const { obtenerFirestoreAdmin } = require('./_firebaseAdmin');
const { leerFilas } = require('./_sheetsPedidos');

const COL = {
  id: 0, nombre: 1, correo: 2, telefono: 3, calle: 4, numero: 5, colonia: 6, ciudad: 7, cp: 8, estado: 9,
  estatus: 10, devolucion: 11, razon: 12, estatusDev: 13, subtotal: 14, envio: 15, total: 16,
  fecha: 17, cancelada: 18, tipo: 19, codigo: 20, descuento: 21, origen: 22, referencia: 23
};

const PROD = { idEnvio: 0, nombre: 1, cantidad: 2, talla: 3, color: 4, grip: 5, belt: 6 };

const LIMITE_MAXIMO = 200;
const VIGENCIA_CACHE = 60000;

let cache = { hora: 0, datos: null };

function huella(clave) {
  return crypto.createHash('sha256').update(String(clave)).digest('hex');
}

function sinAcentos(texto) {
  return String(texto || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
}

function numero(valor) {
  const n = parseFloat(String(valor || '').replace(/[^0-9.\-]/g, ''));
  return Number.isFinite(n) ? n : 0;
}

function redondear(valor) {
  return Math.round(valor * 100) / 100;
}

function esSi(valor) {
  return sinAcentos(valor) === 'si';
}

function fechaDePedido(texto) {
  const m = String(texto || '').match(/(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2}))?/);
  if (!m) return null;
  const p = n => String(n).padStart(2, '0');
  const iso = m[3] + '-' + p(m[2]) + '-' + p(m[1]) + 'T' + p(m[4] || 0) + ':' + p(m[5] || 0) + ':00-06:00';
  const fecha = new Date(iso);
  if (Number.isNaN(fecha.getTime())) return null;
  return { iso, fecha, dia: m[3] + '-' + p(m[2]) + '-' + p(m[1]) };
}

function origenDe(valor) {
  const t = sinAcentos(valor);
  if (t.startsWith('esp')) return 'España';
  if (t.startsWith('mex')) return 'México';
  return null;
}

async function leerClave(req) {
  const clave = String(req.headers['x-api-key'] || '').trim();
  if (!clave || clave.length < 20 || clave.length > 128) return null;
  const referencia = obtenerFirestoreAdmin().collection('claves_api').doc(huella(clave));
  const documento = await referencia.get();
  if (!documento.exists) return null;
  const datos = documento.data();
  if (!datos.activa) return null;
  const ultimo = datos.ultimoUso && datos.ultimoUso.toMillis ? datos.ultimoUso.toMillis() : 0;
  if (Date.now() - ultimo > 300000) {
    referencia.update({ ultimoUso: new Date() }).catch(() => {});
  }
  return datos;
}

async function cargarPedidos() {
  if (cache.datos && Date.now() - cache.hora < VIGENCIA_CACHE) return cache.datos;
  const [filasEnvio, filasProducto] = await Promise.all([leerFilas('Envio'), leerFilas('Producto')]);
  const productos = new Map();
  filasProducto.forEach((f, i) => {
    const id = String(f[PROD.idEnvio] || '').trim();
    if (i === 0 || !id) return;
    if (!productos.has(id)) productos.set(id, []);
    productos.get(id).push({
      nombre: String(f[PROD.nombre] || '').trim(),
      cantidad: numero(f[PROD.cantidad]) || 1,
      talla: String(f[PROD.talla] || '').trim(),
      color: String(f[PROD.color] || '').trim(),
      grip: String(f[PROD.grip] || '').trim(),
      belt: String(f[PROD.belt] || '').trim()
    });
  });
  const pedidos = [];
  filasEnvio.forEach((f, i) => {
    const id = String(f[COL.id] || '').trim();
    if (i === 0 || !id) return;
    const fecha = fechaDePedido(f[COL.fecha]);
    pedidos.push({ f, id, fecha, productos: productos.get(id) || [] });
  });
  cache = { hora: Date.now(), datos: pedidos };
  return pedidos;
}

function texto(f, i) {
  return String(f[i] === undefined || f[i] === null ? '' : f[i]).trim();
}

function formatearPedido(p, conCliente) {
  const f = p.f;
  const tienda = sinAcentos(f[COL.tipo]) === 'tienda';
  const pedido = {
    id: p.id,
    fecha: p.fecha ? p.fecha.iso : null,
    estatus: texto(f, COL.estatus) || 'Aceptado',
    cancelado: esSi(f[COL.cancelada]),
    entrega: tienda ? 'tienda' : 'envio',
    origen: origenDe(f[COL.origen]),
    productos: p.productos,
    piezas: p.productos.reduce((s, x) => s + x.cantidad, 0),
    moneda: 'MXN',
    subtotal: redondear(numero(f[COL.subtotal])),
    envio: redondear(numero(f[COL.envio])),
    descuento: redondear(numero(f[COL.descuento])),
    codigoDescuento: texto(f, COL.codigo) || null,
    total: redondear(numero(f[COL.total])),
    devolucion: {
      solicitada: Boolean(texto(f, COL.devolucion)),
      razon: texto(f, COL.razon) || null,
      estatus: texto(f, COL.estatusDev) || null
    },
    ciudad: tienda ? null : (texto(f, COL.ciudad) || null),
    estadoRepublica: tienda ? null : (texto(f, COL.estado) || null)
  };
  if (conCliente) {
    pedido.cliente = {
      nombre: texto(f, COL.nombre),
      correo: texto(f, COL.correo),
      telefono: texto(f, COL.telefono)
    };
    pedido.direccion = tienda ? null : {
      calle: texto(f, COL.calle),
      numero: texto(f, COL.numero),
      colonia: texto(f, COL.colonia),
      ciudad: texto(f, COL.ciudad),
      codigoPostal: texto(f, COL.cp),
      estado: texto(f, COL.estado),
      referencias: texto(f, COL.referencia) || null
    };
  }
  return pedido;
}

function validarDia(valor) {
  if (!valor) return null;
  return /^\d{4}-\d{2}-\d{2}$/.test(valor) && !Number.isNaN(new Date(valor + 'T00:00:00Z').getTime()) ? valor : false;
}

function filtrar(pedidos, consulta) {
  const desde = validarDia(consulta.desde);
  const hasta = validarDia(consulta.hasta);
  if (desde === false || hasta === false) {
    const error = new Error('Las fechas deben tener el formato AAAA-MM-DD.');
    error.status = 400;
    throw error;
  }
  const estatus = sinAcentos(consulta.estatus);
  const id = String(consulta.id || '').trim();
  const cancelados = String(consulta.cancelados || '').toLowerCase();
  return pedidos.filter(p => {
    if (id && p.id !== id) return false;
    if (desde && (!p.fecha || p.fecha.dia < desde)) return false;
    if (hasta && (!p.fecha || p.fecha.dia > hasta)) return false;
    if (estatus && sinAcentos(texto(p.f, COL.estatus) || 'Aceptado') !== estatus) return false;
    const cancelado = esSi(p.f[COL.cancelada]);
    if (cancelados === 'no' && cancelado) return false;
    if (cancelados === 'solo' && !cancelado) return false;
    return true;
  });
}

function responderPedidos(res, pedidos, consulta, clave) {
  const lista = filtrar(pedidos, consulta).sort((a, b) => {
    const ta = a.fecha ? a.fecha.fecha.getTime() : 0;
    const tb = b.fecha ? b.fecha.fecha.getTime() : 0;
    return tb - ta;
  });
  const limite = Math.min(LIMITE_MAXIMO, Math.max(1, parseInt(consulta.limite, 10) || 50));
  const paginas = Math.max(1, Math.ceil(lista.length / limite));
  const pagina = Math.min(paginas, Math.max(1, parseInt(consulta.pagina, 10) || 1));
  const trozo = lista.slice((pagina - 1) * limite, pagina * limite);
  return res.status(200).json({
    generado: new Date().toISOString(),
    total: lista.length,
    pagina,
    paginas,
    limite,
    pedidos: trozo.map(p => formatearPedido(p, Boolean(clave.datosCliente)))
  });
}

function inicioSemana(dia) {
  const d = new Date(dia + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}

function periodoDe(dia, agrupar) {
  if (agrupar === 'mes') return dia.slice(0, 7);
  if (agrupar === 'semana') return inicioSemana(dia);
  return dia;
}

function responderVentas(res, pedidos, consulta) {
  const agrupar = ['dia', 'semana', 'mes'].includes(consulta.agrupar) ? consulta.agrupar : 'dia';
  const todos = filtrar(pedidos, Object.assign({}, consulta, { cancelados: 'todos', estatus: consulta.estatus }));
  const validos = todos.filter(p => !esSi(p.f[COL.cancelada]));
  const canceladosCantidad = todos.length - validos.length;

  const total = { ventas: 0, subtotal: 0, envio: 0, descuentos: 0, pedidos: validos.length, piezas: 0 };
  const serie = new Map();
  const porEstatus = new Map();
  const porProducto = new Map();
  const porEstado = new Map();
  const porOrigen = new Map();

  validos.forEach(p => {
    const t = numero(p.f[COL.total]);
    total.ventas += t;
    total.subtotal += numero(p.f[COL.subtotal]);
    total.envio += numero(p.f[COL.envio]);
    total.descuentos += numero(p.f[COL.descuento]);
    const piezas = p.productos.reduce((s, x) => s + x.cantidad, 0);
    total.piezas += piezas;

    if (p.fecha) {
      const k = periodoDe(p.fecha.dia, agrupar);
      const s = serie.get(k) || { periodo: k, ventas: 0, pedidos: 0, piezas: 0 };
      s.ventas += t;
      s.pedidos += 1;
      s.piezas += piezas;
      serie.set(k, s);
    }

    const est = texto(p.f, COL.estatus) || 'Aceptado';
    const e = porEstatus.get(sinAcentos(est)) || { estatus: est, pedidos: 0, ventas: 0 };
    e.pedidos += 1;
    e.ventas += t;
    porEstatus.set(sinAcentos(est), e);

    p.productos.forEach(x => {
      const o = porProducto.get(x.nombre) || { producto: x.nombre, piezas: 0 };
      o.piezas += x.cantidad;
      porProducto.set(x.nombre, o);
    });

    if (sinAcentos(p.f[COL.tipo]) !== 'tienda') {
      const estado = texto(p.f, COL.estado);
      if (estado) {
        const o = porEstado.get(estado) || { estado, pedidos: 0, ventas: 0 };
        o.pedidos += 1;
        o.ventas += t;
        porEstado.set(estado, o);
      }
    }

    const origen = origenDe(p.f[COL.origen]) || 'Sin origen';
    const og = porOrigen.get(origen) || { origen, pedidos: 0, ventas: 0 };
    og.pedidos += 1;
    og.ventas += t;
    porOrigen.set(origen, og);
  });

  const ordenar = (m, campo) => Array.from(m.values()).sort((a, b) => b[campo] - a[campo]);
  const redondearFilas = filas => filas.map(f => Object.assign({}, f, f.ventas !== undefined ? { ventas: redondear(f.ventas) } : {}));

  return res.status(200).json({
    generado: new Date().toISOString(),
    moneda: 'MXN',
    desde: consulta.desde || null,
    hasta: consulta.hasta || null,
    agrupadoPor: agrupar,
    resumen: {
      ventas: redondear(total.ventas),
      pedidos: total.pedidos,
      piezas: total.piezas,
      ticketPromedio: total.pedidos ? redondear(total.ventas / total.pedidos) : 0,
      subtotal: redondear(total.subtotal),
      envio: redondear(total.envio),
      descuentos: redondear(total.descuentos),
      pedidosCancelados: canceladosCantidad
    },
    serie: redondearFilas(Array.from(serie.values()).sort((a, b) => (a.periodo < b.periodo ? -1 : 1))),
    porEstatus: redondearFilas(ordenar(porEstatus, 'pedidos')),
    porEstado: redondearFilas(ordenar(porEstado, 'ventas')),
    porOrigen: redondearFilas(ordenar(porOrigen, 'ventas')),
    productosMasVendidos: ordenar(porProducto, 'piezas').slice(0, 20)
  });
}

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');

  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'Solo se permite consultar con GET.' });
  }

  try {
    const clave = await leerClave(req);
    if (!clave) return res.status(401).json({ error: 'Clave no válida. Envía tu clave en el encabezado X-Api-Key.' });

    const consulta = req.query || {};
    const recurso = consulta.recurso === 'ventas' ? 'ventas' : 'pedidos';
    const pedidos = await cargarPedidos();

    if (recurso === 'ventas') return responderVentas(res, pedidos, consulta);
    return responderPedidos(res, pedidos, consulta, clave);
  } catch (error) {
    if (error.status) return res.status(error.status).json({ error: error.message });
    console.error('Error en la API externa:', error);
    return res.status(500).json({ error: 'No se pudo completar la consulta.' });
  }
};

module.exports.huella = huella;