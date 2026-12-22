const { obtenerUsuarioDesdeToken, obtenerFirestoreAdmin } = require('./_firebaseAdmin');
const { leerFilas, actualizarCeldas, limpiarRango, agregarFilasConSeparador, generarIdEnvio, fechaPedido } = require('./_sheetsPedidos');
const { enviarCorreoEstatus } = require('./_correo');
const { cargarCatalogo, normalizar } = require('./_catalogo');
const crypto = require('crypto');

const ORIGENES_PERMITIDOS = [
  'https://david123455789.github.io',
  'https://tienda-alpha-red.vercel.app',
  'https://inequestrian.com.mx',
  'https://www.inequestrian.com.mx',
  'http://localhost:3000'
];

function aplicarCors(req, res) {
  const origen = req.headers.origin;

  if (origen && ORIGENES_PERMITIDOS.includes(origen)) {
    res.setHeader('Access-Control-Allow-Origin', origen);
    res.setHeader('Vary', 'Origin');
  }

  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
}

const COL_ENVIO = {
  id: 0, nombre: 1, correo: 2, telefono: 3, calle: 4, numero: 5,
  colonia: 6, ciudad: 7, cp: 8, estado: 9, estatus: 10,
  devolucion: 11, razon: 12, estatusDev: 13,
  fecha: 17, cancelada: 18, tipo: 19, origen: 22
};

const RAZONES_REEMBOLSO = [
  'Me equivoqué',
  'Quería otro producto',
  'No me quedó el producto'
];

function textoEstatusDevolucion(valor) {
  const texto = String(valor || '').trim();
  if (!texto) return '';

  const minusculas = texto.toLowerCase();

  if (minusculas.includes('complet')) return 'Devolución completada';
  if (minusculas.includes('proces') || minusculas.includes('porces')) return 'Devolución en proceso';
  if (minusculas.includes('acept')) return 'Devolución aceptada';

  return texto;
}

