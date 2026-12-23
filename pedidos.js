import { initializeApp } from "https://www.gstatic.com/firebasejs/12.17.0/firebase-app.js";
import {
  getAuth,
  signInWithPopup,
  GoogleAuthProvider,
  onAuthStateChanged,
  signOut
} from "https://www.gstatic.com/firebasejs/12.17.0/firebase-auth.js";

const firebaseConfig = {
  apiKey: "AIzaSyBANyNBW_Pkn1vwYJeaiWZ6g2_-NW6HYHo",
  authDomain: "usuarios-tienda-da566.firebaseapp.com",
  projectId: "usuarios-tienda-da566",
  storageBucket: "usuarios-tienda-da566.firebasestorage.app",
  messagingSenderId: "34400674433",
  appId: "1:34400674433:web:3df0ad5c9edca4b6e2a380"
};

const auth = getAuth(initializeApp(firebaseConfig));
const proveedor = new GoogleAuthProvider();

const C = {
  id: 0, nombre: 1, correo: 2, telefono: 3, calle: 4, numero: 5, colonia: 6, ciudad: 7, cp: 8, estado: 9,
  estatus: 10, devolucion: 11, razon: 12, estatusDev: 13, subtotal: 14, envio: 15, total: 16,
  fecha: 17, cancelada: 18, tipo: 19, codigo: 20, descuento: 21, origen: 22, referencia: 23
};

const $ = id => document.getElementById(id);

const estado = {
  datos: null,
  filtros: { texto: '', estatus: '', fecha: '', tipo: '', origen: '' },
  abierto: null,
  temporizador: null
};

function sinAcentos(texto) {
  return String(texto || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
}

function crear(etiqueta, clase, texto) {
  const nodo = document.createElement(etiqueta);
  if (clase) nodo.className = clase;
  if (texto !== undefined) nodo.textContent = texto;
  return nodo;
}

function mostrarAviso(texto) {
  const aviso = $('aviso');
  aviso.textContent = texto;
  aviso.classList.remove('oculto');
  clearTimeout(mostrarAviso.t);
  mostrarAviso.t = setTimeout(() => aviso.classList.add('oculto'), 3500);
}

async function llamar(accion, opciones) {
  const usuario = auth.currentUser;
  if (!usuario) throw new Error('Inicia sesión.');
  const token = await usuario.getIdToken();
  const respuesta = await fetch('/api/pedidos?accion=' + accion, {
    method: opciones && opciones.cuerpo ? 'POST' : 'GET',
    headers: Object.assign({ Authorization: 'Bearer ' + token }, opciones && opciones.cuerpo ? { 'Content-Type': 'application/json' } : {}),
    body: opciones && opciones.cuerpo ? JSON.stringify(opciones.cuerpo) : undefined
  });
  const datos = await respuesta.json().catch(() => ({}));
  if (!respuesta.ok) {
    const error = new Error(datos.error || 'No se pudo completar la operación.');
    error.status = respuesta.status;
    throw error;
  }
  return datos;
}

function claseEstatus(texto) {
  const t = sinAcentos(texto);
  if (t === 'aceptado') return 'est-aceptado';
  if (t === 'en proceso') return 'est-proceso';
  if (t === 'pedido aceptado') return 'est-pedido-aceptado';
  if (t === 'enviado') return 'est-enviado';
  if (t === 'entregado') return 'est-entregado';
  return 'est-otro';
}

function esSi(valor) {
  return sinAcentos(valor) === 'si';
}

function esTienda(pedido) {
  return sinAcentos(pedido.datos[C.tipo]) === 'tienda';
}

function origenDe(pedido) {
  const t = sinAcentos(pedido.datos[C.origen]);
  if (t.startsWith('esp')) return 'espana';
  if (t.startsWith('mex')) return 'mexico';
  return 'sin';
}

function productosTexto(pedido) {
  return pedido.productos.map(p => p.cantidad + ' × ' + p.nombre).join(', ');
}

function textoBusqueda(pedido) {
  const d = pedido.datos;
  return sinAcentos([d[C.id], d[C.nombre], d[C.correo], d[C.telefono], d[C.ciudad], d[C.codigo], productosTexto(pedido)].join(' '));
}

function pedidosFiltrados() {
  const f = estado.filtros;
  const texto = sinAcentos(f.texto);
  return estado.datos.pedidos.filter(p => {
    if (f.estatus && sinAcentos(p.datos[C.estatus] || 'Aceptado') !== f.estatus) return false;
    if (f.fecha && !enRangoFecha(p, f.fecha)) return false;
    if (f.tipo === 'tienda' && !esTienda(p)) return false;
    if (f.tipo === 'envio' && esTienda(p)) return false;
    if (f.origen && origenDe(p) !== f.origen) return false;
    if (texto && !p.busqueda.includes(texto)) return false;
    return true;
  });
}

function enRangoFecha(pedido, rango) {
  const f = fechaDe(pedido);
  if (!f) return false;
  const ahora = new Date();
  let desde = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate());
  if (rango === 'semana') desde.setDate(desde.getDate() - ((desde.getDay() + 6) % 7));
  if (rango === 'mes') desde = new Date(ahora.getFullYear(), ahora.getMonth(), 1);
  return f >= desde;
}

function nombresEstatus() {
  const mapa = new Map();
  estado.datos.estatus.forEach(n => mapa.set(sinAcentos(n), n));
  estado.datos.pedidos.forEach(p => {
    const n = p.datos[C.estatus] || 'Aceptado';
    if (!mapa.has(sinAcentos(n))) mapa.set(sinAcentos(n), n);
  });
  return mapa;
}

function tarjetaResumen(titulo, valor, nota) {
  const t = crear('div', 'resumen-item');
  t.appendChild(crear('span', 'resumen-titulo', titulo));
  t.appendChild(crear('strong', 'resumen-valor', valor));
  if (nota) t.appendChild(crear('span', 'resumen-nota', nota));
  return t;
}

