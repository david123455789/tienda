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
  fecha: 17, cancelada: 18, tipo: 19, codigo: 20, descuento: 21, origen: 22
};

const $ = id => document.getElementById(id);

const estado = {
  datos: null,
  filtros: { texto: '', estatus: '', tipo: '', origen: '' },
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
    if (f.estatus && (p.datos[C.estatus] || 'Aceptado') !== f.estatus) return false;
    if (f.tipo === 'tienda' && !esTienda(p)) return false;
    if (f.tipo === 'envio' && esTienda(p)) return false;
    if (f.origen && origenDe(p) !== f.origen) return false;
    if (texto && !p.busqueda.includes(texto)) return false;
    return true;
  });
}

function dibujarResumen() {
  const cont = $('resumen');
  cont.innerHTML = '';
  const conteos = {};
  estado.datos.pedidos.forEach(p => {
    const e = p.datos[C.estatus] || 'Aceptado';
    conteos[e] = (conteos[e] || 0) + 1;
  });

  const nombres = Array.from(new Set(estado.datos.estatus.concat(Object.keys(conteos))));
  const items = [['', 'Todos', estado.datos.pedidos.length]].concat(nombres.map(n => [n, n, conteos[n] || 0]));

  items.forEach(([valor, etiqueta, cuenta]) => {
    const chip = crear('button', 'chip' + (estado.filtros.estatus === valor ? ' activo' : ''));
    chip.type = 'button';
    chip.appendChild(crear('strong', '', String(cuenta)));
    chip.appendChild(crear('span', '', etiqueta));
    chip.addEventListener('click', () => {
      estado.filtros.estatus = valor;
      dibujar();
    });
    cont.appendChild(chip);
  });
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

    const prod = crear('div', 'fila-prod fila-prod-col', productosTexto(p) || 'Sin productos');
    boton.appendChild(prod);

    boton.appendChild(crear('div', 'fila-total', dinero(d[C.total])));

    const est = crear('div', 'fila-estado');
    est.appendChild(crear('span', 'pildora ' + claseEstatus(d[C.estatus] || 'Aceptado'), d[C.estatus] || 'Aceptado'));
    const etiquetas = crear('div');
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
  control.appendChild(crear('h3', '', 'Estatus'));
  const caja = crear('div', 'estatus-control');
  const select = crear('select');
  select.id = 'select-estatus';
  const actual = d[C.estatus] || 'Aceptado';
  Array.from(new Set(estado.datos.estatus.concat([actual]))).forEach(op => {
    const o = crear('option', '', op);
    o.value = op;
    if (op === actual) o.selected = true;
    select.appendChild(o);
  });
  caja.appendChild(select);

  const etiquetaAviso = crear('label', 'aviso-correo');
  const casilla = crear('input');
  casilla.type = 'checkbox';
  casilla.id = 'check-avisar';
  casilla.checked = Boolean(String(d[C.correo] || '').trim());
  casilla.disabled = !String(d[C.correo] || '').trim();
  etiquetaAviso.appendChild(casilla);
  etiquetaAviso.appendChild(document.createTextNode('Avisar al cliente por correo'));
  caja.appendChild(etiquetaAviso);

  const guardar = crear('button', 'btn-principal', 'Guardar estatus');
  guardar.type = 'button';
  guardar.addEventListener('click', () => guardarEstatus(pedido, select.value, casilla.checked, guardar));
  caja.appendChild(guardar);
  control.appendChild(caja);
  cuerpo.appendChild(control);

  const editar = crear('button', 'btn-claro btn-editar', 'Editar pedido completo');
  editar.type = 'button';
  editar.addEventListener('click', () => abrirEdicion(pedido));
  cuerpo.appendChild(editar);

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
    tienda ? null : dato('Estado', d[C.estado])
  ]);
  if (entrega) cuerpo.appendChild(entrega);

  const prods = crear('div', 'bloque');
  prods.appendChild(crear('h3', '', 'Productos'));
  const cajaProd = crear('div', 'bloque-caja');
  if (!pedido.productos.length) cajaProd.appendChild(crear('p', '', 'Sin productos registrados.'));
  pedido.productos.forEach(p => {
    const fila = crear('div', 'producto');
    const izq = crear('div');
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

async function guardarEstatus(pedido, nuevo, avisar, boton) {
  const d = pedido.datos;
  if (nuevo === (d[C.estatus] || 'Aceptado')) {
    mostrarAviso('Ese ya es el estatus actual.');
    return;
  }
  boton.disabled = true;
  boton.textContent = 'Guardando...';
  try {
    const r = await llamar('admin-estatus', { cuerpo: { idEnvio: d[C.id], fila: pedido.fila, estatus: nuevo, avisar } });
    d[C.estatus] = nuevo;
    mostrarAviso(avisar ? (r.enviado ? 'Estatus guardado y correo enviado.' : 'Estatus guardado. No se pudo enviar el correo.') : 'Estatus guardado.');
    dibujar();
    cerrarDetalle();
  } catch (error) {
    mostrarAviso(error.message);
    boton.disabled = false;
    boton.textContent = 'Guardar estatus';
  }
}

const OPCIONES = {
  [C.tipo]: ['Envio', 'Tienda'],
  [C.cancelada]: ['', 'Sí'],
  [C.devolucion]: ['', 'Sí'],
  [C.estatusDev]: ['', 'Devolución en proceso', 'Devolución aceptada', 'Devolución completada'],
  [C.origen]: ['', 'México', 'España']
};

function campoEdicion(indice, etiqueta, valor) {
  const cont = crear('label', 'campo-edicion');
  cont.appendChild(crear('span', '', etiqueta));
  let control;
  if (indice === C.estatus || OPCIONES[indice]) {
    control = crear('select');
    const base = indice === C.estatus ? estado.datos.estatus : OPCIONES[indice];
    Array.from(new Set(base.concat(valor ? [valor] : []))).forEach(op => {
      const o = crear('option', '', op || '—');
      o.value = op;
      if (op === valor) o.selected = true;
      control.appendChild(o);
    });
  } else {
    control = crear('input');
    control.type = 'text';
    control.value = valor;
  }
  control.dataset.col = indice;
  cont.appendChild(control);
  return cont;
}

function filaProductoEdicion(p) {
  const fila = crear('div', 'prod-edicion');
  if (p.fila) fila.dataset.fila = p.fila;
  [['nombre', 'Producto'], ['cantidad', 'Cant.'], ['talla', 'Talla'], ['color', 'Color'], ['grip', 'Grip'], ['belt', 'Belt']].forEach(([clave, etiqueta]) => {
    const input = crear('input');
    input.type = clave === 'cantidad' ? 'number' : 'text';
    if (clave === 'cantidad') input.min = '1';
    input.placeholder = etiqueta;
    input.title = etiqueta;
    input.dataset.clave = clave;
    input.value = p[clave] === undefined ? '' : p[clave];
    fila.appendChild(input);
  });
  const quitar = crear('button', 'btn-quitar', '✕');
  quitar.type = 'button';
  quitar.title = 'Quitar producto';
  quitar.addEventListener('click', () => {
    if (fila.dataset.fila) fila.classList.toggle('quitado');
    else fila.remove();
  });
  fila.appendChild(quitar);
  return fila;
}

function leerProductosEdicion(cont) {
  const cambios = [];
  const nuevos = [];
  const eliminar = [];
  cont.querySelectorAll('.prod-edicion').forEach(fila => {
    const p = {};
    fila.querySelectorAll('input').forEach(i => { p[i.dataset.clave] = i.value; });
    if (fila.dataset.fila) {
      if (fila.classList.contains('quitado')) eliminar.push(Number(fila.dataset.fila));
      else cambios.push(Object.assign({ fila: Number(fila.dataset.fila) }, p));
    } else if (String(p.nombre || '').trim()) {
      nuevos.push(p);
    }
  });
  return { cambios, nuevos, eliminar };
}

function abrirEdicion(pedido) {
  const nuevo = !pedido;
  estado.abierto = pedido || { datos: [], productos: [], fila: 0, nuevo: true };
  const d = estado.abierto.datos;
  $('detalle-id').textContent = nuevo ? 'Nuevo pedido' : d[C.id];
  $('detalle-fecha').textContent = nuevo ? '' : 'Editando';

  const cuerpo = $('detalle-cuerpo');
  cuerpo.innerHTML = '';

  const total = Math.max(estado.datos.encabezados.length, C.origen + 1);
  const rejilla = crear('div', 'rejilla-edicion');
  for (let i = 1; i < total; i++) {
    const etiqueta = estado.datos.encabezados[i] || 'Columna ' + (i + 1);
    rejilla.appendChild(campoEdicion(i, etiqueta, d[i] === undefined ? (nuevo && i === C.estatus ? 'Aceptado' : (nuevo && i === C.tipo ? 'Envio' : '')) : d[i]));
  }
  const bloqueCampos = crear('div', 'bloque');
  bloqueCampos.appendChild(crear('h3', '', 'Datos del pedido'));
  bloqueCampos.appendChild(rejilla);
  cuerpo.appendChild(bloqueCampos);

  const bloqueProd = crear('div', 'bloque');
  bloqueProd.appendChild(crear('h3', '', 'Productos'));
  const listaProd = crear('div', 'lista-prod-edicion');
  estado.abierto.productos.forEach(p => listaProd.appendChild(filaProductoEdicion(p)));
  bloqueProd.appendChild(listaProd);
  const agregar = crear('button', 'btn-claro', '+ Agregar producto');
  agregar.type = 'button';
  agregar.addEventListener('click', () => listaProd.appendChild(filaProductoEdicion({ cantidad: 1 })));
  bloqueProd.appendChild(agregar);
  cuerpo.appendChild(bloqueProd);

  const pie = crear('div', 'pie-edicion');
  const etiquetaAviso = crear('label', 'aviso-correo');
  const casilla = crear('input');
  casilla.type = 'checkbox';
  casilla.checked = !nuevo;
  casilla.hidden = nuevo;
  etiquetaAviso.hidden = nuevo;
  etiquetaAviso.appendChild(casilla);
  etiquetaAviso.appendChild(document.createTextNode('Avisar por correo si cambia el estatus'));
  pie.appendChild(etiquetaAviso);

  const cancelar = crear('button', 'btn-claro', 'Cancelar');
  cancelar.type = 'button';
  cancelar.addEventListener('click', () => (nuevo ? cerrarDetalle() : abrirDetalle(pedido)));
  const guardar = crear('button', 'btn-principal', nuevo ? 'Crear pedido' : 'Guardar cambios');
  guardar.type = 'button';
  guardar.addEventListener('click', () => guardarEdicion(pedido, rejilla, listaProd, casilla.checked, guardar));
  pie.appendChild(cancelar);
  pie.appendChild(guardar);
  cuerpo.appendChild(pie);

  $('fondo').classList.remove('oculto');
  $('detalle').classList.remove('oculto');
  $('detalle').setAttribute('aria-hidden', 'false');
}

async function guardarEdicion(pedido, rejilla, listaProd, avisar, boton) {
  const campos = {};
  rejilla.querySelectorAll('[data-col]').forEach(c => { campos[c.dataset.col] = c.value; });
  const prods = leerProductosEdicion(listaProd);
  const texto = boton.textContent;
  boton.disabled = true;
  boton.textContent = 'Guardando...';
  try {
    if (!pedido) {
      const nuevosProd = prods.nuevos.concat(prods.cambios);
      const r = await llamar('admin-nuevo', { cuerpo: { campos, productos: nuevosProd } });
      mostrarAviso('Pedido ' + r.idEnvio + ' creado.');
    } else {
      const r = await llamar('admin-guardar', { cuerpo: { idEnvio: pedido.datos[C.id], fila: pedido.fila, campos, avisar } });
      if (prods.cambios.length || prods.nuevos.length || prods.eliminar.length) {
        await llamar('admin-productos', { cuerpo: Object.assign({ idEnvio: pedido.datos[C.id] }, prods) });
      }
      mostrarAviso(r.enviado ? 'Cambios guardados y correo enviado.' : 'Cambios guardados.');
    }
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
    $('pantalla-acceso').classList.add('oculto');
    $('app').classList.remove('oculto');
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
  if (estado.datos) dibujarLista();
});
$('filtro-tipo').addEventListener('change', evento => {
  estado.filtros.tipo = evento.target.value;
  if (estado.datos) dibujarLista();
});
$('filtro-origen').addEventListener('change', evento => {
  estado.filtros.origen = evento.target.value;
  if (estado.datos) dibujarLista();
});

$('btn-nuevo').addEventListener('click', () => { if (estado.datos) abrirEdicion(null); });

$('cerrar-detalle').addEventListener('click', cerrarDetalle);
$('fondo').addEventListener('click', cerrarDetalle);
document.addEventListener('keydown', evento => {
  if (evento.key === 'Escape') {
    cerrarDetalle();
    $('modal-accesos').classList.add('oculto');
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

onAuthStateChanged(auth, usuario => {
  if (usuario) {
    cargar(false);
    programarActualizacion();
  } else {
    $('app').classList.add('oculto');
    $('pantalla-acceso').classList.remove('oculto');
  }
});