function origenDePedido(valor) {
  const texto = String(valor || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();
  if (texto.startsWith('esp')) return 'espana';
  if (texto.startsWith('mex')) return 'mexico';
  return '';
}

function esSi(valor) {
  return String(valor || '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '') === 'si';
}

function leerCuerpo(req) {
  if (req.body && typeof req.body === 'object') return req.body;

  try {
    return JSON.parse(req.body || '{}');
  } catch (error) {
    return {};
  }
}

async function solicitarReembolso(req, res, usuario) {
  const { idEnvio, razon } = leerCuerpo(req);

  if (!idEnvio || !RAZONES_REEMBOLSO.includes(razon)) {
    return res.status(400).json({ error: 'Datos de reembolso no válidos.' });
  }

  const filasEnvio = await leerFilas('Envio');
  const correo = (usuario.email || '').trim().toLowerCase();

  const indice = filasEnvio.findIndex((fila, i) =>
    i > 0 &&
    fila[COL_ENVIO.id] === idEnvio &&
    (fila[COL_ENVIO.correo] || '').trim().toLowerCase() === correo
  );

  if (indice === -1) {
    return res.status(404).json({ error: 'No encontramos ese pedido en tu cuenta.' });
  }

  if (esSi(filasEnvio[indice][COL_ENVIO.cancelada])) {
    return res.status(409).json({ error: 'Este pedido está cancelado.' });
  }

  const yaSolicitado = String(filasEnvio[indice][COL_ENVIO.devolucion] || '').trim();

  if (yaSolicitado) {
    return res.status(409).json({ error: 'Este pedido ya tiene una devolución solicitada.' });
  }

  const fila = indice + 1;
  await actualizarCeldas(`Envio!L${fila}:M${fila}`, [['Sí', razon]]);

  return res.status(200).json({ ok: true });
}

const COL_PRODUCTO = { idEnvio: 0, nombre: 1, cantidad: 2, talla: 3, color: 4, grip: 5, belt: 6 };

function secretoValido(req) {
  const esperado = process.env.NOTIFICACION_SECRETO || '';
  const recibido = String(req.headers['x-secreto'] || '');
  if (!esperado || !recibido) return false;

  const a = Buffer.from(esperado);
  const b = Buffer.from(recibido);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

async function notificarCambioEstatus(req, res) {
  if (!secretoValido(req)) {
    return res.status(401).json({ error: 'No autorizado.' });
  }

  const { idEnvio } = leerCuerpo(req);

  if (!idEnvio) {
    return res.status(400).json({ error: 'Falta el pedido.' });
  }

  const [filasEnvio, filasProducto] = await Promise.all([leerFilas('Envio'), leerFilas('Producto')]);
  const fila = filasEnvio.find((f, i) => i > 0 && f[COL_ENVIO.id] === idEnvio);

  if (!fila) {
    return res.status(404).json({ error: 'No encontramos ese pedido.' });
  }

  const productos = filasProducto
    .filter((f, i) => i > 0 && f[COL_PRODUCTO.idEnvio] === idEnvio)
    .map(f => ({
      nombre: f[COL_PRODUCTO.nombre] || '',
      cantidad: f[COL_PRODUCTO.cantidad] || 1,
      talla: f[COL_PRODUCTO.talla] || '',
      color: f[COL_PRODUCTO.color] || '',
      grip: f[COL_PRODUCTO.grip] || '',
      belt: f[COL_PRODUCTO.belt] || ''
    }));

  const enviado = await enviarCorreoEstatus({
    idEnvio,
    nombre: fila[COL_ENVIO.nombre] || '',
    correo: (fila[COL_ENVIO.correo] || '').trim(),
    estatus: fila[COL_ENVIO.estatus] || '',
    tipo: String(fila[COL_ENVIO.tipo] || '').trim().toLowerCase() === 'tienda' ? 'tienda' : 'envio',
    productos
  });

  return res.status(200).json({ ok: true, enviado });
}

const ESTATUS_PEDIDO = ['Aceptado', 'En proceso', 'Pedido aceptado', 'Enviado', 'Entregado'];

function correosPrincipales() {
  return String(process.env.ADMIN_PRINCIPAL || '')
    .split(',')
    .map(c => c.trim().toLowerCase())
    .filter(Boolean);
}

async function leerCorreosAdicionales() {
  const documento = await obtenerFirestoreAdmin().collection('config').doc('admins').get();
  const lista = documento.exists ? documento.data().correos : [];
  return Array.isArray(lista) ? lista.map(c => String(c).trim().toLowerCase()).filter(Boolean) : [];
}

async function verificarAdmin(req) {
  const usuario = await obtenerUsuarioDesdeToken(req);
  const correo = (usuario.email || '').trim().toLowerCase();

  const rechazar = () => {
    const error = new Error('Tu correo no tiene acceso a este sistema.');
    error.status = 403;
    return error;
  };

  if (!usuario.verificado || !correo) throw rechazar();

  const esPrincipal = correosPrincipales().includes(correo);

  if (!esPrincipal) {
    const adicionales = await leerCorreosAdicionales();
    if (!adicionales.includes(correo)) throw rechazar();
  }

  return { ...usuario, correo, esPrincipal };
}

function productosDePedido(filasProducto, idEnvio) {
  return filasProducto
    .filter((f, i) => i > 0 && f[COL_PRODUCTO.idEnvio] === idEnvio)
    .map(f => ({
      nombre: f[COL_PRODUCTO.nombre] || '',
      cantidad: f[COL_PRODUCTO.cantidad] || 1,
      talla: f[COL_PRODUCTO.talla] || '',
      color: f[COL_PRODUCTO.color] || '',
      grip: f[COL_PRODUCTO.grip] || '',
      belt: f[COL_PRODUCTO.belt] || ''
    }));
}

async function mapaImagenes() {
  try {
    const { productos, variantes } = await cargarCatalogo();
    const mapa = new Map();
    productos.forEach(p => {
      const clave = normalizar(p.nombre);
      if (!clave) return;
      mapa.set(clave, { imagen: p.imagen_url || '', colores: {}, slug: p.slug });
    });
    const porSlug = new Map(Array.from(mapa.values()).map(m => [m.slug, m]));
    variantes.forEach(v => {
      const m = porSlug.get(v.producto_slug);
      if (!m || !v.color) return;
      const color = normalizar(v.color);
      if (v.imagen_url && !m.colores[color]) m.colores[color] = v.imagen_url;
      if (!m.imagen && v.imagen_url) m.imagen = v.imagen_url;
    });
    return mapa;
  } catch (error) {
    return new Map();
  }
}

function imagenDeProducto(mapa, p) {
  const m = mapa.get(normalizar(p.nombre));
  if (!m) return '';
  return m.colores[normalizar(p.color)] || m.imagen || '';
}

async function adminListar(res, admin) {
  const [filasEnvio, filasProducto, imagenes] = await Promise.all([leerFilas('Envio'), leerFilas('Producto'), mapaImagenes()]);
  const encabezados = (filasEnvio[0] || []).map(t => String(t || '').trim());
  const productosPorPedido = {};

  filasProducto.forEach((f, i) => {
    const id = f[COL_PRODUCTO.idEnvio];
    if (i === 0 || !id) return;
    if (!productosPorPedido[id]) productosPorPedido[id] = [];
    productosPorPedido[id].push({
      fila: i + 1,
      nombre: f[COL_PRODUCTO.nombre] || '',
      cantidad: f[COL_PRODUCTO.cantidad] || 1,
      talla: f[COL_PRODUCTO.talla] || '',
      color: f[COL_PRODUCTO.color] || '',
      grip: f[COL_PRODUCTO.grip] || '',
      belt: f[COL_PRODUCTO.belt] || ''
    });
    const ultimo = productosPorPedido[id][productosPorPedido[id].length - 1];
    ultimo.imagen = imagenDeProducto(imagenes, ultimo);
  });

  const pedidos = [];

  filasEnvio.forEach((fila, indice) => {
    const id = String(fila[COL_ENVIO.id] || '').trim();
    if (indice === 0 || !id) return;
    pedidos.push({
      fila: indice + 1,
      datos: Array.from({ length: Math.max(fila.length, encabezados.length) }, (_, i) => fila[i] === undefined ? '' : String(fila[i])),
      productos: productosPorPedido[id] || []
    });
  });

  pedidos.reverse();

  return res.status(200).json({
    usuario: { correo: admin.correo, nombre: admin.nombre, esPrincipal: admin.esPrincipal },
    encabezados,
    estatus: ESTATUS_PEDIDO,
    pedidos
  });
}

async function adminCambiarEstatus(req, res) {
  const { idEnvio, fila, estatus, avisar } = leerCuerpo(req);
  const numeroFila = Number(fila);

  if (!idEnvio || !Number.isInteger(numeroFila) || numeroFila < 2 || !ESTATUS_PEDIDO.includes(estatus)) {
    return res.status(400).json({ error: 'Datos no válidos.' });
  }

  const actual = await leerFilas(`Envio!A${numeroFila}:K${numeroFila}`);
  const filaActual = actual[0] || [];

  if (String(filaActual[COL_ENVIO.id] || '').trim() !== idEnvio) {
    return res.status(409).json({ error: 'El pedido cambió de lugar en el Sheet. Actualiza la lista e intenta de nuevo.' });
  }

  await actualizarCeldas(`Envio!K${numeroFila}`, [[estatus]]);

  let enviado = false;

  if (avisar) {
    const filasProducto = await leerFilas('Producto');
    const correo = String(filaActual[COL_ENVIO.correo] || '').trim();
    const tienda = (await leerFilas(`Envio!T${numeroFila}`))[0];

    try {
      enviado = await enviarCorreoEstatus({
        idEnvio,
        nombre: filaActual[COL_ENVIO.nombre] || '',
        correo,
        estatus,
        tipo: String((tienda || [])[0] || '').trim().toLowerCase() === 'tienda' ? 'tienda' : 'envio',
        productos: productosDePedido(filasProducto, idEnvio)
      });
    } catch (error) {
      console.error('No se pudo enviar el correo de estatus:', error);
    }
  }

  return res.status(200).json({ ok: true, enviado });
}

const MAX_COLUMNAS_ENVIO = 60;

function limpiarTexto(valor) {
  return String(valor === undefined || valor === null ? '' : valor).slice(0, 600);
}

function letraColumna(indice) {
  let n = indice + 1;
  let letra = '';
  while (n > 0) {
    const resto = (n - 1) % 26;
    letra = String.fromCharCode(65 + resto) + letra;
    n = Math.floor((n - 1) / 26);
  }
  return letra;
}

function filaProductoDesde(p) {
  return [
    limpiarTexto(p.nombre),
    Math.max(1, Number(p.cantidad) || 1),
    limpiarTexto(p.talla),
    limpiarTexto(p.color),
    limpiarTexto(p.grip),
    limpiarTexto(p.belt)
  ];
}

async function adminGuardar(req, res) {
  const { idEnvio, fila, campos, avisar } = leerCuerpo(req);
  const numeroFila = Number(fila);

  if (!idEnvio || !Number.isInteger(numeroFila) || numeroFila < 2 || !campos || typeof campos !== 'object') {
    return res.status(400).json({ error: 'Datos no válidos.' });
  }

  const indices = Object.keys(campos).map(Number);

  if (indices.some(i => !Number.isInteger(i) || i < 1 || i >= MAX_COLUMNAS_ENVIO)) {
    return res.status(400).json({ error: 'Hay una columna no válida.' });
  }

  const ultima = letraColumna(MAX_COLUMNAS_ENVIO - 1);
  const actual = (await leerFilas(`Envio!A${numeroFila}:${ultima}${numeroFila}`))[0] || [];

  if (String(actual[COL_ENVIO.id] || '').trim() !== idEnvio) {
    return res.status(409).json({ error: 'El pedido cambió de lugar en el Sheet. Actualiza la lista e intenta de nuevo.' });
  }

  const cambios = indices.filter(i => limpiarTexto(campos[i]) !== String(actual[i] === undefined ? '' : actual[i]));

  await Promise.all(cambios.map(i => actualizarCeldas(`Envio!${letraColumna(i)}${numeroFila}`, [[limpiarTexto(campos[i])]])));

  let enviado = false;
  const nuevoEstatus = limpiarTexto(campos[COL_ENVIO.estatus]).trim();

  if (avisar && cambios.includes(COL_ENVIO.estatus) && nuevoEstatus) {
    const filasProducto = await leerFilas('Producto');
    const valor = i => (cambios.includes(i) ? limpiarTexto(campos[i]) : String(actual[i] || '')).trim();

    try {
      enviado = await enviarCorreoEstatus({
        idEnvio,
        nombre: valor(COL_ENVIO.nombre),
        correo: valor(COL_ENVIO.correo),
        estatus: nuevoEstatus,
        tipo: valor(COL_ENVIO.tipo).toLowerCase() === 'tienda' ? 'tienda' : 'envio',
        productos: productosDePedido(filasProducto, idEnvio)
      });
    } catch (error) {
      console.error('No se pudo enviar el correo de estatus:', error);
    }
  }

  return res.status(200).json({ ok: true, cambios: cambios.length, enviado });
}

async function adminProductos(req, res) {
  const { idEnvio, cambios, nuevos, eliminar } = leerCuerpo(req);

  if (!idEnvio) {
    return res.status(400).json({ error: 'Falta el pedido.' });
  }

  const filas = await leerFilas('Producto');
  const pertenece = numero => {
    const fila = filas[numero - 1];
    return Number.isInteger(numero) && numero >= 2 && fila && String(fila[COL_PRODUCTO.idEnvio] || '').trim() === idEnvio;
  };

  const lista = valor => (Array.isArray(valor) ? valor : []);
  const mensajeDesfase = 'Los productos cambiaron de lugar en el Sheet. Actualiza la lista e intenta de nuevo.';

  for (const c of lista(cambios)) {
    if (!pertenece(Number(c.fila))) return res.status(409).json({ error: mensajeDesfase });
  }
  for (const f of lista(eliminar)) {
    if (!pertenece(Number(f))) return res.status(409).json({ error: mensajeDesfase });
  }

  await Promise.all(lista(cambios).map(c => actualizarCeldas(`Producto!B${Number(c.fila)}:G${Number(c.fila)}`, [filaProductoDesde(c)])));
  await Promise.all(lista(eliminar).map(f => limpiarRango(`Producto!A${Number(f)}:G${Number(f)}`)));

  const filasNuevas = lista(nuevos).filter(p => limpiarTexto(p.nombre).trim()).map(p => [idEnvio].concat(filaProductoDesde(p)));

  if (filasNuevas.length) {
    await agregarFilasConSeparador('Producto', filasNuevas);
  }

  return res.status(200).json({ ok: true });
}

async function adminNuevo(req, res) {
  const { campos, productos } = leerCuerpo(req);

  if (!campos || typeof campos !== 'object' || !limpiarTexto(campos[COL_ENVIO.nombre]).trim()) {
    return res.status(400).json({ error: 'Escribe al menos el nombre del cliente.' });
  }

  const idEnvio = generarIdEnvio();
  const fila = new Array(MAX_COLUMNAS_ENVIO).fill('');
  let largo = COL_ENVIO.origen + 1;

  Object.keys(campos).map(Number).forEach(i => {
    if (Number.isInteger(i) && i >= 1 && i < MAX_COLUMNAS_ENVIO) {
      fila[i] = limpiarTexto(campos[i]);
      largo = Math.max(largo, i + 1);
    }
  });

  fila[COL_ENVIO.id] = idEnvio;
  if (!String(fila[COL_ENVIO.estatus]).trim()) fila[COL_ENVIO.estatus] = 'Aceptado';
  if (!String(fila[COL_ENVIO.fecha]).trim()) fila[COL_ENVIO.fecha] = fechaPedido();
  if (!String(fila[COL_ENVIO.tipo]).trim()) fila[COL_ENVIO.tipo] = 'Envio';

  await agregarFilasConSeparador('Envio', [fila.slice(0, largo)]);

  const filasProducto = (Array.isArray(productos) ? productos : [])
    .filter(p => limpiarTexto(p.nombre).trim())
    .map(p => [idEnvio].concat(filaProductoDesde(p)));

  if (filasProducto.length) {
    await agregarFilasConSeparador('Producto', filasProducto);
  }

  return res.status(200).json({ ok: true, idEnvio });
}

async function adminAccesos(req, res, admin) {
  if (!admin.esPrincipal) {
    return res.status(403).json({ error: 'Solo el administrador principal puede cambiar accesos.' });
  }

  const principales = correosPrincipales();

  if (req.method === 'GET') {
    return res.status(200).json({ principales, adicionales: await leerCorreosAdicionales() });
  }

  const { operacion, correo } = leerCuerpo(req);
  const limpio = String(correo || '').trim().toLowerCase();

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(limpio)) {
    return res.status(400).json({ error: 'Escribe un correo válido.' });
  }

  let adicionales = await leerCorreosAdicionales();

  if (operacion === 'agregar') {
    if (!adicionales.includes(limpio) && !principales.includes(limpio)) adicionales.push(limpio);
  } else if (operacion === 'quitar') {
    adicionales = adicionales.filter(c => c !== limpio);
  } else {
    return res.status(400).json({ error: 'Operación no válida.' });
  }

  await obtenerFirestoreAdmin().collection('config').doc('admins').set({ correos: adicionales });

  return res.status(200).json({ principales, adicionales });
}

async function manejarAdmin(req, res, accion) {
  try {
    const admin = await verificarAdmin(req);

    if (accion === 'admin-lista' && req.method === 'GET') return await adminListar(res, admin);
    if (accion === 'admin-estatus' && req.method === 'POST') return await adminCambiarEstatus(req, res);
    if (accion === 'admin-guardar' && req.method === 'POST') return await adminGuardar(req, res);
    if (accion === 'admin-productos' && req.method === 'POST') return await adminProductos(req, res);
    if (accion === 'admin-nuevo' && req.method === 'POST') return await adminNuevo(req, res);
    if (accion === 'admin-accesos') return await adminAccesos(req, res, admin);

    return res.status(404).json({ error: 'Acción no encontrada.' });
  } catch (error) {
    if (error.status) return res.status(error.status).json({ error: error.message });
    console.error('Error en el sistema de pedidos:', error);
    return res.status(500).json({ error: 'No se pudo completar la operación.', message: error.message });
  }
}

module.exports = async function handler(req, res) {
  aplicarCors(req, res);

  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }

  if (req.method !== 'GET' && req.method !== 'POST') {
    return res.status(405).json({ error: 'Metodo no permitido' });
  }

  const accionAdmin = req.query && req.query.accion;

  if (typeof accionAdmin === 'string' && accionAdmin.startsWith('admin-')) {
    return manejarAdmin(req, res, accionAdmin);
  }

  if (req.method === 'POST' && req.query && req.query.accion === 'notificar') {
    try {
      return await notificarCambioEstatus(req, res);
    } catch (error) {
      console.error('Error al notificar cambio de estatus:', error);
      return res.status(500).json({ error: 'No se pudo enviar la notificación.' });
    }
  }

  let usuario;

  try {
    usuario = await obtenerUsuarioDesdeToken(req);
  } catch (error) {
    return res.status(error.status || 401).json({ error: error.message });
  }

  if (req.method === 'POST') {
    try {
      return await solicitarReembolso(req, res, usuario);
    } catch (error) {
      console.error('Error al solicitar reembolso:', error);
      return res.status(500).json({
        error: 'No se pudo registrar tu solicitud. Intenta de nuevo.',
        message: error.message
      });
    }
  }

  try {
    const [filasEnvio, filasProducto] = await Promise.all([
      leerFilas('Envio'),
      leerFilas('Producto')
    ]);

    const correo = (usuario.email || '').trim().toLowerCase();

    const misEnvios = filasEnvio
      .slice(1)
      .filter(fila => (fila[COL_ENVIO.correo] || '').trim().toLowerCase() === correo);

    const pedidos = misEnvios.map(fila => {
      const idEnvio = fila[COL_ENVIO.id] || '';

      const productos = filasProducto
        .slice(1)
        .filter(filaProducto => filaProducto[COL_PRODUCTO.idEnvio] === idEnvio)
        .map(filaProducto => ({
          nombre: filaProducto[COL_PRODUCTO.nombre] || '',
          cantidad: filaProducto[COL_PRODUCTO.cantidad] || '',
          talla: filaProducto[COL_PRODUCTO.talla] || '',
          color: filaProducto[COL_PRODUCTO.color] || '',
          grip: filaProducto[COL_PRODUCTO.grip] || '',
          belt: filaProducto[COL_PRODUCTO.belt] || ''
        }));

      return {
        idEnvio,
        estatus: fila[COL_ENVIO.estatus] || 'Aceptado',
        fecha: fila[COL_ENVIO.fecha] || '',
        cancelada: esSi(fila[COL_ENVIO.cancelada]),
        origen: origenDePedido(fila[COL_ENVIO.origen]),
        devolucion: String(fila[COL_ENVIO.devolucion] || '').trim() !== '',
        razonDevolucion: fila[COL_ENVIO.razon] || '',
        estatusDevolucion: textoEstatusDevolucion(fila[COL_ENVIO.estatusDev]),
        direccion: {
          calle: fila[COL_ENVIO.calle] || '',
          numero: fila[COL_ENVIO.numero] || '',
          colonia: fila[COL_ENVIO.colonia] || '',
          ciudad: fila[COL_ENVIO.ciudad] || '',
          cp: fila[COL_ENVIO.cp] || '',
          estado: fila[COL_ENVIO.estado] || ''
        },
        productos
      };
    });

    pedidos.sort((a, b) => (a.idEnvio < b.idEnvio ? 1 : -1));

    return res.status(200).json(pedidos);
  } catch (error) {
    console.error('Error en /api/pedidos:', error);
    return res.status(500).json({
      error: 'No se pudieron cargar tus pedidos.',
      message: error.message
    });
  }
};