function dibujarResumen() {
  const select = $('filtro-estatus');
  const conteos = {};
  estado.datos.pedidos.forEach(p => {
    const k = sinAcentos(p.datos[C.estatus] || 'Aceptado');
    conteos[k] = (conteos[k] || 0) + 1;
  });
  select.innerHTML = '';
  const todos = crear('option', '', 'Todos los estatus');
  todos.value = '';
  select.appendChild(todos);
  nombresEstatus().forEach((nombre, clave) => {
    const o = crear('option', '', nombre + ' (' + (conteos[clave] || 0) + ')');
    o.value = clave;
    select.appendChild(o);
  });
  select.value = estado.filtros.estatus;

  const cont = $('resumen');
  cont.innerHTML = '';
  const filtrados = pedidosFiltrados();
  const validos = filtrados.filter(p => !esSi(p.datos[C.cancelada]));
  const total = validos.reduce((suma, p) => suma + numero(p.datos[C.total]), 0);
  const porAtender = estado.datos.pedidos.filter(p => {
    const k = sinAcentos(p.datos[C.estatus] || 'Aceptado');
    return (k === 'aceptado' || k === 'en proceso') && !esSi(p.datos[C.cancelada]);
  }).length;
  cont.appendChild(tarjetaResumen('Pedidos', String(filtrados.length), 'con los filtros actuales'));
  cont.appendChild(tarjetaResumen('Ventas', dineroCorto(total), 'sin contar cancelados'));
  cont.appendChild(tarjetaResumen('Por atender', String(porAtender), 'Aceptado y En proceso'));
}

function dibujarLista() {
  const lista = $('lista');
  lista.innerHTML = '';
  const filtrados = pedidosFiltrados();
  $('conteo').textContent = filtrados.length + (filtrados.length === 1 ? ' pedido' : ' pedidos');
  $('vacio').classList.toggle('oculto', filtrados.length > 0);

  filtrados.forEach(p => {
    const d = p.datos;
    const boton = crear('button', 'fila' + (esSi(d[C.cancelada]) ? ' cancelada' : ''));
    boton.type = 'button';

    const id = crear('div', 'fila-id');
    id.appendChild(crear('strong', '', d[C.id]));
    id.appendChild(crear('span', '', d[C.fecha]));
    boton.appendChild(id);

    const cliente = crear('div', 'fila-cliente');
    cliente.appendChild(crear('strong', '', d[C.nombre] || 'Sin nombre'));
    cliente.appendChild(crear('span', 'fila-sub', esTienda(p) ? 'Recoge en tienda' : [d[C.ciudad], d[C.estado]].filter(Boolean).join(', ')));
    boton.appendChild(cliente);

    const prod = crear('div', 'fila-prod fila-prod-col');
    const fotos = crear('div', 'fila-fotos');
    p.productos.filter(x => x.imagen).slice(0, 3).forEach(x => {
      const foto = crear('img', 'fila-foto');
      foto.src = x.imagen;
      foto.alt = '';
      foto.loading = 'lazy';
      foto.addEventListener('error', () => foto.remove());
      fotos.appendChild(foto);
    });
    if (fotos.childNodes.length) prod.appendChild(fotos);
    prod.appendChild(crear('span', 'fila-prod-texto', productosTexto(p) || 'Sin productos'));
    boton.appendChild(prod);

    boton.appendChild(crear('div', 'fila-total', dinero(d[C.total])));

    const est = crear('div', 'fila-estado');
    est.appendChild(crear('span', 'pildora ' + claseEstatus(d[C.estatus] || 'Aceptado'), d[C.estatus] || 'Aceptado'));
    const etiquetas = crear('div', 'fila-etiquetas');
    if (esSi(d[C.cancelada])) etiquetas.appendChild(crear('span', 'etiqueta alerta', 'Cancelado'));
    if (String(d[C.devolucion] || '').trim()) etiquetas.appendChild(crear('span', 'etiqueta alerta', 'Devolución'));
    const o = origenDe(p);
    if (o === 'espana') etiquetas.appendChild(crear('span', 'etiqueta', 'España'));
    if (o === 'mexico') etiquetas.appendChild(crear('span', 'etiqueta', 'México'));
    if (etiquetas.childNodes.length) est.appendChild(etiquetas);
    boton.appendChild(est);

    boton.addEventListener('click', () => abrirDetalle(p));
    lista.appendChild(boton);
  });
}

function dibujar() {
  dibujarResumen();
  dibujarLista();
}

function aplicarFiltros() {
  if (!estado.datos) return;
  dibujarResumen();
  dibujarLista();
}

function dato(etiqueta, valor, enlace) {
  if (valor === undefined || valor === null || String(valor).trim() === '') return null;
  const fila = crear('div', 'dato');
  fila.appendChild(crear('span', '', etiqueta));
  const derecha = crear('span');
  if (enlace) {
    const a = crear('a', '', valor);
    a.href = enlace;
    derecha.appendChild(a);
  } else {
    derecha.textContent = valor;
  }
  fila.appendChild(derecha);
  return fila;
}

function bloque(titulo, filas) {
  const validas = filas.filter(Boolean);
  if (!validas.length) return null;
  const cont = crear('div', 'bloque');
  cont.appendChild(crear('h3', '', titulo));
  const caja = crear('div', 'bloque-caja');
  validas.forEach(f => caja.appendChild(f));
  cont.appendChild(caja);
  return cont;
}

function dinero(valor) {
  const t = String(valor || '').trim();
  if (!t) return '';
  return /^[\d.,]+$/.test(t) ? '$' + t : t;
}

function abrirDetalle(pedido) {
  estado.abierto = pedido;
  const d = pedido.datos;
  $('detalle-id').textContent = d[C.id];
  $('detalle-fecha').textContent = d[C.fecha];

  const cuerpo = $('detalle-cuerpo');
  cuerpo.innerHTML = '';

  const control = crear('div', 'bloque');
  control.appendChild(crear('h3', '', 'Gestión del pedido'));
  const caja = crear('div', 'estatus-control');

  const campo = (etiqueta, opciones, actual, id) => {
    const cont = crear('label', 'campo-edicion');
    cont.appendChild(crear('span', '', etiqueta));
    const select = crear('select');
    select.id = id;
    Array.from(new Set(opciones.concat(actual ? [actual] : []))).forEach(op => {
      const o = crear('option', '', op || '—');
      o.value = op;
      if (op === actual) o.selected = true;
      select.appendChild(o);
    });
    cont.appendChild(select);
    caja.appendChild(cont);
    return select;
  };

  const actual = d[C.estatus] || 'Aceptado';
  const selEstatus = campo('Estatus del pedido', estado.datos.estatus, actual, 'select-estatus');
  const selEstDev = campo('Estatus de la devolución', ['', 'Devolución en proceso', 'Devolución aceptada', 'Devolución completada'], d[C.estatusDev] || '', 'select-estdev');
  const selCancelada = campo('Pedido cancelado', ['', 'Sí'], esSi(d[C.cancelada]) ? (d[C.cancelada] || 'Sí') : '', 'select-cancelada');

  const etiquetaAviso = crear('label', 'aviso-correo');
  const casilla = crear('input');
  casilla.type = 'checkbox';
  casilla.id = 'check-avisar';
  casilla.checked = Boolean(String(d[C.correo] || '').trim());
  casilla.disabled = !String(d[C.correo] || '').trim();
  etiquetaAviso.appendChild(casilla);
  etiquetaAviso.appendChild(document.createTextNode('Avisar al cliente por correo si cambia el estatus del pedido'));
  caja.appendChild(etiquetaAviso);

  const guardar = crear('button', 'btn-principal', 'Guardar cambios');
  guardar.type = 'button';
  guardar.addEventListener('click', () => guardarGestion(pedido, { estatus: selEstatus.value, estDev: selEstDev.value, cancelada: selCancelada.value }, casilla.checked, guardar));
  caja.appendChild(guardar);
  control.appendChild(caja);
  cuerpo.appendChild(control);

  const tienda = esTienda(pedido);
  const cliente = bloque('Cliente', [
    dato('Nombre', d[C.nombre]),
    dato('Correo', d[C.correo], d[C.correo] ? 'mailto:' + d[C.correo] : ''),
    dato('Teléfono', d[C.telefono], d[C.telefono] ? 'tel:' + d[C.telefono] : '')
  ]);
  if (cliente) cuerpo.appendChild(cliente);

  const o = origenDe(pedido);
  const entrega = bloque('Entrega', [
    dato('Tipo', tienda ? 'Recoge en tienda' : 'Envío a domicilio'),
    dato('Origen', o === 'espana' ? 'Se pide a España' : (o === 'mexico' ? 'Sale de México' : '')),
    tienda ? null : dato('Calle', [d[C.calle], d[C.numero]].filter(Boolean).join(' ')),
    tienda ? null : dato('Colonia', d[C.colonia]),
    tienda ? null : dato('Ciudad', d[C.ciudad]),
    tienda ? null : dato('Código postal', d[C.cp]),
    tienda ? null : dato('Estado', d[C.estado]),
    tienda ? null : dato('Referencias', d[C.referencia])
  ]);
  if (entrega) cuerpo.appendChild(entrega);

  const prods = crear('div', 'bloque');
  prods.appendChild(crear('h3', '', 'Productos'));
  const cajaProd = crear('div', 'bloque-caja');
  if (!pedido.productos.length) cajaProd.appendChild(crear('p', '', 'Sin productos registrados.'));
  pedido.productos.forEach(p => {
    const fila = crear('div', 'producto');
    if (p.imagen) {
      const foto = crear('img', 'producto-foto');
      foto.src = p.imagen;
      foto.alt = '';
      foto.loading = 'lazy';
      foto.addEventListener('error', () => foto.remove());
      fila.appendChild(foto);
    }
    const izq = crear('div', 'producto-info');
    izq.appendChild(crear('strong', '', p.nombre));
    const det = [p.color, p.talla ? 'Talla ' + p.talla : '', p.grip ? 'Grip ' + p.grip : '', p.belt ? 'Hebilla ' + p.belt : ''].filter(Boolean).join(' · ');
    if (det) izq.appendChild(crear('small', '', det));
    fila.appendChild(izq);
    fila.appendChild(crear('span', '', '× ' + p.cantidad));
    cajaProd.appendChild(fila);
  });
  prods.appendChild(cajaProd);
  cuerpo.appendChild(prods);

  const pago = bloque('Pago', [
    dato('Subtotal', dinero(d[C.subtotal])),
    dato('Envío', dinero(d[C.envio])),
    dato('Descuento', dinero(d[C.descuento])),
    dato('Código', d[C.codigo]),
    dato('Total', dinero(d[C.total]))
  ]);
  if (pago) cuerpo.appendChild(pago);

  const dev = bloque('Devolución', [
    dato('Solicitada', d[C.devolucion]),
    dato('Razón', d[C.razon]),
    dato('Estatus', d[C.estatusDev])
  ]);
  if (dev) cuerpo.appendChild(dev);

  const todo = crear('details', 'todo');
  todo.appendChild(crear('summary', '', 'Ver todos los datos del Sheet'));
  estado.datos.encabezados.forEach((enc, i) => {
    const fila = dato(enc || 'Columna ' + (i + 1), d[i]);
    if (fila) todo.appendChild(fila);
  });
  cuerpo.appendChild(todo);

  $('fondo').classList.remove('oculto');
  $('detalle').classList.remove('oculto');
  $('detalle').setAttribute('aria-hidden', 'false');
}

function cerrarDetalle() {
  estado.abierto = null;
  $('fondo').classList.add('oculto');
  $('detalle').classList.add('oculto');
  $('detalle').setAttribute('aria-hidden', 'true');
}

async function guardarGestion(pedido, valores, avisar, boton) {
  const d = pedido.datos;
  const campos = {};
  if (valores.estatus !== (d[C.estatus] || 'Aceptado')) campos[C.estatus] = valores.estatus;
  if (valores.estDev !== (d[C.estatusDev] || '')) campos[C.estatusDev] = valores.estDev;
  if (valores.cancelada !== (esSi(d[C.cancelada]) ? (d[C.cancelada] || 'Sí') : '')) campos[C.cancelada] = valores.cancelada;
  if (!Object.keys(campos).length) {
    mostrarAviso('No hay cambios que guardar.');
    return;
  }
  boton.disabled = true;
  boton.textContent = 'Guardando...';
  try {
    const r = await llamar('admin-guardar', { cuerpo: { idEnvio: d[C.id], fila: pedido.fila, campos, avisar } });
    Object.keys(campos).forEach(k => { d[k] = campos[k]; });
    const cambioEstatus = Object.prototype.hasOwnProperty.call(campos, C.estatus);
    mostrarAviso(cambioEstatus && avisar ? (r.enviado ? 'Guardado y correo enviado al cliente.' : 'Guardado. No se pudo enviar el correo.') : 'Cambios guardados.');
    pedido.busqueda = textoBusqueda(pedido);
    dibujar();
    cerrarDetalle();
  } catch (error) {
    mostrarAviso(error.message);
    boton.disabled = false;
    boton.textContent = 'Guardar cambios';
  }
}

function numero(valor) {
  const n = parseFloat(String(valor || '').replace(/[^0-9.\-]/g, ''));
  return Number.isFinite(n) ? n : 0;
}

function fechaDe(pedido) {
  const m = String(pedido.datos[C.fecha] || '').match(/(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2}))?/);
  if (!m) return null;
  return new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]), Number(m[4] || 0), Number(m[5] || 0));
}

function dineroCorto(n) {
  return '$' + Math.round(n).toLocaleString('es-MX');
}

function resumenPeriodo(pedidos) {
  const r = { ventas: 0, pedidos: 0, unidades: 0, descuentos: 0 };
  pedidos.forEach(p => {
    r.ventas += numero(p.datos[C.total]);
    r.pedidos += 1;
    r.descuentos += numero(p.datos[C.descuento]);
    p.productos.forEach(x => { r.unidades += numero(x.cantidad) || 1; });
  });
  r.ticket = r.pedidos ? r.ventas / r.pedidos : 0;
  return r;
}

function variacion(actual, anterior) {
  if (!anterior) return actual ? { texto: 'Nuevo', clase: 'sube' } : { texto: '—', clase: '' };
  const v = ((actual - anterior) / anterior) * 100;
  const signo = v > 0 ? '▲ ' : (v < 0 ? '▼ ' : '');
  return { texto: signo + Math.abs(v).toFixed(0) + '% vs periodo anterior', clase: v > 0 ? 'sube' : (v < 0 ? 'baja' : '') };
}

function tarjetaKpi(titulo, valor, v) {
  const t = crear('div', 'kpi');
  t.appendChild(crear('span', 'kpi-titulo', titulo));
  t.appendChild(crear('strong', 'kpi-valor', valor));
  if (v) t.appendChild(crear('span', 'kpi-var ' + v.clase, v.texto));
  return t;
}

function graficaBarras(puntos) {
  const NS = 'http://www.w3.org/2000/svg';
  const ancho = 900;
  const alto = 260;
  const margen = { i: 56, d: 10, s: 12, b: 34 };
  const max = Math.max(1, ...puntos.map(p => p.ventas));
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 ' + ancho + ' ' + alto);
  svg.setAttribute('class', 'grafica');
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', 'Ventas por periodo');
  const util = alto - margen.s - margen.b;
  for (let i = 0; i <= 4; i++) {
    const y = margen.s + util - (util * i) / 4;
    const linea = document.createElementNS(NS, 'line');
    linea.setAttribute('x1', margen.i); linea.setAttribute('x2', ancho - margen.d);
    linea.setAttribute('y1', y); linea.setAttribute('y2', y);
    linea.setAttribute('class', 'g-linea');
    svg.appendChild(linea);
    const t = document.createElementNS(NS, 'text');
    t.setAttribute('x', margen.i - 8); t.setAttribute('y', y + 4);
    t.setAttribute('text-anchor', 'end'); t.setAttribute('class', 'g-texto');
    t.textContent = dineroCorto((max * i) / 4);
    svg.appendChild(t);
  }
  const paso = (ancho - margen.i - margen.d) / puntos.length;
  const cadaCuanto = Math.ceil(puntos.length / 12);
  puntos.forEach((p, i) => {
    const h = (p.ventas / max) * util;
    const x = margen.i + i * paso + paso * 0.15;
    const barra = document.createElementNS(NS, 'rect');
    barra.setAttribute('x', x); barra.setAttribute('width', Math.max(2, paso * 0.7));
    barra.setAttribute('y', margen.s + util - h); barra.setAttribute('height', h);
    barra.setAttribute('class', 'g-barra');
    const tip = document.createElementNS(NS, 'title');
    tip.textContent = p.etiqueta + ': ' + dineroCorto(p.ventas) + ' · ' + p.pedidos + (p.pedidos === 1 ? ' pedido' : ' pedidos');
    barra.appendChild(tip);
    svg.appendChild(barra);
    if (i % cadaCuanto === 0) {
      const t = document.createElementNS(NS, 'text');
      t.setAttribute('x', x + paso * 0.35); t.setAttribute('y', alto - 12);
      t.setAttribute('text-anchor', 'middle'); t.setAttribute('class', 'g-texto');
      t.textContent = p.etiqueta;
      svg.appendChild(t);
    }
  });
  return svg;
}

function agruparPuntos(pedidos, desde, hasta) {
  const dias = Math.max(1, Math.round((hasta - desde) / 86400000));
  const modo = dias <= 45 ? 'dia' : (dias <= 200 ? 'semana' : 'mes');
  const mapa = new Map();
  const clave = f => {
    const d = new Date(f.getFullYear(), f.getMonth(), f.getDate());
    if (modo === 'semana') d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
    if (modo === 'mes') d.setDate(1);
    return d;
  };
  const etiqueta = d => modo === 'mes'
    ? d.toLocaleDateString('es-MX', { month: 'short', year: '2-digit' })
    : d.toLocaleDateString('es-MX', { day: 'numeric', month: 'short' });
  const siguiente = d => {
    const n = new Date(d);
    if (modo === 'dia') n.setDate(n.getDate() + 1);
    else if (modo === 'semana') n.setDate(n.getDate() + 7);
    else n.setMonth(n.getMonth() + 1);
    return n;
  };
  for (let d = clave(desde); d <= hasta; d = siguiente(d)) {
    mapa.set(d.getTime(), { etiqueta: etiqueta(d), ventas: 0, pedidos: 0 });
  }
  pedidos.forEach(p => {
    const k = clave(fechaDe(p)).getTime();
    const punto = mapa.get(k);
    if (punto) {
      punto.ventas += numero(p.datos[C.total]);
      punto.pedidos += 1;
    }
  });
  return Array.from(mapa.values());
}

function listaBarras(titulo, filas, formato) {
  const cont = crear('div', 'panel-stat');
  cont.appendChild(crear('h3', '', titulo));
  if (!filas.length) {
    cont.appendChild(crear('p', 'stat-vacio', 'Sin datos en este periodo.'));
    return cont;
  }
  const max = Math.max(...filas.map(f => f[1]));
  filas.forEach(([nombre, valor]) => {
    const fila = crear('div', 'stat-fila');
    const cab = crear('div', 'stat-cab');
    cab.appendChild(crear('span', 'stat-nombre', nombre));
    cab.appendChild(crear('strong', '', formato ? formato(valor) : String(valor)));
    fila.appendChild(cab);
    const pista = crear('div', 'stat-pista');
    const relleno = crear('div', 'stat-relleno');
    relleno.style.width = Math.max(3, (valor / max) * 100) + '%';
    pista.appendChild(relleno);
    fila.appendChild(pista);
    cont.appendChild(fila);
  });
  return cont;
}

function contar(pedidos, fn, usarVentas) {
  const m = new Map();
  pedidos.forEach(p => {
    const k = fn(p);
    if (!k) return;
    m.set(k, (m.get(k) || 0) + (usarVentas ? numero(p.datos[C.total]) : 1));
  });
  return Array.from(m.entries()).sort((a, b) => b[1] - a[1]);
}

function dibujarEstadisticas() {
  const cont = $('stats-cuerpo');
  cont.innerHTML = '';
  const dias = Number($('stats-periodo').value);
  const ahora = new Date();
  const finDia = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate(), 23, 59, 59);
  const conFecha = estado.datos.pedidos.filter(p => fechaDe(p));
  const validos = conFecha.filter(p => !esSi(p.datos[C.cancelada]));
  const cancelados = conFecha.filter(p => esSi(p.datos[C.cancelada]));

  let desde;
  if (dias === 0) {
    desde = validos.length ? new Date(Math.min(...validos.map(p => fechaDe(p).getTime()))) : new Date(ahora);
    desde = new Date(desde.getFullYear(), desde.getMonth(), desde.getDate());
  } else {
    desde = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate() - dias + 1);
  }

  const enRango = (p, a, b) => { const f = fechaDe(p); return f >= a && f <= b; };
  const actuales = validos.filter(p => enRango(p, desde, finDia));
  const r = resumenPeriodo(actuales);

  let ant = null;
  if (dias) {
    const hastaAnt = new Date(desde.getTime() - 1);
    const desdeAnt = new Date(desde.getFullYear(), desde.getMonth(), desde.getDate() - dias);
    ant = resumenPeriodo(validos.filter(p => enRango(p, desdeAnt, hastaAnt)));
  }

  const kpis = crear('div', 'kpis');
  kpis.appendChild(tarjetaKpi('Ventas', dineroCorto(r.ventas), ant && variacion(r.ventas, ant.ventas)));
  kpis.appendChild(tarjetaKpi('Pedidos', String(r.pedidos), ant && variacion(r.pedidos, ant.pedidos)));
  kpis.appendChild(tarjetaKpi('Ticket promedio', dineroCorto(r.ticket), ant && variacion(r.ticket, ant.ticket)));
  kpis.appendChild(tarjetaKpi('Piezas vendidas', String(r.unidades), ant && variacion(r.unidades, ant.unidades)));
  cont.appendChild(kpis);

  const panelGrafica = crear('div', 'panel-stat panel-ancho');
  panelGrafica.appendChild(crear('h3', '', 'Ventas en el tiempo'));
  panelGrafica.appendChild(graficaBarras(agruparPuntos(actuales, desde, finDia)));
  panelGrafica.appendChild(crear('p', 'stat-nota', 'Pasa el cursor o toca una barra para ver el monto y los pedidos.'));
  cont.appendChild(panelGrafica);

  const rejilla = crear('div', 'rejilla-stats');
  const piezas = new Map();
  actuales.forEach(p => p.productos.forEach(x => {
    const n = String(x.nombre || '').trim();
    if (n) piezas.set(n, (piezas.get(n) || 0) + (numero(x.cantidad) || 1));
  }));
  rejilla.appendChild(listaBarras('Productos más vendidos (piezas)', Array.from(piezas.entries()).sort((a, b) => b[1] - a[1]).slice(0, 10)));
  rejilla.appendChild(listaBarras('Pedidos por estatus', contar(actuales, p => nombresEstatus().get(sinAcentos(p.datos[C.estatus] || 'Aceptado')))));
  rejilla.appendChild(listaBarras('Ventas por estado', contar(actuales, p => (esTienda(p) ? '' : String(p.datos[C.estado] || '').trim()), true).slice(0, 8), dineroCorto));
  rejilla.appendChild(listaBarras('Envío a domicilio vs tienda', contar(actuales, p => (esTienda(p) ? 'Recoge en tienda' : 'Envío a domicilio'))));
  rejilla.appendChild(listaBarras('Origen del pedido', contar(actuales, p => ({ espana: 'Se pide a España', mexico: 'Sale de México', sin: 'Sin origen' })[origenDe(p)])));
  rejilla.appendChild(listaBarras('Códigos de descuento', contar(actuales, p => String(p.datos[C.codigo] || '').trim().toUpperCase())));
  cont.appendChild(rejilla);

  const periodoCanc = cancelados.filter(p => enRango(p, desde, finDia)).length;
  const devoluciones = actuales.filter(p => String(p.datos[C.devolucion] || '').trim()).length;
  const pie = crear('p', 'stat-nota', 'En este periodo: ' + periodoCanc + ' cancelados (no cuentan en las ventas) y ' + devoluciones + ' con devolución solicitada. Descuentos otorgados: ' + dineroCorto(r.descuentos) + '.');
  cont.appendChild(pie);
}

function mostrarVista(vista) {
  const stats = vista === 'stats';
  $('vista-pedidos').classList.toggle('oculto', stats);
  $('vista-stats').classList.toggle('oculto', !stats);
  $('tab-pedidos').classList.toggle('activo', !stats);
  $('tab-stats').classList.toggle('activo', stats);
  if (stats && estado.datos) dibujarEstadisticas();
}

function campoNuevo(etiqueta, id, opciones) {
  const cont = crear('label', 'campo-edicion');
  cont.appendChild(crear('span', '', etiqueta));
  let control;
  if (opciones && opciones.select) {
    control = crear('select');
    opciones.select.forEach(([valor, texto]) => {
      const o = crear('option', '', texto);
      o.value = valor;
      control.appendChild(o);
    });
  } else {
    control = crear('input');
    control.type = (opciones && opciones.tipo) || 'text';
    if (opciones && opciones.lista) control.setAttribute('list', opciones.lista);
    if (opciones && opciones.max) control.maxLength = opciones.max;
    if (opciones && opciones.inputmode) control.inputMode = opciones.inputmode;
  }
  control.id = id;
  cont.appendChild(control);
  if (opciones && opciones.clase) cont.classList.add(opciones.clase);
  return cont;
}

function filaProductoNuevo(alCambiar) {
  const fila = crear('div', 'prod-nuevo');
  const defs = [['nombre', 'Producto', 'nombre-prod'], ['cantidad', 'Cant.', ''], ['precio', 'Precio', ''], ['talla', 'Talla', ''], ['color', 'Color', ''], ['grip', 'Grip', ''], ['belt', 'Belt', '']];
  defs.forEach(([clave, etiqueta, clase]) => {
    const input = crear('input', clase);
    input.type = clave === 'cantidad' || clave === 'precio' ? 'number' : 'text';
    if (clave === 'cantidad') { input.min = '1'; input.value = '1'; }
    if (clave === 'precio') { input.min = '0'; input.step = '0.01'; input.inputMode = 'decimal'; }
    if (clave === 'nombre') input.setAttribute('list', 'lista-catalogo');
    input.placeholder = etiqueta;
    input.title = etiqueta;
    input.dataset.clave = clave;
    input.addEventListener('input', () => {
      if (clave === 'nombre' || clave === 'color') {
        const item = (estado.datos.catalogo || []).find(x => sinAcentos(x.nombre) === sinAcentos(fila.querySelector('[data-clave="nombre"]').value));
        if (item) {
          const col = (item.colores || []).find(x => sinAcentos(x.color) === sinAcentos(fila.querySelector('[data-clave="color"]').value));
          fila.querySelector('[data-clave="precio"]').value = col ? col.precio : (item.precio || '');
        }
      }
      alCambiar();
    });
    fila.appendChild(input);
  });
  const quitar = crear('button', 'btn-quitar', '✕');
  quitar.type = 'button';
  quitar.title = 'Quitar producto';
  quitar.addEventListener('click', () => { fila.remove(); alCambiar(); });
  fila.appendChild(quitar);
  return fila;
}

function abrirNuevoPedido() {
  estado.abierto = { nuevo: true };
  $('detalle-id').textContent = 'Nuevo pedido';
  $('detalle-fecha').textContent = 'Pedido manual';

  const cuerpo = $('detalle-cuerpo');
  cuerpo.innerHTML = '';

  const datalist = crear('datalist');
  datalist.id = 'lista-catalogo';
  (estado.datos.catalogo || []).forEach(x => {
    const o = crear('option');
    o.value = x.nombre;
    datalist.appendChild(o);
  });
  cuerpo.appendChild(datalist);

  const bloqueCliente = crear('div', 'bloque');
  bloqueCliente.appendChild(crear('h3', '', 'Cliente'));
  const rejCliente = crear('div', 'rejilla-edicion');
  rejCliente.appendChild(campoNuevo('Nombre(s)', 'n-nombre'));
  rejCliente.appendChild(campoNuevo('Apellidos', 'n-apellidos'));
  rejCliente.appendChild(campoNuevo('Teléfono', 'n-telefono', { tipo: 'tel' }));
  rejCliente.appendChild(campoNuevo('Correo (opcional)', 'n-correo', { tipo: 'email' }));
  bloqueCliente.appendChild(rejCliente);
  cuerpo.appendChild(bloqueCliente);

  const bloqueEntrega = crear('div', 'bloque');
  bloqueEntrega.appendChild(crear('h3', '', 'Entrega'));
  const rejEntrega = crear('div', 'rejilla-edicion');
  rejEntrega.appendChild(campoNuevo('Tipo de entrega', 'n-tipo', { select: [['envio', 'Envío a domicilio'], ['tienda', 'Recoge en tienda']] }));
  rejEntrega.appendChild(campoNuevo('Origen', 'n-origen', { select: [['', 'Automático'], ['México', 'Sale de México'], ['España', 'Se pide a España']] }));
  const dir = crear('div', 'rejilla-edicion rejilla-dir');
  dir.appendChild(campoNuevo('Código postal', 'n-cp', { max: 5, inputmode: 'numeric' }));
  dir.appendChild(campoNuevo('Calle', 'n-calle'));
  dir.appendChild(campoNuevo('Número', 'n-numero'));
  dir.appendChild(campoNuevo('Colonia', 'n-colonia'));
  dir.appendChild(campoNuevo('Ciudad', 'n-ciudad'));
  dir.appendChild(campoNuevo('Estado', 'n-estado'));
  dir.appendChild(campoNuevo('Referencias (opcional)', 'n-referencia', { max: 120, clase: 'campo-ancho' }));
  bloqueEntrega.appendChild(rejEntrega);
  bloqueEntrega.appendChild(dir);
  cuerpo.appendChild(bloqueEntrega);

  const bloqueProd = crear('div', 'bloque');
  bloqueProd.appendChild(crear('h3', '', 'Productos'));
  const listaProd = crear('div', 'lista-prod-edicion');
  bloqueProd.appendChild(listaProd);
  const bloquePago = crear('div', 'bloque');
  bloquePago.appendChild(crear('h3', '', 'Pago'));
  const rejPago = crear('div', 'rejilla-edicion');
  rejPago.appendChild(campoNuevo('Código de descuento', 'n-codigo'));
  rejPago.appendChild(campoNuevo('Descuento ($)', 'n-descuento', { tipo: 'number', inputmode: 'decimal' }));
  bloquePago.appendChild(rejPago);
  const totales = crear('div', 'totales-nuevo');
  bloquePago.appendChild(totales);

  const recalcular = () => {
    const filas = Array.from(listaProd.querySelectorAll('.prod-nuevo'));
    const subtotal = filas.reduce((suma, f) => suma + numero(f.querySelector('[data-clave="precio"]').value) * Math.max(1, numero(f.querySelector('[data-clave="cantidad"]').value) || 1), 0);
    const descuento = Math.min(numero($('n-descuento').value), subtotal);
    const base = subtotal - descuento;
    const tienda = $('n-tipo').value === 'tienda';
    const envio = tienda || !base ? 0 : (base >= 5000 ? 0 : 280);
    totales.innerHTML = '';
    [['Subtotal', subtotal - descuento], ['Envío', envio], ['Total', base + envio]].forEach(([n, v]) => {
      const f = crear('div', 'total-fila' + (n === 'Total' ? ' total-final' : ''));
      f.appendChild(crear('span', '', n));
      f.appendChild(crear('strong', '', '$ ' + v.toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })));
      totales.appendChild(f);
    });
    dir.classList.toggle('oculto', tienda);
  };

  listaProd.appendChild(filaProductoNuevo(recalcular));
  const agregar = crear('button', 'btn-claro', '+ Agregar producto');
  agregar.type = 'button';
  agregar.addEventListener('click', () => listaProd.appendChild(filaProductoNuevo(recalcular)));
  bloqueProd.appendChild(agregar);
  cuerpo.appendChild(bloqueProd);
  cuerpo.appendChild(bloquePago);

  ['n-tipo', 'n-descuento'].forEach(id => $(id).addEventListener('input', recalcular));
  recalcular();

  const pie = crear('div', 'pie-edicion');
  const cancelar = crear('button', 'btn-claro', 'Cancelar');
  cancelar.type = 'button';
  cancelar.addEventListener('click', cerrarDetalle);
  const crearBtn = crear('button', 'btn-principal', 'Crear pedido');
  crearBtn.type = 'button';
  crearBtn.addEventListener('click', () => guardarNuevoPedido(listaProd, crearBtn));
  pie.appendChild(cancelar);
  pie.appendChild(crearBtn);
  cuerpo.appendChild(pie);

  $('fondo').classList.remove('oculto');
  $('detalle').classList.remove('oculto');
  $('detalle').setAttribute('aria-hidden', 'false');
}

async function guardarNuevoPedido(listaProd, boton) {
  const v = id => $(id).value.trim();
  const tipo = v('n-tipo');
  const requeridos = ['n-nombre', 'n-apellidos', 'n-telefono'].concat(tipo === 'envio' ? ['n-cp', 'n-calle', 'n-numero', 'n-colonia', 'n-ciudad', 'n-estado'] : []);
  const faltante = requeridos.find(id => !v(id));
  if (faltante) {
    $(faltante).focus();
    mostrarAviso('Completa los campos obligatorios.');
    return;
  }

  const productos = Array.from(listaProd.querySelectorAll('.prod-nuevo')).map(f => {
    const p = {};
    f.querySelectorAll('input').forEach(i => { p[i.dataset.clave] = i.value.trim(); });
    return p;
  }).filter(p => p.nombre);

  if (!productos.length || productos.some(p => !(numero(p.precio) > 0))) {
    mostrarAviso('Agrega al menos un producto con su precio.');
    return;
  }

  const cuerpo = {
    nombre: v('n-nombre'), apellidos: v('n-apellidos'), telefono: v('n-telefono'), correo: v('n-correo'),
    tipo, origen: v('n-origen'),
    direccion: { cp: v('n-cp'), calle: v('n-calle'), numero: v('n-numero'), colonia: v('n-colonia'), ciudad: v('n-ciudad'), estado: v('n-estado'), referencia: v('n-referencia') },
    productos, codigo: v('n-codigo'), descuento: numero(v('n-descuento'))
  };

  const texto = boton.textContent;
  boton.disabled = true;
  boton.textContent = 'Creando...';
  try {
    const r = await llamar('admin-nuevo', { cuerpo });
    mostrarAviso('Pedido ' + r.idEnvio + ' creado.');
    cerrarDetalle();
    await cargar(false);
  } catch (error) {
    mostrarAviso(error.message);
    boton.disabled = false;
    boton.textContent = texto;
  }
}

async function cargar(silencioso) {
  try {
    const datos = await llamar('admin-lista');
    datos.pedidos.forEach(p => { p.busqueda = textoBusqueda(p); });
    estado.datos = datos;
    $('barra-usuario').textContent = datos.usuario.correo;
    $('btn-accesos').classList.toggle('oculto', !datos.usuario.esPrincipal);
    $('btn-api').classList.toggle('oculto', !datos.usuario.esPrincipal);
    $('pantalla-acceso').classList.add('oculto');
    $('app').classList.remove('oculto');
    if (!$('vista-stats').classList.contains('oculto')) dibujarEstadisticas();
    if (!estado.abierto) dibujar();
    else dibujarResumen();
  } catch (error) {
    if (silencioso) return;
    if (error.status === 403 || error.status === 401) {
      await signOut(auth);
      $('app').classList.add('oculto');
      $('pantalla-acceso').classList.remove('oculto');
      $('acceso-mensaje').textContent = error.status === 403
        ? 'Tu correo no tiene acceso. Pídele acceso al administrador.'
        : 'Tu sesión no es válida. Intenta de nuevo.';
    } else {
      mostrarAviso(error.message);
      clearTimeout(mostrarAviso.t);
      $('pantalla-acceso').classList.add('oculto');
      $('app').classList.remove('oculto');
    }
  }
}

function programarActualizacion() {
  clearInterval(estado.temporizador);
  estado.temporizador = setInterval(() => {
    if (document.visibilityState === 'visible' && !estado.abierto && auth.currentUser) cargar(true);
  }, 120000);
}

async function dibujarAccesos() {
  const cont = $('lista-accesos');
  cont.innerHTML = '';
  try {
    const datos = await llamar('admin-accesos');
    datos.principales.forEach(c => {
      const fila = crear('div', 'acceso-item');
      fila.appendChild(crear('span', '', c + ' (principal)'));
      cont.appendChild(fila);
    });
    if (!datos.adicionales.length) cont.appendChild(crear('p', 'modal-texto', 'Todavía no has dado acceso a nadie más.'));
    datos.adicionales.forEach(c => {
      const fila = crear('div', 'acceso-item');
      fila.appendChild(crear('span', '', c));
      const quitar = crear('button', '', 'Quitar');
      quitar.type = 'button';
      quitar.addEventListener('click', async () => {
        try {
          await llamar('admin-accesos', { cuerpo: { operacion: 'quitar', correo: c } });
          dibujarAccesos();
        } catch (error) {
          $('accesos-mensaje').textContent = error.message;
        }
      });
      fila.appendChild(quitar);
      cont.appendChild(fila);
    });
  } catch (error) {
    $('accesos-mensaje').textContent = error.message;
  }
}

$('btn-entrar').addEventListener('click', async () => {
  $('acceso-mensaje').textContent = '';
  try {
    await signInWithPopup(auth, proveedor);
  } catch (error) {
    if (error.code !== 'auth/popup-closed-by-user' && error.code !== 'auth/cancelled-popup-request') {
      $('acceso-mensaje').textContent = 'No se pudo iniciar sesión. Intenta de nuevo.';
    }
  }
});

$('btn-salir').addEventListener('click', async () => {
  await signOut(auth);
  cerrarDetalle();
  estado.datos = null;
  $('app').classList.add('oculto');
  $('pantalla-acceso').classList.remove('oculto');
});

$('btn-actualizar').addEventListener('click', async () => {
  await cargar(false);
  mostrarAviso('Lista actualizada.');
});

$('buscar').addEventListener('input', evento => {
  estado.filtros.texto = evento.target.value;
  aplicarFiltros();
});
$('filtro-estatus').addEventListener('change', evento => {
  estado.filtros.estatus = evento.target.value;
  aplicarFiltros();
});
$('filtro-fecha').addEventListener('change', evento => {
  estado.filtros.fecha = evento.target.value;
  aplicarFiltros();
});
$('filtro-tipo').addEventListener('change', evento => {
  estado.filtros.tipo = evento.target.value;
  aplicarFiltros();
});
$('filtro-origen').addEventListener('change', evento => {
  estado.filtros.origen = evento.target.value;
  aplicarFiltros();
});

$('btn-nuevo').addEventListener('click', () => { if (estado.datos) abrirNuevoPedido(); });
$('tab-pedidos').addEventListener('click', () => mostrarVista('pedidos'));
$('tab-stats').addEventListener('click', () => mostrarVista('stats'));
$('stats-periodo').addEventListener('change', () => { if (estado.datos) dibujarEstadisticas(); });

$('cerrar-detalle').addEventListener('click', cerrarDetalle);
$('fondo').addEventListener('click', cerrarDetalle);
document.addEventListener('keydown', evento => {
  if (evento.key === 'Escape') {
    cerrarDetalle();
    $('modal-accesos').classList.add('oculto');
    $('modal-api').classList.add('oculto');
  }
});

$('btn-accesos').addEventListener('click', () => {
  $('accesos-mensaje').textContent = '';
  $('modal-accesos').classList.remove('oculto');
  dibujarAccesos();
});
$('cerrar-accesos').addEventListener('click', () => $('modal-accesos').classList.add('oculto'));
$('modal-accesos').addEventListener('click', evento => {
  if (evento.target === $('modal-accesos')) $('modal-accesos').classList.add('oculto');
});
$('form-accesos').addEventListener('submit', async evento => {
  evento.preventDefault();
  $('accesos-mensaje').textContent = '';
  try {
    await llamar('admin-accesos', { cuerpo: { operacion: 'agregar', correo: $('correo-acceso').value } });
    $('correo-acceso').value = '';
    dibujarAccesos();
  } catch (error) {
    $('accesos-mensaje').textContent = error.message;
  }
});

function fechaCorta(ms) {
  if (!ms) return '';
  return new Date(ms).toLocaleString('es-MX', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

function dibujarClaves(claves) {
  const cont = $('lista-claves');
  cont.innerHTML = '';
  if (!claves.length) {
    cont.appendChild(crear('p', 'modal-texto', 'Todavía no has creado ninguna clave.'));
    return;
  }
  claves.forEach(c => {
    const fila = crear('div', 'clave-item');
    const info = crear('div');
    info.appendChild(crear('strong', '', c.nombre));
    info.appendChild(crear('small', '', c.prefijo + '… · ' + (c.datosCliente ? 'Con datos del cliente' : 'Sin datos del cliente')));
    info.appendChild(crear('small', '', 'Creada ' + fechaCorta(c.creada) + ' · ' + (c.ultimoUso ? 'Último uso ' + fechaCorta(c.ultimoUso) : 'Sin usar todavía')));
    fila.appendChild(info);
    const revocar = crear('button', '', 'Revocar');
    revocar.type = 'button';
    revocar.addEventListener('click', async () => {
      if (!window.confirm('¿Revocar la clave "' + c.nombre + '"? El sistema que la use dejará de funcionar.')) return;
      try {
        const r = await llamar('admin-claves', { cuerpo: { operacion: 'revocar', id: c.id } });
        dibujarClaves(r.claves);
      } catch (error) {
        $('api-mensaje').textContent = error.message;
      }
    });
    fila.appendChild(revocar);
    cont.appendChild(fila);
  });
}

async function abrirApi() {
  $('api-mensaje').textContent = '';
  $('clave-nueva').classList.add('oculto');
  $('clave-valor').textContent = '';
  $('api-url-pedidos').textContent = location.origin + '/api/v1/pedidos';
  $('api-url-ventas').textContent = location.origin + '/api/v1/ventas';
  $('modal-api').classList.remove('oculto');
  $('lista-claves').innerHTML = '';
  try {
    const r = await llamar('admin-claves');
    dibujarClaves(r.claves);
  } catch (error) {
    $('api-mensaje').textContent = error.message;
  }
}

$('btn-api').addEventListener('click', abrirApi);
$('cerrar-api').addEventListener('click', () => $('modal-api').classList.add('oculto'));
$('modal-api').addEventListener('click', evento => {
  if (evento.target === $('modal-api')) $('modal-api').classList.add('oculto');
  const boton = evento.target.closest && evento.target.closest('[data-copiar]');
  if (boton) {
    const texto = $(boton.dataset.copiar).textContent;
    navigator.clipboard.writeText(texto).then(() => {
      boton.textContent = 'Copiado';
      setTimeout(() => { boton.textContent = 'Copiar'; }, 1500);
    }).catch(() => {
      $('api-mensaje').textContent = 'No se pudo copiar. Selecciona el texto y cópialo.';
    });
  }
});
$('form-claves').addEventListener('submit', async evento => {
  evento.preventDefault();
  $('api-mensaje').textContent = '';
  try {
    const r = await llamar('admin-claves', { cuerpo: { operacion: 'crear', nombre: $('clave-nombre').value, datosCliente: $('clave-cliente').checked } });
    $('clave-nombre').value = '';
    $('clave-cliente').checked = false;
    $('clave-valor').textContent = r.clave;
    $('clave-nueva').classList.remove('oculto');
    dibujarClaves(r.claves);
  } catch (error) {
    $('api-mensaje').textContent = error.message;
  }
});

onAuthStateChanged(auth, usuario => {
  if (usuario) {
    cargar(false);
    programarActualizacion();
  } else {
    $('app').classList.add('oculto');
    $('pantalla-acceso').classList.remove('oculto');
  }
});