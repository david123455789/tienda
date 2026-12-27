const contenedorProductos = document.getElementById('productos');
const productosDestacados = document.getElementById('productos-destacados');

const tituloCatalogo = document.getElementById('titulo-catalogo');
const descripcionCatalogo = document.getElementById('descripcion-catalogo');
const tallas = ['XXS', 'XS', 'S', 'M', 'L', 'XL', 'XXL', '2XS', '3XS', '4XS', '5XS', '6', '7', '8', '9', '10','Talla Grande(Hombre)','Talla Mediana(Mujer)','Talla Chica(Niños)'];

const vistaInicio = document.getElementById('vista-inicio');
const vistaColeccion = document.getElementById('vista-coleccion');
const vistaProducto = document.getElementById('vista-producto');
const vistaCarrito = document.getElementById('vista-carrito');
const vistaCuenta = document.getElementById('vista-cuenta');
const vistaCheckout = document.getElementById('vista-checkout');
const btnComprarAhora = document.getElementById('btn-comprar-ahora');
const btnFinalizarCompra = document.getElementById('btn-finalizar-compra');
const btnPagarMercadoPago = document.getElementById('btn-pagar-mercadopago');
const btnPagarPaypal = document.getElementById('btn-pagar-paypal');
const btnPagarClip = document.getElementById('btn-pagar-clip');

const btnVolverColeccion = document.getElementById('btn-volver-coleccion');
const btnCarrito = document.getElementById('btn-carrito');
const cartCount = document.getElementById('cart-count');
const btnBuscar = document.getElementById('btn-buscar');
const busquedaPanel = document.getElementById('busqueda-panel');
const inputBusqueda = document.getElementById('input-busqueda');
const cerrarBusqueda = document.getElementById('cerrar-busqueda');
const resultadosBusqueda = document.getElementById('resultados-busqueda');
const btnToggleFiltros = document.getElementById('btn-toggle-filtros');
const filtrosPanel = document.getElementById('filtros-panel');

const detalleImagen = document.getElementById('detalle-imagen');
const detalleGaleriaLista = document.getElementById('detalle-galeria-lista');
const detalleNombre = document.getElementById('detalle-nombre');
const detallePrecio = document.getElementById('detalle-precio');
const detalleDescripcion = document.getElementById('detalle-descripcion');
const detalleCaracteristicas = document.getElementById('detalle-caracteristicas');

const colorOptions = document.getElementById('color-options');

const qtyMinus = document.getElementById('qty-minus');
const qtyPlus = document.getElementById('qty-plus');
const qtyValue = document.getElementById('qty-value');

const btnAgregarCarrito = document.getElementById('btn-agregar-carrito');

const carritoContenido = document.getElementById('carrito-contenido');
const carritoTotal = document.getElementById('carrito-total');

let productos = [];
let ultimaCategoria = '';
let ultimaSubcategoria = '';
let cantidadProducto = 1;
let productoActual = null;
let varianteActual = null;
let carrito = [];

function claveCarritoUsuario() {
  const usuario = window.usuarioActual;
  return usuario ? `carrito_${usuario.uid}` : null;
}

function cargarCarritoUsuario() {
  const clave = claveCarritoUsuario();

  if (clave) {
    try {
      carrito = JSON.parse(localStorage.getItem(clave)) || [];
    } catch (error) {
      carrito = [];
    }
  } else {
    carrito = [];
  }

  actualizarContadorCarrito();

  if (vistaCarrito && !vistaCarrito.classList.contains('oculto')) {
    if (clave) {
      renderizarCarrito();
    } else {
      mostrarInicio();
    }
  }
}

function pedirInicioSesion(mensaje) {
  document.dispatchEvent(new CustomEvent('pedir-login', { detail: { mensaje } }));
}

localStorage.removeItem('carrito');

document.addEventListener('usuario-actualizado', cargarCarritoUsuario);
let itemsCheckout = [];
let productosColeccionActual = [];
let filtrosActivos = {
  subcategorias: [],
  colores: [],
  precioMin: '',
  precioMax: '',
  orden: 'default'
};

document.addEventListener('DOMContentLoaded', () => {
  cargarVideoInicio();
  prepararRutaInicial();
  configurarMenu();
  configurarMenuMovil();
  configurarDetalleProducto();
  configurarCarrito();
  configurarBusqueda();
  configurarPanelFiltros();
  configurarCuenta();
  configurarCheckout();
  configurarFormularioTarjeta();
  configurarPagoTarjetaGuardada();
  configurarPagoClip();
  cargarCarritoUsuario();
  cargarProductos();
  confirmarPedidoSiAplica();
  confirmarLinkClipSiAplica();
  confirmarStripeSiAplica();
});

const consultaEscritorio = window.matchMedia('(min-width: 901px)');
let megaMenu = null;
let megaEstado = { marcas: [], marca: 0, categoria: 0, sub: null };

function textoSinAcentos(texto) {
  return String(texto || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();
}

function leerMenusParaMega() {
  const lista = document.getElementById('menu-movil-lista');
  if (!lista) return [];
  return Array.from(lista.querySelectorAll('.menu-principal')).map(menu => {
    const etiqueta = menu.querySelector('.menu-label');
    const categorias = Array.from(menu.querySelectorAll('.menu-category')).map(cat => {
      const titulo = cat.querySelector('.category-btn');
      return {
        nombre: titulo && titulo.firstChild ? titulo.firstChild.textContent.trim() : '',
        enlaces: Array.from(cat.querySelectorAll('a[data-categoria]')).map(a => ({
          nodo: a,
          texto: a.textContent.trim(),
          categoria: a.dataset.categoria,
          subcategoria: a.dataset.subcategoria || ''
        }))
      };
    }).filter(cat => cat.enlaces.length);
    return { nombre: etiqueta ? etiqueta.textContent.trim() : '', categorias };
  }).filter(marca => marca.categorias.length);
}

function productosParaMega(categoria, subcategoria) {
  const coincide = p => textoSinAcentos(p.categoria) === textoSinAcentos(categoria) &&
    (!subcategoria || textoSinAcentos(p.subcategoria) === textoSinAcentos(subcategoria));
  const lista = productos.filter(p => coincide(p) && p.image_url);
  if (subcategoria) return lista.slice(0, 4);
  const porSub = new Map();
  lista.forEach(p => {
    const k = textoSinAcentos(p.subcategoria);
    if (!porSub.has(k)) porSub.set(k, []);
    porSub.get(k).push(p);
  });
  const elegidos = [];
  let ronda = 0;
  while (elegidos.length < 4 && Array.from(porSub.values()).some(g => g.length > ronda)) {
    porSub.forEach(g => { if (g[ronda] && elegidos.length < 4) elegidos.push(g[ronda]); });
    ronda += 1;
  }
  return elegidos;
}

function crearNodoMega(etiqueta, clase, texto) {
  const nodo = document.createElement(etiqueta);
  if (clase) nodo.className = clase;
  if (texto !== undefined) nodo.textContent = texto;
  return nodo;
}

function construirMegaMenu() {
  if (megaMenu) return;
  megaMenu = crearNodoMega('div', 'mega');
  megaMenu.setAttribute('role', 'dialog');
  megaMenu.setAttribute('aria-modal', 'true');
  megaMenu.setAttribute('aria-label', 'Menú');
  megaMenu.innerHTML =
    '<div class="mega-cabecera">' +
      '<button type="button" class="mega-cerrar" aria-label="Cerrar menú"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4l16 16M20 4L4 20" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/></svg></button>' +
      '<img class="mega-logo" src="imagenes/logo.png" alt="In Equestrian Shop">' +
      '<div class="mega-iconos"></div>' +
    '</div>' +
    '<div class="mega-cuerpo">' +
      '<ul class="mega-col mega-marcas"></ul>' +
      '<div class="mega-col mega-categorias"></div>' +
      '<div class="mega-col mega-subs"></div>' +
      '<div class="mega-fotos"></div>' +
      '<div class="mega-lista-movil"></div>' +
    '</div>';
  document.body.appendChild(megaMenu);

  megaMenu.querySelector('.mega-cerrar').addEventListener('click', cerrarMegaMenu);
  megaMenu.querySelector('.mega-logo').addEventListener('click', () => {
    cerrarMegaMenu();
    mostrarInicio();
  });

  const iconos = megaMenu.querySelector('.mega-iconos');
  [['btn-buscar', 'Buscar'], ['btn-cuenta', 'Cuenta'], ['btn-carrito', 'Carrito']].forEach(([id, etiqueta]) => {
    const original = document.getElementById(id);
    const svg = original ? original.querySelector('svg') : null;
    if (!svg) return;
    const b = crearNodoMega('button', 'mega-icono');
    b.type = 'button';
    b.setAttribute('aria-label', etiqueta);
    b.appendChild(svg.cloneNode(true));
    b.addEventListener('click', () => {
      cerrarMegaMenu();
      setTimeout(() => original.click(), 60);
    });
    iconos.appendChild(b);
  });
}

function dibujarMegaMarcas() {
  const cont = megaMenu.querySelector('.mega-marcas');
  const desplazamiento = cont.scrollLeft;
  cont.innerHTML = '';
  megaEstado.marcas.forEach((marca, i) => {
    const li = crearNodoMega('li');
    const b = crearNodoMega('button', 'mega-marca' + (i === megaEstado.marca ? ' activa' : ''), marca.nombre);
    b.type = 'button';
    const elegir = () => {
      if (megaEstado.marca === i) return;
      megaEstado.marca = i;
      megaEstado.categoria = 0;
      megaEstado.sub = null;
      dibujarMega();
    };
    b.addEventListener('mouseenter', elegir);
    b.addEventListener('focus', elegir);
    b.addEventListener('click', elegir);
    li.appendChild(b);
    cont.appendChild(li);
  });
  cont.scrollLeft = desplazamiento;
}

function dibujarMegaCategorias() {
  const marca = megaEstado.marcas[megaEstado.marca];
  const cont = megaMenu.querySelector('.mega-categorias');
  cont.innerHTML = '';
  const conNombre = marca.categorias.some(c => c.nombre);
  megaMenu.classList.toggle('mega-sin-categorias', !conNombre);
  if (!conNombre) return;
  marca.categorias.forEach((cat, i) => {
    const b = crearNodoMega('button', 'mega-categoria' + (i === megaEstado.categoria ? ' activa' : ''));
    b.type = 'button';
    b.appendChild(crearNodoMega('span', 'mega-indice', String(i + 1).padStart(2, '0')));
    b.appendChild(crearNodoMega('span', '', cat.nombre));
    const elegir = () => {
      if (megaEstado.categoria === i) return;
      megaEstado.categoria = i;
      megaEstado.sub = null;
      dibujarMega();
    };
    b.addEventListener('mouseenter', elegir);
    b.addEventListener('focus', elegir);
    b.addEventListener('click', elegir);
    cont.appendChild(b);
  });
}

function dibujarMegaSubs() {
  const marca = megaEstado.marcas[megaEstado.marca];
  const cat = marca.categorias[megaEstado.categoria] || marca.categorias[0];
  const cont = megaMenu.querySelector('.mega-subs');
  cont.innerHTML = '';
  const categoriaBase = cat.enlaces[0].categoria;

  const verTodo = crearNodoMega('button', 'mega-sub mega-sub-todo' + (megaEstado.sub === null ? ' activa' : ''), 'Ver todo');
  verTodo.type = 'button';
  verTodo.addEventListener('mouseenter', () => { megaEstado.sub = null; actualizarMegaSeleccion(); dibujarMegaFotos(); });
  verTodo.addEventListener('click', () => {
    cerrarMegaMenu();
    filtrarProductos(categoriaBase, '');
  });
  cont.appendChild(verTodo);

  cat.enlaces.forEach(enlace => {
    const b = crearNodoMega('button', 'mega-sub' + (megaEstado.sub === enlace.subcategoria ? ' activa' : ''), enlace.texto);
    b.type = 'button';
    b.dataset.sub = enlace.subcategoria;
    const elegir = () => { megaEstado.sub = enlace.subcategoria; actualizarMegaSeleccion(); dibujarMegaFotos(); };
    b.addEventListener('mouseenter', elegir);
    b.addEventListener('focus', elegir);
    b.addEventListener('click', () => {
      cerrarMegaMenu();
      enlace.nodo.click();
    });
    cont.appendChild(b);
  });
}

function actualizarMegaSeleccion() {
  megaMenu.querySelectorAll('.mega-subs .mega-sub').forEach(b => {
    const activa = b.classList.contains('mega-sub-todo') ? megaEstado.sub === null : b.dataset.sub === megaEstado.sub;
    b.classList.toggle('activa', activa);
  });
}

function productosDeMarcaParaMega(marca) {
  const grupos = marca.categorias.map(cat => productosParaMega(cat.enlaces[0].categoria, ''));
  const vistos = new Set();
  const elegidos = [];
  for (let ronda = 0; ronda < 4 && elegidos.length < 8; ronda++) {
    grupos.forEach(g => {
      const p = g[ronda];
      if (p && !vistos.has(p.id) && elegidos.length < 8) {
        vistos.add(p.id);
        elegidos.push(p);
      }
    });
  }
  return elegidos;
}

function dibujarMegaListaMovil() {
  const marca = megaEstado.marcas[megaEstado.marca];
  const cont = megaMenu.querySelector('.mega-lista-movil');
  cont.innerHTML = '';
  marca.categorias.forEach((cat, i) => {
    const grupo = crearNodoMega('div', 'mega-grupo');
    const etiqueta = crearNodoMega('div', 'mega-grupo-etiqueta');
    if (cat.nombre) {
      etiqueta.appendChild(crearNodoMega('span', 'mega-indice', String(i + 1).padStart(2, '0')));
      etiqueta.appendChild(crearNodoMega('span', '', cat.nombre));
    }
    grupo.appendChild(etiqueta);

    const subs = crearNodoMega('div', 'mega-grupo-subs');
    const categoriaBase = cat.enlaces[0].categoria;
    const verTodo = crearNodoMega('button', 'mega-sub mega-sub-todo', 'Ver todo');
    verTodo.type = 'button';
    verTodo.addEventListener('click', () => {
      cerrarMegaMenu();
      filtrarProductos(categoriaBase, '');
    });
    subs.appendChild(verTodo);
    cat.enlaces.forEach(enlace => {
      const b = crearNodoMega('button', 'mega-sub', enlace.texto);
      b.type = 'button';
      b.addEventListener('click', () => {
        cerrarMegaMenu();
        enlace.nodo.click();
      });
      subs.appendChild(b);
    });
    grupo.appendChild(subs);
    cont.appendChild(grupo);
  });
}

function dibujarMegaFotos() {
  const marca = megaEstado.marcas[megaEstado.marca];
  const cat = marca.categorias[megaEstado.categoria] || marca.categorias[0];
  const cont = megaMenu.querySelector('.mega-fotos');
  cont.innerHTML = '';
  const categoria = cat.enlaces[0].categoria;
  const lista = consultaEscritorio.matches ? productosParaMega(categoria, megaEstado.sub) : productosDeMarcaParaMega(marca);
  cont.scrollLeft = 0;
  lista.forEach(p => {
    const tarjeta = crearNodoMega('button', 'mega-foto');
    tarjeta.type = 'button';
    const img = document.createElement('img');
    img.src = p.image_url;
    img.alt = p.nombre || '';
    img.decoding = 'async';
    img.addEventListener('error', () => tarjeta.remove());
    tarjeta.appendChild(img);
    tarjeta.appendChild(crearNodoMega('span', '', p.nombre || ''));
    tarjeta.addEventListener('click', () => {
      cerrarMegaMenu();
      mostrarDetalleProducto(p);
    });
    cont.appendChild(tarjeta);
  });
}

function dibujarMega() {
  dibujarMegaMarcas();
  dibujarMegaCategorias();
  dibujarMegaSubs();
  dibujarMegaFotos();
  dibujarMegaListaMovil();
}

function abrirMegaMenu() {
  construirMegaMenu();
  cerrarPanelBusqueda();
  megaEstado = { marcas: leerMenusParaMega(), marca: 0, categoria: 0, sub: null };
  if (!megaEstado.marcas.length) return;
  dibujarMega();
  megaMenu.classList.add('abierto');
  document.body.classList.add('menu-movil-abierto');
  const boton = document.getElementById('btn-hamburguesa');
  if (boton) boton.setAttribute('aria-expanded', 'true');
}

function cerrarMegaMenu() {
  if (!megaMenu) return;
  megaMenu.classList.remove('abierto');
  document.body.classList.remove('menu-movil-abierto');
  const boton = document.getElementById('btn-hamburguesa');
  if (boton) boton.setAttribute('aria-expanded', 'false');
}

function alternarMegaMenu() {
  if (megaMenu && megaMenu.classList.contains('abierto')) cerrarMegaMenu();
  else abrirMegaMenu();
}

if (consultaEscritorio.addEventListener) consultaEscritorio.addEventListener('change', cerrarMegaMenu);
document.addEventListener('keydown', event => {
  if (event.key === 'Escape') cerrarMegaMenu();
});

function configurarMenuMovil() {
  const boton = document.getElementById('btn-hamburguesa');
  const panel = document.getElementById('menu-movil');
  const fondo = document.getElementById('menu-movil-fondo');
  const lista = document.getElementById('menu-movil-lista');
  const cerrar = document.getElementById('cerrar-menu-movil');
  if (!boton || !panel || !fondo || !lista) return;

  const menus = Array.from(document.querySelectorAll('.menu-principal'));

  function abrirMenuMovil() {
    cerrarPanelBusqueda();
    panel.classList.add('abierto');
    fondo.classList.add('visible');
    panel.setAttribute('aria-hidden', 'false');
    boton.setAttribute('aria-expanded', 'true');
    document.body.classList.add('menu-movil-abierto');
  }

  function cerrarMenuMovil() {
    panel.classList.remove('abierto');
    fondo.classList.remove('visible');
    panel.setAttribute('aria-hidden', 'true');
    boton.setAttribute('aria-expanded', 'false');
    document.body.classList.remove('menu-movil-abierto');
    menus.forEach(menu => menu.classList.remove('open'));
  }

  function colocarMenus() {
    menus.forEach(menu => lista.appendChild(menu));
  }

  boton.addEventListener('click', event => {
    event.stopPropagation();
    alternarMegaMenu();
  });

  cerrar.addEventListener('click', cerrarMenuMovil);
  fondo.addEventListener('click', cerrarMenuMovil);

  panel.addEventListener('click', event => {
    if (event.target.closest('[data-categoria]')) cerrarMenuMovil();
  }, true);

  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') cerrarMenuMovil();
  });

  const logo = document.getElementById('logo-inicio');
  if (logo) logo.addEventListener('click', cerrarMenuMovil);

  colocarMenus();
}

function configurarMenu() {
  const dropdowns = Array.from(document.querySelectorAll('.menu-principal'));
  const dropdown = {
    classList: {
      remove: () => dropdowns.forEach(d => d.classList.remove('open'))
    }
  };
  const btnInicio = document.getElementById('btn-inicio');
  const logoInicio = document.getElementById('logo-inicio');

  if (logoInicio) {
    logoInicio.addEventListener('click', event => {
      event.preventDefault();
      mostrarInicio();
      dropdown.classList.remove('open');
    });
  }

  dropdowns.forEach(item => {
    const boton = item.querySelector('.dropdown-btn');
    if (!boton) return;

    boton.addEventListener('click', event => {
      event.preventDefault();
      event.stopPropagation();
      cerrarPanelBusqueda();
      const abrir = !item.classList.contains('open');
      dropdown.classList.remove('open');
      if (abrir) item.classList.add('open');
    });

    item.addEventListener('click', event => {
      event.stopPropagation();
    });
  });

  document.addEventListener('click', () => {
    dropdown.classList.remove('open');
  });

  const botonCuenta = document.getElementById('btn-cuenta');
  if (botonCuenta) botonCuenta.addEventListener('click', cerrarPanelBusqueda);

  document.querySelectorAll('.category-btn').forEach(button => {
    button.addEventListener('click', event => {
      event.preventDefault();
      event.stopPropagation();

      const category = button.closest('.menu-category');

      button.closest('.dropdown-menu').querySelectorAll('.menu-category').forEach(item => {
        if (item !== category) {
          item.classList.remove('open');
        }
      });

      category.classList.toggle('open');
    });
  });

  document.querySelectorAll('[data-categoria]').forEach(link => {
    link.addEventListener('click', event => {
      event.preventDefault();

      const categoria = link.dataset.categoria;
      const subcategoria = link.dataset.subcategoria;

      filtrarProductos(categoria, subcategoria);

      if (dropdown) {
        dropdown.classList.remove('open');
      }
    });
  });

  document.querySelectorAll('[data-categoria-home]').forEach(button => {
    button.addEventListener('click', event => {
      event.preventDefault();

      const categoria = button.dataset.categoriaHome;
      filtrarProductos(categoria, button.dataset.subcategoriaHome || '');
    });
  });

  if (btnInicio) {
    btnInicio.addEventListener('click', event => {
      event.preventDefault();
      mostrarInicio();

      if (dropdown) {
        dropdown.classList.remove('open');
      }
    });
  }
}

function configurarDetalleProducto() {
  if (btnVolverColeccion) {
    btnVolverColeccion.addEventListener('click', () => {
      if (!ultimaCategoria && productoActual && productoActual.categoria) {
        filtrarProductos(productoActual.categoria, productoActual.subcategoria);
        return;
      }

      mostrarColeccionActual();

      if (ultimaCategoria === 'Busqueda') {
        actualizarRuta('/buscar?q=' + encodeURIComponent(ultimaSubcategoria));
      } else if (ultimaCategoria) {
        actualizarRuta(rutaDeColeccion(ultimaCategoria, ultimaSubcategoria));
      }
    });
  }

  if (qtyMinus && qtyPlus && qtyValue) {
    qtyMinus.addEventListener('click', () => {
      if (cantidadProducto > 1) {
        cantidadProducto -= 1;
        qtyValue.textContent = cantidadProducto;
      }
    });

    qtyPlus.addEventListener('click', () => {
      cantidadProducto += 1;
      qtyValue.textContent = cantidadProducto;
    });
  }
}

function configurarCarrito() {
  const btnSeguir = document.getElementById('btn-seguir-comprando');
  if (btnSeguir) {
    btnSeguir.addEventListener('click', () => mostrarInicio());
  }

  if (btnCarrito) {
    btnCarrito.addEventListener('click', event => {
      event.preventDefault();

      if (!window.usuarioActual) {
        pedirInicioSesion('Inicia sesión para ver tu carrito.');
        return;
      }

      mostrarCarrito();
    });
  }

  if (btnAgregarCarrito) {
    btnAgregarCarrito.addEventListener('click', () => {
      if (!productoActual) return;

      if (!window.usuarioActual) {
        pedirInicioSesion('Inicia sesión para agregar productos a tu carrito.');
        return;
      }

      agregarAlCarrito(productoActual);
      mostrarCarrito();
    });
  }
}

const PRODUCTOS_CSV_URL = 'https://docs.google.com/spreadsheets/d/e/2PACX-1vRH5QGmUxpghfQ4ksUmtL-79fJkke-pq7xBI7Pbv63H9DiJzksny0XSyOJzgJxKlxgM0ALjFD2FegOS/pub?gid=0&single=true&output=csv';

const VARIANTES_CSV_URL = 'https://docs.google.com/spreadsheets/d/e/2PACX-1vRH5QGmUxpghfQ4ksUmtL-79fJkke-pq7xBI7Pbv63H9DiJzksny0XSyOJzgJxKlxgM0ALjFD2FegOS/pub?gid=1834938244&single=true&output=csv';

function productoCompleto(producto) {
  const variantes = producto.variantes || [];
  const imagenOk = Boolean(producto.image_url) && variantes.every(v => Boolean(v.image_url));

  return Boolean(producto.nombre) && Number(producto.precio) > 0 && imagenOk;
}

const CLAVE_CATALOGO = 'catalogo_v1';
const VIGENCIA_CATALOGO = 7 * 24 * 60 * 60 * 1000;

function leerCatalogoGuardado() {
  try {
    const datos = JSON.parse(localStorage.getItem(CLAVE_CATALOGO));
    if (datos && datos.p && datos.v && Date.now() - datos.t < VIGENCIA_CATALOGO) return datos;
  } catch (error) {  }

  return null;
}

function guardarCatalogo(productosRows, variantesRows) {
  try {
    localStorage.setItem(CLAVE_CATALOGO, JSON.stringify({ t: Date.now(), p: productosRows, v: variantesRows }));
  } catch (error) {  }
}

function vistaListaVisible() {
  const oculta = vista => !vista || vista.classList.contains('oculto');
  return !oculta(vistaInicio) || !oculta(vistaColeccion);
}

async function cargarProductos() {
  await Promise.all([cargarAgotadosMaximilian(), cargarInventarioMx()]);
  const INTENTOS = 4;
  let ultimoError = null;
  let lista = [];
  let filas = null;

  const guardado = leerCatalogoGuardado();
  let usoGuardado = false;

  if (guardado) {
    const listaGuardada = crearProductosDesdeSheets(guardado.p, guardado.v).filter(productoCompleto);

    if (listaGuardada.length) {
      productos = listaGuardada;
      usoGuardado = true;
      aplicarRutaActual();
      precalentarImagenes();
    }
  }

  if (!usoGuardado && window.__snapshotTemprano) {
    try {
      const copia = await Promise.race([
        window.__snapshotTemprano,
        new Promise(resolve => setTimeout(() => resolve(null), 3000))
      ]);

      if (copia && typeof copia.p === 'string' && typeof copia.v === 'string') {
        const listaCopia = crearProductosDesdeSheets(parsearCsv(copia.p), parsearCsv(copia.v)).filter(productoCompleto);

        if (listaCopia.length) {
          productos = listaCopia;
          usoGuardado = true;
          aplicarRutaActual();
          precalentarImagenes();
        }
      }
    } catch (error) {  }
  }

  for (let intento = 0; intento < INTENTOS; intento++) {
    try {
      const extra = intento === 0 ? '' : `&t=${Date.now()}`;

      const [productosRows, variantesRows] = await Promise.all([
        leerCsvDirecto(PRODUCTOS_CSV_URL + extra),
        leerCsvDirecto(VARIANTES_CSV_URL + extra)
      ]);

      lista = crearProductosDesdeSheets(productosRows, variantesRows);
      filas = { productosRows, variantesRows };
      ultimoError = null;

      if (lista.every(productoCompleto)) break;
    } catch (error) {
      ultimoError = error;
    }

    if (intento < INTENTOS - 1) {
      await new Promise(resolve => setTimeout(resolve, 700 * (intento + 1)));
    }
  }

  if (ultimoError && !lista.length) {
    if (usoGuardado) return;

    console.error('Error cargando productos:', ultimoError);
    document.documentElement.classList.remove('cargando-ruta');

    const mensaje = `<p>No se pudieron cargar los productos. Recarga la página en unos segundos.</p>`;

    if (contenedorProductos) {
      contenedorProductos.innerHTML = mensaje;
    }

    if (productosDestacados) {
      productosDestacados.innerHTML = mensaje;
    }
    return;
  }

  const incompletos = lista.filter(producto => !productoCompleto(producto));
  if (incompletos.length) {
    console.warn('Productos ocultos por datos incompletos en el Sheet:', incompletos.map(p => p.slug || p.id));
  }

  const nuevos = lista.filter(productoCompleto);

  if (filas && !incompletos.length) {
    guardarCatalogo(filas.productosRows, filas.variantesRows);
  }

  if (usoGuardado) {
    if (JSON.stringify(nuevos) !== JSON.stringify(productos)) {
      productos = nuevos;
      if (vistaListaVisible()) aplicarRutaActual();
    }
    precalentarImagenes();
    return;
  }

  productos = nuevos;
  aplicarRutaActual();
  precalentarImagenes();
}

async function leerCsvDirecto(url) {
  const temprano = window.__catalogoTemprano && window.__catalogoTemprano[url];
  if (temprano) {
    delete window.__catalogoTemprano[url];
    try {
      return parsearCsv(await temprano);
    } catch (error) {
    }
  }

  const response = await fetch(url.includes('&t=') ? url : url + '&t=' + Date.now());

  if (!response.ok) {
    throw new Error('No se pudo leer Google Sheets');
  }

  const texto = await response.text();
  return parsearCsv(texto);
}

function parsearCsv(texto) {
  const filas = [];
  let fila = [];
  let celda = '';
  let entreComillas = false;

  for (let i = 0; i < texto.length; i++) {
    const char = texto[i];
    const siguiente = texto[i + 1];

    if (char === '"' && entreComillas && siguiente === '"') {
      celda += '"';
      i++;
      continue;
    }

    if (char === '"') {
      entreComillas = !entreComillas;
      continue;
    }

    if (char === ',' && !entreComillas) {
      fila.push(celda.trim());
      celda = '';
      continue;
    }

    if ((char === '\n' || char === '\r') && !entreComillas) {
      if (char === '\r' && siguiente === '\n') {
        i++;
      }

      fila.push(celda.trim());

      if (fila.some(valor => valor !== '')) {
        filas.push(fila);
      }

      fila = [];
      celda = '';
      continue;
    }

    celda += char;
  }

  if (celda || fila.length > 0) {
    fila.push(celda.trim());

    if (fila.some(valor => valor !== '')) {
      filas.push(fila);
    }
  }

  const encabezados = filas.shift() || [];

  return filas.map(filaActual => {
    const objeto = {};

    encabezados.forEach((encabezado, index) => {
      objeto[encabezado.trim()] = filaActual[index] ? filaActual[index].trim() : '';
    });

    return objeto;
  });
}

function estaActivo(valor) {
  return String(valor || '').trim().toUpperCase() === 'SI';
}

let agotadosMax = null;
let gripSeleccionado = '';
let hebillaSeleccionada = '';

function claveTitulo(texto) {
  return String(texto || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '');
}

function productoMaximilianDe(nombre, color, handle) {
  if (!agotadosMax) return null;
  const lista = agotadosMax.productos;
  if (handle) {
    const h = String(handle).trim().toLowerCase();
    const porHandle = lista.find(p => p.h === h);
    if (porHandle) return porHandle;
  }
  const claves = [claveTitulo(`${nombre} (${color})`), claveTitulo(`${nombre} ${color}`)];
  return lista.find(p => claves.includes(claveTitulo(p.t))) || null;
}

function variantesDeGrip(base, grip) {
  const clave = claveTitulo(grip);
  if (!clave) return base;
  const conGrip = base.filter(v => v.o.some(o => claveTitulo(o) === clave));
  return conGrip.length ? conGrip : base;
}

function tallasAgotadasEn(base, tallasTexto, grip, hebilla) {
  const elegidas = variantesDeGrip(variantesDeGrip(base, grip), hebilla);
  return String(tallasTexto || '')
    .split(',')
    .map(t => t.trim())
    .filter(Boolean)
    .filter(talla => {
      const clave = claveTitulo(talla);
      const coinciden = elegidas.filter(v => v.o.some(o => claveTitulo(String(o).split('(')[0]) === clave));
      return coinciden.length > 0 ? coinciden.every(v => !v.a) : Boolean(base.estricto);
    });
}

function disponibilidadMaximilian(nombre, color, handle, esMaximilian) {
  const reglaSistema = Boolean(esMaximilian && usaHandleMax && inventarioMx && agotadosMax);
  const tieneHandle = String(handle || '').trim() !== '';
  const mx = reglaSistema && !tieneHandle ? null : productoMaximilianDe(nombre, color, handle);

  if (reglaSistema && (!mx || !mx.v.length)) {
    const soloSistema = entradasSistema(nombre, color);
    soloSistema.estricto = true;
    return { sinStock: soloSistema.every(v => !v.a), base: soloSistema, delSistema: true };
  }

  if (!mx || !mx.v.length) return { sinStock: false, base: null };

  const claveColor = claveTitulo(color);
  const deColor = mx.v.filter(v => v.o.some(o => claveTitulo(o) === claveColor));
  let base = deColor.length ? deColor : mx.v;

  if (reglaSistema) base = base.concat(entradasSistema(nombre, color));

  return { sinStock: base.every(v => !v.a), base };
}

async function cargarAgotadosMaximilian() {
  try {
    const respuesta = await Promise.race([
      fetch('/agotados-maximilian.json').then(r => (r.ok ? r.json() : null)),
      new Promise(resolve => setTimeout(() => resolve(null), 2500))
    ]);
    if (respuesta && Array.isArray(respuesta.productos)) agotadosMax = respuesta;
  } catch (error) {  }
}

let usaInventarioMx = false;
let inventarioMx = null;
let usaHandleMax = false;

function claveInv(texto) {
  return String(texto || '').replace(/\|/g, ' ').trim().replace(/\s+/g, ' ').toLowerCase();
}

async function cargarInventarioMx() {
  try {
    const respuesta = await Promise.race([
      fetch('/inventario-mx.json').then(r => (r.ok ? r.json() : null)),
      new Promise(resolve => setTimeout(() => resolve(null), 2500))
    ]);
    if (!respuesta || !respuesta.e) return;
    const nombres = new Set();
    const colores = new Set();
    Object.keys(respuesta.e).forEach(k => {
      const [n, c] = k.split('|');
      nombres.add(n);
      colores.add(n + '|' + c);
    });
    const porNombre = new Map();
    Object.keys(respuesta.e).forEach(k => {
      const [n, c, t] = k.split('|');
      const extras = Object.keys(respuesta.o || {}).filter(x => x.startsWith(k + '|'));
      if (!porNombre.has(n)) porNombre.set(n, []);
      porNombre.get(n).push({ c, t, cantidad: respuesta.e[k], extras: extras.map(x => ({ partes: x.slice(k.length + 1).split(' · '), cantidad: respuesta.o[x] })) });
    });
    inventarioMx = { e: respuesta.e, o: respuesta.o || {}, nombres, colores, porNombre };
  } catch (error) {  }
}

function textoPlano(valor) {
  return String(valor || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();
}

function consultarInventarioMx(nombre, color, talla, grip, belt) {
  if (!inventarioMx) return null;
  const n = claveInv(nombre);
  if (!inventarioMx.nombres.has(n)) return false;

  const sinColor = !color || ['unico', 'color unico', 'sin color'].includes(textoPlano(color));
  const c = claveInv(color);
  if (!sinColor && !inventarioMx.colores.has(n + '|' + c)) return false;

  const sinTalla = !talla || ['sin talla', 'unica', 'talla unica', 'unitalla', 'one size', 'talla one size'].includes(textoPlano(talla));
  const t = claveInv(talla);
  const extras = [claveInv(grip), claveInv(belt)].filter(Boolean);
  const candidatos = [extras.join(' · ')].concat(extras.length > 1 ? [extras[0]] : []).filter(Boolean);

  let total = 0;
  let existe = false;
  Object.keys(inventarioMx.e).forEach(k => {
    const [kn, kc, kt] = k.split('|');
    if (kn !== n) return;
    if (!sinColor && kc !== c) return;
    if (!sinTalla && kt !== t) return;
    existe = true;
    let cantidad = inventarioMx.e[k];
    for (const extra of candidatos) {
      const clave = k + '|' + extra;
      if (clave in inventarioMx.o) { cantidad = inventarioMx.o[clave]; break; }
    }
    total += Number(cantidad) || 0;
  });

  if (!existe) return false;
  return total > 0;
}

function entradasSistema(nombre, color) {
  if (!inventarioMx) return [];
  const lista = inventarioMx.porNombre.get(claveInv(nombre)) || [];
  const sinColor = !color || ['unico', 'color unico', 'sin color'].includes(textoPlano(color));
  const c = claveInv(color);
  const salida = [];
  lista.forEach(item => {
    if (!sinColor && item.c !== c) return;
    if (item.extras.length) {
      item.extras.forEach(x => salida.push({ o: [item.t].concat(x.partes), a: Number(x.cantidad) > 0 }));
    } else {
      salida.push({ o: [item.t], a: Number(item.cantidad) > 0 });
    }
  });
  return salida;
}

function esProductoPropio(prod) {
  return String((prod && prod.categoria) || '').trim().toLowerCase() === 'propio';
}

function normalizarTalla(t) {
  return String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();
}

function tallasMexico(valor) {
  return String(valor || '').split(',').map(normalizarTalla).filter(Boolean);
}

function crearProductosDesdeSheets(productosRows, variantesRows) {
  usaInventarioMx = productosRows.some(r => 'tallas_mexico' in r) || variantesRows.some(r => 'tallas_mexico' in r);
  usaHandleMax = productosRows.some(r => 'handle_maximilian' in r) || variantesRows.some(r => 'handle_maximilian' in r);
  const variantesActivas = variantesRows
    .filter(variante => estaActivo(variante.activo))
    .map(variante => {
      const producto = productosRows.find(p => p.slug === variante.producto_slug);
      const disp = disponibilidadMaximilian(
        producto ? producto.nombre : '',
        variante.color,
        variante.handle_maximilian,
        producto ? marcaDeCategoria(producto.categoria) === 'Maximilian' : false
      );
      return {
      id_variante: Number(variante.id_variante),
      producto_slug: variante.producto_slug,
      color: variante.color,
      precio: Number(variante.precio),
      price: Number(variante.precio),
      stock: disp.sinStock ? 0 : (disp.delSistema ? Math.max(1, Number(variante.stock) || 0) : Number(variante.stock)),
      tallas: variante.tallas,
      tallasMx: tallasMexico(variante.tallas_mexico),
      mxVariantes: disp.base,
      image_url: variante.imagen_url
      };
    });

  return productosRows
    .filter(producto => estaActivo(producto.activo))
    .map(producto => {
      const variantes = variantesActivas.filter(
        variante => variante.producto_slug === producto.slug
      );

      const primeraVariante = variantes[0];

      const dispProducto = primeraVariante
        ? null
        : disponibilidadMaximilian(producto.nombre, '', producto.handle_maximilian, marcaDeCategoria(producto.categoria) === 'Maximilian');

      return {
        id: Number(producto.id),
        nombre: producto.nombre,
        name: producto.nombre,
        slug: producto.slug,
        categoria: producto.categoria,
        subcategoria: producto.subcategoria,
        description: producto.descripcion,
        descripcion: producto.descripcion,
        caracteristicas: (producto.Caracteristicas || producto.caracteristicas || '')
          .split('\n')
          .map(linea => linea.trim())
          .filter(Boolean),
        precio: primeraVariante ? primeraVariante.precio : Number(producto.precio),
        price: primeraVariante ? primeraVariante.precio : Number(producto.precio),
        stock: primeraVariante ? primeraVariante.stock : (dispProducto && dispProducto.sinStock ? 0 : (dispProducto && dispProducto.delSistema ? Math.max(1, Number(producto.stock) || 0) : Number(producto.stock))),
        mxVariantes: dispProducto ? dispProducto.base : null,
        tallas: primeraVariante ? primeraVariante.tallas : producto.tallas,
        tallasMx: primeraVariante ? [] : tallasMexico(producto.tallas_mexico),
        entregaInmediata: /peluche/i.test(producto.nombre || '') || /^(si|sí|1|true)$/i.test(String(producto.entrega_inmediata || '').trim()),
        grip: producto.Grip || producto.grip || '',
        belt: producto.Belt || producto.belt || '',
        image_url: primeraVariante ? primeraVariante.image_url : producto.imagen_url,
        galeria: (producto.fotos_extra || '')
          .split(',')
          .map(url => url.trim())
          .filter(Boolean),
        variantes
      };
    });
}

let aplicandoRuta = false;

function slugTexto(texto) {
  return String(texto || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/&/g, ' ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function etiquetaMenuColeccion(categoria, subcategoria) {
  const enlace = Array.from(document.querySelectorAll('a[data-categoria][data-subcategoria]'))
    .find(a => a.dataset.categoria === categoria && a.dataset.subcategoria === subcategoria);

  return enlace ? enlace.textContent.trim() : subcategoria;
}

function rutaDeColeccion(categoria, subcategoria) {
  const marca = marcaDeCategoria(categoria);
  const partes = [];

  if (marca === 'IN Collection') partes.push('in-collection');
  else if (marca === 'Maximilian') partes.push('maximilian', slugTexto(categoria));
  else if (marca === 'Accesorios') partes.push('accesorios');
  else partes.push(slugTexto(categoria));

  if (subcategoria) partes.push(slugTexto(etiquetaMenuColeccion(categoria, subcategoria)));

  return '/' + partes.filter(Boolean).join('-');
}

function tablaDeRutas() {
  const tabla = {};

  document.querySelectorAll('[data-categoria]').forEach(enlace => {
    const categoria = enlace.dataset.categoria;
    const subcategoria = enlace.dataset.subcategoria || '';
    tabla[rutaDeColeccion(categoria, subcategoria)] = { categoria, subcategoria };
  });

  document.querySelectorAll('[data-categoria-home]').forEach(boton => {
    const categoria = boton.dataset.categoriaHome;
    const subcategoria = boton.dataset.subcategoriaHome || '';
    tabla[rutaDeColeccion(categoria, subcategoria)] = { categoria, subcategoria };
  });

  return tabla;
}

function actualizarRuta(ruta, reemplazar) {
  if (aplicandoRuta) return;

  try {
    if (ruta === '/' && window.location.pathname === '/') return;

    if (window.location.pathname + window.location.search === ruta) return;

    if (reemplazar) {
      window.history.replaceState({}, '', ruta);
    } else {
      window.history.pushState({}, '', ruta);
    }
  } catch (error) {
  }
}

function conRutaAplicada(accion) {
  aplicandoRuta = true;

  try {
    accion();
  } finally {
    aplicandoRuta = false;
    document.documentElement.classList.remove('cargando-ruta');
  }
}

function esperarSesion(accion) {
  if (window.usuarioActual !== undefined) {
    accion();
    return;
  }

  let ejecutada = false;

  const ejecutar = () => {
    if (ejecutada) return;
    ejecutada = true;
    document.removeEventListener('usuario-actualizado', ejecutar);
    accion();
  };

  document.addEventListener('usuario-actualizado', ejecutar);
  setTimeout(ejecutar, 6000);
}

const RUTAS_ESPECIALES = ['/producto', '/buscar', '/carrito', '/checkout', '/cuenta'];

function prepararRutaInicial() {
  const ruta = window.location.pathname.replace(/\/+$/, '').replace(/\/index\.html$/, '');
  if (!ruta) return;

  const destino = tablaDeRutas()[ruta];
  if (!destino) {
    if (!RUTAS_ESPECIALES.includes(ruta)) {
      document.documentElement.classList.remove('cargando-ruta');
    }
    return;
  }

  document.documentElement.classList.add('ruta-coleccion');

  const esPropio = String(destino.categoria).toLowerCase() === 'propio';

  if (tituloCatalogo) tituloCatalogo.textContent = destino.subcategoria ? etiquetaMenuColeccion(destino.categoria, destino.subcategoria) : destino.categoria;
  if (descripcionCatalogo) {
    const marca = marcaDeCategoria(destino.categoria);
    descripcionCatalogo.textContent = marca + (marca === 'Maximilian' ? ' - ' + destino.categoria : '') +
      (destino.subcategoria ? ' - ' + etiquetaMenuColeccion(destino.categoria, destino.subcategoria) : '');
  }
  if (contenedorProductos) contenedorProductos.innerHTML = '<p class="mensaje-vacio">Cargando...</p>';
}

function aplicarRutaActual() {
  const ruta = window.location.pathname.replace(/\/+$/, '').replace(/\/index\.html$/, '') || '/';
  const params = new URLSearchParams(window.location.search);
  const destino = ruta === '/' ? null : tablaDeRutas()[ruta];

  if (ruta === '/cuenta' || ruta === '/carrito' || ruta === '/checkout') {
    esperarSesion(() => conRutaAplicada(() => aplicarRutaPrivada(ruta, params)));
    return;
  }

  conRutaAplicada(() => {
    if (destino) {
      filtrarProductos(destino.categoria, destino.subcategoria);
    } else if (ruta === '/producto') {
      aplicarRutaProducto(params);
    } else if (ruta === '/buscar') {
      aplicarRutaBusqueda(params);
    } else {
      if (ruta !== '/') {
        try { window.history.replaceState({}, '', '/' + window.location.search); } catch (error) {  }
      }
      mostrarInicio();
    }
  });
}

function volverAlInicioPorRuta() {
  try { window.history.replaceState({}, '', '/'); } catch (error) {  }
  mostrarInicio();
}

function aplicarRutaProducto(params) {
  const slug = params.get('p');
  const producto = productos.find(item => item.slug === slug);

  if (!producto) {
    volverAlInicioPorRuta();
    return;
  }

  mostrarDetalleProducto(producto);

  const colorBuscado = slugTexto(params.get('color') || '');
  const variantes = producto.variantes || [];

  if (colorBuscado && variantes.length) {
    const indice = variantes.findIndex(variante => slugTexto(variante.color) === colorBuscado);
    const tarjetas = colorOptions ? colorOptions.querySelectorAll('.color-card') : [];

    if (indice >= 0 && tarjetas[indice]) tarjetas[indice].click();
  }

  const tallaBuscada = String(params.get('talla') || '').trim().toLowerCase();

  if (tallaBuscada) {
    const boton = Array.from(document.querySelectorAll('.size-grid button'))
      .find(item => item.textContent.trim().toLowerCase() === tallaBuscada);

    if (boton) boton.click();
  }
}

function aplicarRutaBusqueda(params) {
  const termino = (params.get('q') || '').trim();

  if (!termino) {
    volverAlInicioPorRuta();
    return;
  }

  if (inputBusqueda) inputBusqueda.value = termino;
  mostrarBusquedaComoColeccion(obtenerResultadosBusqueda(termino), termino);
}

function aplicarRutaPrivada(ruta, params) {
  if (!window.usuarioActual) {
    volverAlInicioPorRuta();
    pedirInicioSesion(ruta === '/cuenta' ? 'Inicia sesión para ver tu cuenta.' : 'Inicia sesión para ver tu carrito.');
    return;
  }

  if (ruta === '/cuenta') {
    mostrarCuenta(params.get('seccion') || 'informacion');
    return;
  }

  if (ruta === '/checkout') {
    try { window.history.replaceState({}, '', '/carrito'); } catch (error) {  }
  }

  mostrarCarrito();
}

window.addEventListener('popstate', () => {
  if (productos && productos.length) aplicarRutaActual();
});

function cargarVideoInicio(forzar) {
  const video = document.querySelector('.video-bg[data-src]');
  if (!video) return;

  const ruta = window.location.pathname.replace(/\/+$/, '').replace(/\/index\.html$/, '');
  if (ruta && forzar !== true) return;

  video.src = video.dataset.src;
  video.removeAttribute('data-src');

  const reproducir = video.play();
  if (reproducir && reproducir.catch) reproducir.catch(() => {});
}

function mostrarInicio() {
  cargarVideoInicio(true);
  actualizarRuta('/');
  if (vistaInicio) vistaInicio.classList.remove('oculto');
  if (vistaColeccion) vistaColeccion.classList.add('oculto');
  if (vistaProducto) vistaProducto.classList.add('oculto');
  if (vistaCarrito) vistaCarrito.classList.add('oculto');
  if (vistaCuenta) vistaCuenta.classList.add('oculto');
  if (vistaCheckout) vistaCheckout.classList.add('oculto');

  mostrarProductosAleatorios();

  window.scrollTo({
    top: 0,
    behavior: 'smooth'
  });
}

function mostrarColeccionActual() {
  if (vistaInicio) vistaInicio.classList.add('oculto');
  if (vistaColeccion) vistaColeccion.classList.remove('oculto');
  if (vistaProducto) vistaProducto.classList.add('oculto');
  if (vistaCarrito) vistaCarrito.classList.add('oculto');
  if (vistaCuenta) vistaCuenta.classList.add('oculto');
  if (vistaCheckout) vistaCheckout.classList.add('oculto');

  window.scrollTo({
    top: 0,
    behavior: 'smooth'
  });
}

function filtrarProductos(categoria, subcategoria) {
  actualizarRuta(rutaDeColeccion(categoria, subcategoria));
  ultimaCategoria = categoria;
  ultimaSubcategoria = subcategoria;

  const normalizar = texto => String(texto || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();

  const filtrados = productos.filter(product => {
    const categoriaProducto = product.categoria || product['categorÃ­a'];
    const subcategoriaProducto = product.subcategoria || product['subcategorÃ­a'];

    if (subcategoria) {
      return (
        normalizar(categoriaProducto) === normalizar(categoria) &&
        normalizar(subcategoriaProducto) === normalizar(subcategoria)
      );
    }

    return normalizar(categoriaProducto) === normalizar(categoria);
  });

  if (tituloCatalogo) {
    tituloCatalogo.textContent = subcategoria ? etiquetaMenuColeccion(categoria, subcategoria) : categoria;
  }

  if (descripcionCatalogo) {
    const marcaCatalogo = marcaDeCategoria(categoria);
    descripcionCatalogo.textContent = marcaCatalogo + (categoria && marcaCatalogo === 'Maximilian' ? ' - ' + categoria : '') + (subcategoria ? ' - ' + etiquetaMenuColeccion(categoria, subcategoria) : '');
  }

  mostrarColeccionActual();

  productosColeccionActual = filtrados;
  resetearFiltros();
  renderizarFiltros(productosColeccionActual);
  mostrarProductos(productosColeccionActual);
}

function mostrarProductos(lista, esBusqueda) {
  if (!contenedorProductos) return;

  contenedorProductos.innerHTML = '';

  if (!lista || lista.length === 0) {
    if (esBusqueda) {
      contenedorProductos.innerHTML = '<p class="mensaje-vacio">No se encontraron productos.</p>';
      return;
    }
    contenedorProductos.innerHTML = '<div class="mensaje-vacio proximamente"><img src="imagenes/proximo.jpg" alt="Próximamente" loading="lazy"></div>';
    return;
  }

  lista.forEach((product, indice) => {
    const card = crearCardProducto(product, indice < 10);
    contenedorProductos.appendChild(card);
  });
}

const imagenesPrecalentadas = new Set();
function precalentarImagenes() {
  if (navigator.connection && navigator.connection.saveData) return;

  const pendientes = productos
    .map(p => p.image_url)
    .filter(url => url && !imagenesPrecalentadas.has(url));
  if (!pendientes.length) return;

  const esperar = window.requestIdleCallback
    ? (fn) => window.requestIdleCallback(fn, { timeout: 3000 })
    : (fn) => setTimeout(fn, 300);

  const siguiente = () => {
    const lote = pendientes.splice(0, 3);
    if (!lote.length) return;
    lote.forEach(url => {
      imagenesPrecalentadas.add(url);
      const img = new Image();
      img.decoding = 'async';
      img.src = url;
    });
    setTimeout(() => esperar(siguiente), 250);
  };

  esperar(siguiente);
}

function mostrarProductosAleatorios() {
  if (!productosDestacados) return;

  productosDestacados.innerHTML = '';

  if (productos.length === 0) {
    productosDestacados.innerHTML = '<p>No hay productos para mostrar.</p>';
    return;
  }

  const seleccionados = [...productos].sort(() => Math.random() - 0.5).slice(0, 8);
  construirCarruselDestacados(seleccionados);
}

function construirCarruselDestacados(lista) {
  const total = lista.length;
  const circular = total >= 4;
  const desplazamiento = [0, 0.68, 1.12];
  const giro = [0, 26, 34];
  const escala = [1, 0.86, 0.74];
  const opacidad = [1, 0.9, 0.6];
  let activo = 0;
  let inicioX = null;
  let arrastrado = false;

  productosDestacados.classList.add('carrusel-destacados');
  productosDestacados.innerHTML = '';

  const pista = document.createElement('div');
  pista.className = 'carrusel-pista';

  const items = lista.map((product, i) => {
    const item = document.createElement('div');
    item.className = 'carrusel-item';
    item.appendChild(crearCardProducto(product, i < 2 || i === total - 1));
    pista.appendChild(item);
    return item;
  });

  const flecha = (clase, etiqueta, trazo) => {
    const boton = document.createElement('button');
    boton.type = 'button';
    boton.className = 'carrusel-flecha ' + clase;
    boton.setAttribute('aria-label', etiqueta);
    boton.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + trazo + '" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    return boton;
  };

  const anterior = flecha('carrusel-anterior', 'Producto anterior', 'M14.5 6l-6 6 6 6');
  const siguiente = flecha('carrusel-siguiente', 'Producto siguiente', 'M9.5 6l6 6-6 6');

  productosDestacados.append(pista, anterior, siguiente);

  function distancia(i) {
    let d = i - activo;
    if (circular) {
      if (d > total / 2) d -= total;
      else if (d < -total / 2) d += total;
    }
    return d;
  }

  function pintar() {
    items.forEach((item, i) => {
      const d = distancia(i);
      const a = Math.abs(d);
      const lado = d < 0 ? -1 : 1;
      const visible = a <= 2;

      item.classList.toggle('activo', d === 0);
      item.style.setProperty('--tx', visible ? lado * desplazamiento[a] : lado * 1.4);
      item.style.setProperty('--rot', visible ? lado * giro[a] : lado * 40);
      item.style.setProperty('--esc', visible ? escala[a] : 0.6);
      item.style.opacity = visible ? opacidad[a] : 0;
      item.style.zIndex = String(10 - Math.min(a, 9));
      item.style.pointerEvents = visible ? 'auto' : 'none';
    });

    anterior.disabled = !circular && activo === 0;
    siguiente.disabled = !circular && activo === total - 1;
  }

  function ir(destino) {
    if (circular) activo = (destino + total) % total;
    else activo = Math.max(0, Math.min(total - 1, destino));
    pintar();
  }

  anterior.addEventListener('click', () => ir(activo - 1));
  siguiente.addEventListener('click', () => ir(activo + 1));

  items.forEach((item, i) => {
    item.addEventListener('click', event => {
      if (arrastrado) {
        arrastrado = false;
        event.preventDefault();
        event.stopPropagation();
        return;
      }
      if (i !== activo) {
        event.preventDefault();
        event.stopPropagation();
        ir(i);
      }
    }, true);
  });

  pista.addEventListener('pointerdown', event => {
    inicioX = event.clientX;
    arrastrado = false;
  });

  pista.addEventListener('pointermove', event => {
    if (inicioX !== null && Math.abs(event.clientX - inicioX) > 8) arrastrado = true;
  });

  pista.addEventListener('pointerup', event => {
    if (inicioX === null) return;
    const dx = event.clientX - inicioX;
    inicioX = null;
    if (Math.abs(dx) > 40) ir(activo + (dx < 0 ? 1 : -1));
  });

  pista.addEventListener('pointercancel', () => {
    inicioX = null;
  });

  pintar();
}

function crearCardProducto(product, prioridad) {
  const nombre = product.name || product.nombre;
  const precio = product.price || product.precio;
  const variantes = product.variantes || [];

  let indiceColor = 0;
  if (variantes.length > 1) {
    let suma = 0;
    for (const letra of String(nombre)) suma = (suma * 31 + letra.charCodeAt(0)) >>> 0;
    indiceColor = suma % variantes.length;
    if (!variantes[indiceColor].image_url) indiceColor = 0;
  }

  const imagen = (variantes[indiceColor] && variantes[indiceColor].image_url) || product.image_url || 'imagenes/productos/placeholder.jpg';

  const card = document.createElement('div');
  card.classList.add('producto');

  const variantesHtml = variantes.length > 0
    ? `
      <div class="producto-variantes">
        ${variantes.map((variant, posicion) => `
          <button
            class="variante-mini${posicion === indiceColor && variantes.length > 1 ? ' selected' : ''}"
            type="button"
            title="${variant.color}"
            data-imagen="${variant.image_url}"
          >
            <img decoding="async" fetchpriority="low" data-src="${variant.image_url}" alt="${variant.color}">
          </button>
        `).join('')}
      </div>
    `
    : '';

  card.innerHTML = `
    <img class="producto-imagen" ${prioridad ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async" src="${imagen}" alt="${nombre}">
    ${variantesHtml}
    <div class="producto-info">
      <h2>${nombre}</h2>
      <p class="producto-precio">${dinero(precio)}</p>
    </div>
  `;

  const imagenProducto = card.querySelector('.producto-imagen');

  const cargarMiniaturas = () => {
    card.querySelectorAll('.variante-mini img[data-src]').forEach(img => {
      img.src = img.dataset.src;
      img.removeAttribute('data-src');
    });
  };
  if (imagenProducto.complete && imagenProducto.naturalWidth) {
    cargarMiniaturas();
  } else {
    imagenProducto.addEventListener('load', cargarMiniaturas, { once: true });
    imagenProducto.addEventListener('error', cargarMiniaturas, { once: true });
  }

  card.querySelectorAll('.variante-mini').forEach(button => {
    button.addEventListener('click', event => {
      event.stopPropagation();

      const nuevaImagen = button.dataset.imagen;
      imagenProducto.src = nuevaImagen;

      card.querySelectorAll('.variante-mini').forEach(item => {
        item.classList.remove('selected');
      });

      button.classList.add('selected');
    });
  });

  card.addEventListener('click', () => {
    mostrarDetalleProducto(product);
  });

  return card;
}

function mostrarDetalleProducto(product) {
  productoActual = product;
  prepararBotonCaballo(product);
  gripSeleccionado = '';
  hebillaSeleccionada = '';
  cantidadProducto = 1;

  if (qtyValue) {
    qtyValue.textContent = cantidadProducto;
  }

  const nombre = product.name || product.nombre;
  const precio = product.price || product.precio;
  const imagen = product.image_url || 'imagenes/productos/placeholder.jpg';
  const descripcion = product.description || product.descripcion || 'Producto ecuestre seleccionado para comodidad, estilo y rendimiento.';

  metaEvento('ViewContent', {
    content_ids: [String(product.id)],
    content_type: 'product',
    content_name: nombre,
    value: Number(precio),
    currency: 'MXN'
  });

  if (detalleImagen) {
    detalleImagen.src = imagen;
    detalleImagen.alt = nombre;
  }

  if (detalleNombre) {
    detalleNombre.textContent = nombre;
  }

  if (detallePrecio) {
    detallePrecio.textContent = dinero(precio);
  }

  if (detalleDescripcion) {
    detalleDescripcion.textContent = descripcion;
  }

  if (detalleCaracteristicas) {
    const caracteristicas = product.caracteristicas || [];

    detalleCaracteristicas.innerHTML = caracteristicas
      .map(punto => `<li>${punto}</li>`)
      .join('');

    detalleCaracteristicas.classList.toggle('oculto', caracteristicas.length === 0);
  }

  renderizarGaleriaExtra(product);

  renderizarVariantes(product);

  if (!(product.variantes || []).length) {
    const sinVariantes = !(product.variantes || []).length;
    renderizarGrip(product.grip, sinVariantes ? product : null, false);
    renderizarHebilla(product.belt, sinVariantes ? product : null, false);
  }

  if (vistaInicio) vistaInicio.classList.add('oculto');
  if (vistaColeccion) vistaColeccion.classList.add('oculto');
  if (vistaCarrito) vistaCarrito.classList.add('oculto');
  if (vistaCuenta) vistaCuenta.classList.add('oculto');
  if (vistaCheckout) vistaCheckout.classList.add('oculto');
  if (vistaProducto) vistaProducto.classList.remove('oculto');

  actualizarUrlProducto(false);

  window.scrollTo({
    top: 0,
    behavior: 'smooth'
  });
}

function rutaDeProducto() {
  if (!productoActual || !productoActual.slug) return null;

  const consulta = new URLSearchParams({ p: productoActual.slug });

  if (varianteActual && varianteActual.color) {
    consulta.set('color', slugTexto(varianteActual.color));
  }

  const tallaElegida = document.querySelector('.size-grid button.selected');
  if (tallaElegida && tallaElegida.textContent.trim()) {
    consulta.set('talla', tallaElegida.textContent.trim());
  }

  return '/producto?' + consulta.toString();
}

function actualizarUrlProducto(reemplazar) {
  const ruta = rutaDeProducto();
  if (ruta) actualizarRuta(ruta, reemplazar);
}

function renderizarGaleriaExtra(product) {
  if (!detalleGaleriaLista) return;

  detalleGaleriaLista.querySelectorAll('.galeria-extra').forEach(img => img.remove());

  const nombre = product.name || product.nombre;
  const galeria = product.galeria || [];

  galeria.forEach(url => {
    const img = document.createElement('img');
    img.src = url;
    img.alt = nombre;
    img.classList.add('galeria-extra');
    detalleGaleriaLista.appendChild(img);
  });
}

function actualizarEtiquetaColor(color) {
  const etiqueta = colorOptions ? colorOptions.previousElementSibling : null;
  if (!etiqueta) return;
  etiqueta.innerHTML = 'Color' + (color ? ' <span class="color-seleccionado">' + color + '</span>' : '');
}

function renderizarVariantes(product) {
  if (!colorOptions) return;

  colorOptions.innerHTML = '';

  const variantes = product.variantes || [];

  if (variantes.length === 0) {
    varianteActual = null;

    const nombre = product.name || product.nombre;
    const imagen = product.image_url || 'imagenes/productos/placeholder.jpg';

    colorOptions.innerHTML = `
      <button class="color-card selected" type="button">
        <div class="color-image-wrap"><img src="${imagen}" alt="${nombre}"></div>
        <span>Color Unico</span>
      </button>
    `;
    actualizarEtiquetaColor('');

    renderizarTallas(product.tallas);
    return;
  }

  varianteActual = variantes.find(variant => Number(variant.stock) > 0) || variantes[0];
  aplicarVariante(varianteActual);

  const preciosIguales = variantes.every(v => Number(v.precio) === Number(variantes[0].precio));

  variantes.forEach((variant, index) => {
    const agotado = Number(variant.stock) <= 0;

    const button = document.createElement('button');
    button.classList.add('color-card');

    if (agotado) {
      button.classList.add('sold-out');
    }

    if (variant === varianteActual) {
      button.classList.add('selected');
    }

    button.type = 'button';

    button.innerHTML = `
      <div class="color-image-wrap">
        <img src="${variant.image_url}" alt="${variant.color}">
        ${agotado ? '<span class="sold-out-badge">Agotado</span>' : ''}
      </div>
      <span>${variant.color}</span>
      ${preciosIguales ? '' : `<small>${dinero(variant.precio)}</small>`}
    `;

    button.addEventListener('click', () => {
      document.querySelectorAll('.color-card').forEach(item => {
        item.classList.remove('selected');
      });

      button.classList.add('selected');
      varianteActual = variant;
      aplicarVariante(variant);
      actualizarUrlProducto(true);
    });

    colorOptions.appendChild(button);
  });
}

function aplicarVariante(variant) {
  actualizarEtiquetaColor(variant.color);

  if (detalleImagen) {
    detalleImagen.src = variant.image_url;
    detalleImagen.alt = variant.color;
  }

  if (detallePrecio) {
    detallePrecio.textContent = dinero(variant.precio);
  }

  const sinStock = Number(variant.stock) <= 0;

  if (btnAgregarCarrito) {
    btnAgregarCarrito.disabled = sinStock;
    btnAgregarCarrito.textContent = sinStock ? 'Agotado' : 'Agregar al carrito';
  }

  if (btnComprarAhora) {
    btnComprarAhora.disabled = sinStock;
    btnComprarAhora.textContent = sinStock ? 'Agotado' : 'Comprar';
  }

  renderizarGrip(productoActual ? productoActual.grip : '', variant, true);
  renderizarHebilla(productoActual ? productoActual.belt : '', variant, true);
  renderizarTallas(variant.tallas);
}

function renderizarTallas(tallasTexto) {
  const sizeGrid = document.querySelector('.size-grid');

  if (!sizeGrid) return;

  const tallas = tallasTexto
    ? tallasTexto.split(',').map(talla => talla.trim()).filter(Boolean)
    : [];

  sizeGrid.innerHTML = '';

  if (tallas.length === 0) {
    sizeGrid.innerHTML = '<p class="mensaje-vacio">Sin tallas disponibles.</p>';
    return;
  }

  tallas.forEach((talla, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = talla;

    if (index === 0) {
      button.classList.add('selected');
    }

    button.addEventListener('click', () => {
      document.querySelectorAll('.size-grid button').forEach(item => {
        item.classList.remove('selected');
      });

      button.classList.add('selected');
    });

    sizeGrid.appendChild(button);
  });
}

function agregarAlCarrito(product) {
  const cantidadMeta = cantidadProducto;
  const id = product.id;
  const nombre = product.name || product.nombre;

  const tallaSeleccionada = document.querySelector('.size-grid button.selected');
  const talla = tallaSeleccionada ? tallaSeleccionada.textContent.trim() : 'Sin talla';
  const grip = document.querySelector('.grip-grid button.selected');
  const gripTexto = grip ? grip.textContent.trim() : '';
  const hebilla = document.querySelector('.belt-grid button.selected');
  const hebillaTexto = hebilla ? hebilla.textContent.trim() : '';

  const color = varianteActual ? varianteActual.color : 'Único';
  const precio = varianteActual ? Number(varianteActual.precio) : Number(product.price || product.precio);
  const imagen = varianteActual ? varianteActual.image_url : product.image_url;
  const idVariante = varianteActual ? varianteActual.id_variante : null;

  const itemExistente = carrito.find(item =>
    item.id === id &&
    item.idVariante === idVariante &&
    item.talla === talla &&
    item.grip === gripTexto &&
    (item.belt || '') === hebillaTexto
  );

  if (itemExistente) {
    itemExistente.cantidad += cantidadProducto;
  } else {
    carrito.push({
      id,
      idVariante,
      nombre,
      color,
      talla,
      grip: gripTexto,
      belt: hebillaTexto,
      precio,
      imagen,
      cantidad: cantidadProducto
    });
  }

  guardarCarrito();
  actualizarContadorCarrito();

  metaEvento('AddToCart', {
    content_ids: [String(id)],
    content_type: 'product',
    content_name: nombre,
    value: precio * cantidadMeta,
    currency: 'MXN',
    contents: [{ id: String(id), quantity: cantidadMeta }]
  });
}

function clasificarEntrega(item) {
  const prod = productos.find(p => p.id === item.id);
  if (prod && prod.entregaInmediata) return 'inmediata';
  if (!prod || esProductoPropio(prod)) return '';
  if (inventarioMx) {
    const varianteItem = item.idVariante ? (prod.variantes || []).find(v => v.id_variante === item.idVariante) : null;
    const tallaTexto = item.talla && item.talla.textContent !== undefined ? item.talla.textContent : item.talla;
    const gripTexto = item.grip && item.grip.textContent !== undefined ? item.grip.textContent : item.grip;
    const beltTexto = item.belt && item.belt.textContent !== undefined ? item.belt.textContent : item.belt;
    const hay = consultarInventarioMx(prod.nombre, varianteItem ? varianteItem.color : item.color, tallaTexto, gripTexto, beltTexto);
    return hay ? 'inmediata' : 'especial';
  }
  if (!usaInventarioMx) return '';
  const fuente = item.idVariante
    ? (prod.variantes || []).find(v => v.id_variante === item.idVariante)
    : prod;
  const lista = fuente && fuente.tallasMx ? fuente.tallasMx : [];
  const talla = normalizarTalla(item.talla && item.talla.textContent !== undefined ? item.talla.textContent : item.talla);
  if (talla === 'sin talla') return lista.length ? 'inmediata' : 'especial';
  return lista.includes(talla) ? 'inmediata' : 'especial';
}

function etiquetaEntrega(item) {
  const tipo = clasificarEntrega(item);
  if (tipo === 'inmediata') return '<p class="entrega-etiqueta entrega-inmediata">Entrega inmediata · 2 a 3 días hábiles</p>';
  if (tipo === 'especial') return '<p class="entrega-etiqueta entrega-especial">Pedido especial · 30 a 40 días hábiles</p>';
  return '';
}

function actualizarEntregaProducto() {
  const caja = document.getElementById('entrega-producto');
  if (!caja) return;
  const prod = productoActual;
  caja.classList.remove('entrega-destacada');
  if (!prod || esProductoPropio(prod) || (!usaInventarioMx && !inventarioMx && !prod.entregaInmediata)) { caja.classList.add('oculto'); return; }
  const fuente = varianteActual || ((prod.variantes || []).length ? null : prod);
  const agotado = fuente && Number(fuente.stock) <= 0;
  if (prod.entregaInmediata) {
    if (agotado) { caja.classList.add('oculto'); return; }
    caja.classList.add('entrega-destacada');
    caja.innerHTML = '<span class="entrega-destacada-icono" aria-hidden="true"><svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7h11v9H3z"/><path d="M14 10h4l3 3v3h-7z"/><circle cx="7.5" cy="17.5" r="1.8"/><circle cx="17.5" cy="17.5" r="1.8"/></svg></span><span class="entrega-destacada-texto"><strong>Entrega inmediata</strong><span>Recíbelo en <b>2 a 3 días hábiles</b> en toda la República Mexicana.</span><em>Listo para regalar, disponible en nuestra boutique.</em></span>';
    caja.classList.remove('oculto');
    return;
  }
  if (!fuente || agotado) { caja.classList.add('oculto'); return; }
  const botonGrip = document.querySelector('.grip-grid button.selected');
  const botonBelt = document.querySelector('.belt-grid button.selected');
  const tipo = clasificarEntrega({ id: prod.id, idVariante: varianteActual ? varianteActual.id_variante : null, talla: tallaSeleccionada, grip: botonGrip, belt: botonBelt });
  if (!tipo) { caja.classList.add('oculto'); return; }
  const texto = tipo === 'inmediata'
    ? '<span class="entrega-etiqueta entrega-inmediata">Entrega inmediata · 2 a 3 días hábiles</span>'
    : '<span class="entrega-etiqueta entrega-especial">Pedido especial · 30 a 40 días hábiles</span><span class="entrega-detalle">Este artículo se gestiona directamente desde España.</span>';
  caja.innerHTML = texto + '<span class="entrega-nota">Inventario actualizado cada 24 horas, sujeto a confirmación.</span>';
  caja.classList.remove('oculto');
}

function mostrarCarrito() {
  actualizarRuta('/carrito');
  if (vistaInicio) vistaInicio.classList.add('oculto');
  if (vistaColeccion) vistaColeccion.classList.add('oculto');
  if (vistaProducto) vistaProducto.classList.add('oculto');
  if (vistaCuenta) vistaCuenta.classList.add('oculto');
  if (vistaCheckout) vistaCheckout.classList.add('oculto');
  if (vistaCarrito) vistaCarrito.classList.remove('oculto');

  renderizarCarrito();

  window.scrollTo({
    top: 0,
    behavior: 'smooth'
  });
}

function mostrarCheckout(items) {
  itemsCheckout = items;
  metaInitiateCheckout(items);
  actualizarRuta('/checkout');

  if (vistaInicio) vistaInicio.classList.add('oculto');
  if (vistaColeccion) vistaColeccion.classList.add('oculto');
  if (vistaProducto) vistaProducto.classList.add('oculto');
  if (vistaCarrito) vistaCarrito.classList.add('oculto');
  if (vistaCuenta) vistaCuenta.classList.add('oculto');
  if (vistaCheckout) vistaCheckout.classList.remove('oculto');

  renderizarResumenCheckout();
  cargarDireccionesGuardadasCheckout();

  const mensaje = document.getElementById('checkout-mensaje');
  if (mensaje) mensaje.textContent = '';

  window.scrollTo({
    top: 0,
    behavior: 'smooth'
  });
}

const COSTO_ENVIO = 280;
const ENVIO_GRATIS_DESDE = 5000;
let tipoEntrega = 'envio';

function costoEnvioPara(subtotal) {
  if (tipoEntrega === 'tienda') return 0;
  if (!(subtotal > 0)) return 0;
  return subtotal >= ENVIO_GRATIS_DESDE ? 0 : COSTO_ENVIO;
}

function marcaDeCategoria(categoria) {
  const texto = String(categoria || '').trim().toLowerCase();
  if (texto === 'propio') return 'IN Collection';
  if (texto === 'tá, tchau') return 'Tá, Tchau';
  if (texto === 'black saddle') return 'Black Saddle';
  if (texto === 'equorum & hbc') return 'Equorum & HBC';
  if (texto === 'accesorios uno') return 'Accesorios';
  return 'Maximilian';
}

function renderizarResumenCheckout() {
  const lista = document.getElementById('checkout-resumen-lista');
  const totalEl = document.getElementById('checkout-total');
  if (!lista || !totalEl) return;

  let total = 0;

  lista.innerHTML = itemsCheckout.map(item => {
    const subtotal = Number(item.precio) * Number(item.cantidad);
    total += subtotal;

    const detalles = [
      item.color,
      item.talla ? 'Talla ' + item.talla : '',
      item.grip ? 'Grip ' + item.grip : '',
      item.belt ? 'Hebilla ' + item.belt : ''
    ].filter(Boolean).join(' · ');

    return `
      <div class="checkout-item">
        <div class="checkout-item-foto">
          ${item.imagen ? `<img src="${item.imagen}" alt="${item.nombre}">` : ''}
          <span class="checkout-item-cant">${item.cantidad}</span>
        </div>
        <div class="checkout-item-info">
          <p class="checkout-item-nombre">${item.nombre}</p>
          <p class="checkout-item-detalle">${detalles}</p>
          ${etiquetaEntrega(item)}
        </div>
        <strong>${dinero(subtotal)}</strong>
      </div>
    `;
  }).join('');

  const avisoEspecial = document.getElementById('aviso-entrega-especial');
  if (avisoEspecial) avisoEspecial.classList.toggle('oculto', itemsCheckout.length > 0 && itemsCheckout.every(i => clasificarEntrega(i) === 'inmediata'));

  const envio = itemsCheckout.length ? costoEnvioPara(total) : 0;
  const subEl = document.getElementById('checkout-subtotal');
  const envEl = document.getElementById('checkout-envio');
  const notaEnvio = document.getElementById('checkout-envio-nota');
  if (subEl) subEl.textContent = dinero(total);
  if (envEl) envEl.textContent = envio > 0 ? dinero(envio) : 'Gratis';

  if (notaEnvio) {
    if (tipoEntrega === 'tienda') {
      notaEnvio.textContent = 'Recoges en la boutique, sin costo de envío.';
    } else if (envio === 0 && total >= ENVIO_GRATIS_DESDE) {
      notaEnvio.textContent = '¡Tu compra tiene envío gratis!';
    } else if (total > 0) {
      notaEnvio.textContent = `Te faltan ${dinero(ENVIO_GRATIS_DESDE - total)} para envío gratis.`;
    } else {
      notaEnvio.textContent = '';
    }
  }

  totalEl.textContent = dinero(total + envio);
  actualizarBotonClip();
}

const cacheCodigosPostales = {};

function cargarBloqueCp(prefijo) {
  if (!cacheCodigosPostales[prefijo]) {
    cacheCodigosPostales[prefijo] = fetch('/cp/' + prefijo + '.json')
      .then(r => r.ok ? r.json() : {})
      .catch(() => ({}));
  }
  return cacheCodigosPostales[prefijo];
}

function activarSugerenciasCp(ids) {
  const inputCp = document.getElementById(ids.cp);
  if (!inputCp || inputCp.dataset.sugerencias) return;
  inputCp.dataset.sugerencias = '1';

  const envoltura = document.createElement('div');
  envoltura.className = 'cp-campo' + (inputCp.classList.contains('solo-envio') ? ' solo-envio' : '');
  inputCp.parentNode.insertBefore(envoltura, inputCp);
  envoltura.appendChild(inputCp);

  const lista = document.createElement('div');
  lista.className = 'cp-sugerencias oculto';
  lista.setAttribute('role', 'listbox');
  envoltura.appendChild(lista);

  inputCp.setAttribute('autocomplete', 'off');

  let opciones = [];
  let activa = -1;
  let peticion = 0;

  function cerrar() {
    lista.classList.add('oculto');
    lista.innerHTML = '';
    opciones = [];
    activa = -1;
  }

  function marcar(indice) {
    const botones = lista.querySelectorAll('button');
    botones.forEach(b => b.classList.remove('activa'));
    activa = indice;
    if (botones[indice]) {
      botones[indice].classList.add('activa');
      botones[indice].scrollIntoView({ block: 'nearest' });
    }
  }

  function elegir(opcion) {
    inputCp.value = opcion.cp;
    const colonia = document.getElementById(ids.colonia);
    const ciudad = document.getElementById(ids.ciudad);
    const estado = document.getElementById(ids.estado);
    const texto = document.getElementById(ids.texto);
    if (colonia) colonia.value = opcion.colonia;
    if (ciudad) ciudad.value = opcion.municipio;
    if (estado) estado.value = opcion.estado;
    if (texto) texto.textContent = opcion.municipio + ', ' + opcion.estado;
    cerrar();
    const calle = document.getElementById(ids.calle);
    if (calle) calle.focus();
  }

  async function mostrar() {
    const valor = inputCp.value;
    const numero = ++peticion;
    if (valor.length < 3) { cerrar(); return; }

    const bloque = await cargarBloqueCp(valor.slice(0, 3));
    if (numero !== peticion) return;

    const encontradas = [];
    Object.keys(bloque).sort().forEach(cp => {
      if (!cp.startsWith(valor)) return;
      const [municipio, estado, colonias] = bloque[cp];
      colonias.forEach(colonia => encontradas.push({ cp, colonia, municipio, estado }));
    });

    opciones = encontradas.slice(0, 40);
    lista.innerHTML = '';
    activa = -1;

    if (!opciones.length) { lista.classList.add('oculto'); return; }

    const titulo = document.createElement('p');
    titulo.className = 'cp-sugerencias-titulo';
    titulo.textContent = 'Código postal - Colonia';
    lista.appendChild(titulo);

    opciones.forEach((opcion, indice) => {
      const boton = document.createElement('button');
      boton.type = 'button';
      const numeroCp = document.createElement('span');
      numeroCp.className = 'cp-sugerencia-cp';
      numeroCp.textContent = opcion.cp;
      boton.appendChild(numeroCp);
      boton.appendChild(document.createTextNode(' - ' + opcion.colonia));
      boton.addEventListener('mousedown', evento => {
        evento.preventDefault();
        elegir(opcion);
      });
      boton.addEventListener('mouseenter', () => marcar(indice));
      lista.appendChild(boton);
    });

    lista.classList.remove('oculto');
  }

  inputCp.addEventListener('input', mostrar);
  inputCp.addEventListener('focus', () => { if (inputCp.value.length >= 3) mostrar(); });
  inputCp.addEventListener('blur', () => setTimeout(cerrar, 120));

  inputCp.addEventListener('keydown', evento => {
    if (lista.classList.contains('oculto') || !opciones.length) return;
    if (evento.key === 'ArrowDown') {
      evento.preventDefault();
      marcar(Math.min(activa + 1, opciones.length - 1));
    } else if (evento.key === 'ArrowUp') {
      evento.preventDefault();
      marcar(Math.max(activa - 1, 0));
    } else if (evento.key === 'Enter' && activa >= 0) {
      evento.preventDefault();
      elegir(opciones[activa]);
    } else if (evento.key === 'Escape') {
      cerrar();
    }
  });
}

function configurarCheckout() {
  activarSugerenciasCp({ cp: 'checkout-cp', colonia: 'checkout-colonia', ciudad: 'checkout-ciudad', estado: 'checkout-estado', texto: 'checkout-cp-estado', calle: 'checkout-calle' });
  const inputCp = document.getElementById('checkout-cp');

  if (inputCp) {
    inputCp.addEventListener('input', () => {
      inputCp.value = inputCp.value.replace(/\D/g, '').slice(0, 5);

      if (inputCp.value.length === 5) {
        buscarDatosPorCPCheckout();
      }
    });
  }

  const selectorDirecciones = document.getElementById('checkout-direccion-guardada');

  if (selectorDirecciones) {
    selectorDirecciones.addEventListener('change', () => {
      aplicarDireccionGuardadaCheckout(selectorDirecciones.value);
    });
  }
}

let direccionesGuardadasCheckout = [];

async function cargarDireccionesGuardadasCheckout() {
  const wrap = document.getElementById('checkout-direcciones-guardadas-wrap');
  const selector = document.getElementById('checkout-direccion-guardada');
  if (!wrap || !selector) return;

  if (!window.usuarioActual) {
    wrap.classList.add('oculto');
    return;
  }

  direccionesGuardadasCheckout = await obtenerDirecciones();

  if (!direccionesGuardadasCheckout.length) {
    wrap.classList.add('oculto');
    return;
  }

  selector.innerHTML = '<option value="">+ Escribir una dirección nueva</option>' +
    direccionesGuardadasCheckout.map(dir => `
      <option value="${dir.id}">${dir.nombre} — ${dir.calle}${dir.numero ? ' ' + dir.numero : ''}, ${dir.ciudad}</option>
    `).join('');

  wrap.classList.remove('oculto');

  if (direccionesGuardadasCheckout.length === 1) {
    selector.value = direccionesGuardadasCheckout[0].id;
    aplicarDireccionGuardadaCheckout(direccionesGuardadasCheckout[0].id);
  }
}

function separarNombre(direccion) {
  if (direccion.nombrePila !== undefined || direccion.apellidos !== undefined) {
    return { nombre: direccion.nombrePila || '', apellidos: direccion.apellidos || '' };
  }

  const partes = String(direccion.nombre || '').trim().split(/\s+/);
  return { nombre: partes[0] || '', apellidos: partes.slice(1).join(' ') };
}

function aplicarDireccionGuardadaCheckout(id) {
  const campoGuardar = document.getElementById('checkout-guardar-direccion');

  if (!id) {
    if (campoGuardar) campoGuardar.closest('label').classList.remove('oculto');
    return;
  }

  const direccion = direccionesGuardadasCheckout.find(dir => dir.id === id);
  if (!direccion) return;

  const campos = {
    'checkout-nombre': separarNombre(direccion).nombre,
    'checkout-apellidos': separarNombre(direccion).apellidos,
    'checkout-referencia': direccion.referencia,
    'checkout-cp': direccion.cp,
    'checkout-calle': direccion.calle,
    'checkout-numero': direccion.numero,
    'checkout-colonia': direccion.colonia,
    'checkout-ciudad': direccion.ciudad,
    'checkout-estado': direccion.estado,
    'checkout-telefono': direccion.telefono
  };

  Object.entries(campos).forEach(([idCampo, valor]) => {
    const input = document.getElementById(idCampo);
    if (input) input.value = valor || '';
  });

  const estadoTexto = document.getElementById('checkout-cp-estado');
  if (estadoTexto) estadoTexto.textContent = '';

  if (campoGuardar) {
    campoGuardar.checked = false;
    campoGuardar.closest('label').classList.add('oculto');
  }
}

async function guardarDireccionDesdeCheckout() {
  if (!window.usuarioActual || typeof window.guardarDireccionFirestore !== 'function') return;

  const direccion = obtenerDireccionCheckout();
  if (!direccion) return;

  try {
    await window.guardarDireccionFirestore(Object.assign({}, direccion, {
      nombrePila: document.getElementById('checkout-nombre').value.trim(),
      apellidos: document.getElementById('checkout-apellidos').value.trim()
    }));
  } catch (error) {
    console.error('No se pudo guardar la dirección desde el checkout:', error);
  }
}

async function buscarDatosPorCPCheckout() {
  const inputCp = document.getElementById('checkout-cp');
  const estadoTexto = document.getElementById('checkout-cp-estado');
  const cp = inputCp ? inputCp.value.trim() : '';

  if (cp.length !== 5) return;

  try {
    const respuesta = await fetch(`https://postali.app/api/v1/mx/cp/${cp}`);

    if (!respuesta.ok) {
      throw new Error('CP no encontrado');
    }

    const datos = await respuesta.json();

    const inputCiudad = document.getElementById('checkout-ciudad');
    const inputEstado = document.getElementById('checkout-estado');
    const listaColonias = document.getElementById('checkout-colonias-lista');

    if (inputCiudad) inputCiudad.value = datos.municipio || '';
    if (inputEstado) inputEstado.value = datos.estado || '';

    if (listaColonias) {
      listaColonias.innerHTML = (datos.asentamientos || [])
        .map(asentamiento => `<option value="${asentamiento.nombre}"></option>`)
        .join('');
    }

    if (estadoTexto) {
      estadoTexto.textContent = datos.municipio ? `${datos.municipio}, ${datos.estado}` : '';
    }
  } catch (error) {
    if (estadoTexto) estadoTexto.textContent = 'No se encontró ese código postal.';
    console.error('Error consultando el codigo postal:', error);
  }
}

function obtenerDireccionCheckout() {
  const campos = {
    nombrePila: document.getElementById('checkout-nombre'),
    apellidos: document.getElementById('checkout-apellidos'),
    cp: document.getElementById('checkout-cp'),
    calle: document.getElementById('checkout-calle'),
    numero: document.getElementById('checkout-numero'),
    colonia: document.getElementById('checkout-colonia'),
    ciudad: document.getElementById('checkout-ciudad'),
    estado: document.getElementById('checkout-estado'),
    telefono: document.getElementById('checkout-telefono'),
    referencia: document.getElementById('checkout-referencia')
  };

  const direccion = {};
  let faltante = null;
  const soloDatos = tipoEntrega === 'tienda';

  Object.entries(campos).forEach(([clave, input]) => {
    const aplica = !soloDatos || clave === 'nombrePila' || clave === 'apellidos' || clave === 'telefono';
    const valor = input && aplica ? input.value.trim() : '';
    direccion[clave] = valor;

    if (input && aplica && input.required && !valor && !faltante) {
      faltante = input;
    }
  });

  if (faltante) {
    faltante.focus();
    return null;
  }

  direccion.nombre = [direccion.nombrePila, direccion.apellidos].filter(Boolean).join(' ');
  delete direccion.nombrePila;
  delete direccion.apellidos;

  return direccion;
}

async function procesarPagoCheckout(metodo) {
  const mensaje = document.getElementById('checkout-mensaje');

  if (!itemsCheckout.length) return;

  const direccion = obtenerDireccionCheckout();

  if (!direccion) {
    if (mensaje) mensaje.textContent = (tipoEntrega === 'tienda' ? 'Completa tu nombre y teléfono antes de pagar.' : 'Completa tu dirección de entrega antes de pagar.');
    return;
  }

  if (mensaje) mensaje.textContent = '';

  const campoGuardar = document.getElementById('checkout-guardar-direccion');
  if (tipoEntrega === 'envio' && campoGuardar && campoGuardar.checked) {
    await guardarDireccionDesdeCheckout();
  }

  guardarCompraMeta();
  await iniciarPago(itemsCheckout, metodo, direccion);
}

const SECCIONES_CUENTA = ['informacion', 'pedidos', 'direcciones', 'tarjetas'];

function mostrarCuenta(seccion) {
  if (!window.usuarioActual) return;

  if (vistaInicio) vistaInicio.classList.add('oculto');
  if (vistaColeccion) vistaColeccion.classList.add('oculto');
  if (vistaProducto) vistaProducto.classList.add('oculto');
  if (vistaCarrito) vistaCarrito.classList.add('oculto');
  if (vistaCheckout) vistaCheckout.classList.add('oculto');
  if (vistaCuenta) vistaCuenta.classList.remove('oculto');

  renderizarInformacionCuenta();
  renderizarDirecciones();

  const nombre = typeof seccion === 'string' && SECCIONES_CUENTA.includes(seccion) &&
    document.getElementById(`cuenta-panel-${seccion}`)
    ? seccion
    : 'informacion';

  activarSeccionCuenta(nombre);

  window.scrollTo({
    top: 0,
    behavior: 'smooth'
  });
}

function activarSeccionCuenta(nombre) {
  document.querySelectorAll('.cuenta-tab').forEach(item => {
    item.classList.toggle('active', item.dataset.tab === nombre);
  });

  document.querySelectorAll('.cuenta-panel').forEach(panel => panel.classList.add('oculto'));

  const panel = document.getElementById(`cuenta-panel-${nombre}`);
  if (panel) panel.classList.remove('oculto');

  if (nombre === 'tarjetas') {
    montarCamposTarjetaCuenta();
    renderizarTarjetasGuardadas();
  }

  if (nombre === 'pedidos') {
    renderizarPedidos();
  }

  actualizarRuta('/cuenta?seccion=' + nombre);
}

const PASOS_ESTATUS = ['Aceptado', 'En proceso', 'Pedido Aceptado', 'Enviado', 'Entregado'];

function armarBarraEstatus(estatusActual) {
  const indiceActual = PASOS_ESTATUS.indexOf(estatusActual);

  if (indiceActual === -1) {
    return `<p class="pedido-estatus-libre">${estatusActual}</p>`;
  }

  return `
    <div class="pedido-pasos">
      ${PASOS_ESTATUS.map((paso, index) => `
        <div class="pedido-paso ${index <= indiceActual ? 'completado' : ''} ${index === indiceActual ? 'actual' : ''}">
          <span class="pedido-paso-punto"></span>
          <span class="pedido-paso-texto">${paso}</span>
        </div>
      `).join('')}
    </div>
  `;
}

function armarAvisoDisponibilidad(pedido) {
  if (pedido.cancelada) return '';

  if (pedido.origen === 'espana') {
    return `
      <div class="pedido-disponibilidad">
        <p class="pedido-disponibilidad-titulo">Pedido bajo solicitud a España</p>
        <p>Su pedido será solicitado a nuestro proveedor en España. El tiempo estimado de entrega es de 30 a 40 días hábiles, sujeto a los procesos de envío y aduana.</p>
      </div>
    `;
  }

  if (pedido.origen === 'mexico') {
    return `
      <div class="pedido-disponibilidad">
        <p class="pedido-disponibilidad-titulo">Disponibilidad confirmada en México</p>
        <p>Contamos con disponibilidad de su pedido. El tiempo estimado de entrega es de 2 a 3 días hábiles.</p>
      </div>
    `;
  }

  return '';
}

function armarBloqueReembolso(pedido) {
  if (pedido.cancelada) return '';

  if (pedido.devolucion) {
    const estado = pedido.estatusDevolucion || 'Devolución solicitada';
    return `
      <div class="pedido-devolucion">
        <p class="pedido-devolucion-estatus">${estado}</p>
        ${pedido.razonDevolucion ? `<p class="pedido-devolucion-razon">Motivo: ${pedido.razonDevolucion}</p>` : ''}
      </div>
    `;
  }

  return `
    <div class="pedido-devolucion">
      <button type="button" class="btn-reembolso" data-reembolso-id="${pedido.idEnvio}">Reembolso</button>
    </div>
  `;
}

let pedidoReembolsoActual = null;

function abrirReembolso(idEnvio) {
  pedidoReembolsoActual = idEnvio;
  document.getElementById('reembolso-pedido-id').textContent = idEnvio;
  document.getElementById('reembolso-paso-confirmar').classList.remove('oculto');
  document.getElementById('reembolso-paso-razon').classList.add('oculto');
  document.getElementById('reembolso-error').classList.add('oculto');
  document.getElementById('reembolso-modal').classList.remove('oculto');
}

function cerrarReembolso() {
  pedidoReembolsoActual = null;
  const modal = document.getElementById('reembolso-modal');
  if (modal) modal.classList.add('oculto');
}

async function enviarReembolso(razon, botones) {
  const error = document.getElementById('reembolso-error');
  error.classList.add('oculto');
  botones.forEach(b => { b.disabled = true; });

  try {
    const idToken = await window.obtenerTokenSesion();

    const respuesta = await fetch(obtenerBaseApi() + '/api/pedidos', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`
      },
      body: JSON.stringify({ idEnvio: pedidoReembolsoActual, razon })
    });

    const datos = await respuesta.json().catch(() => ({}));

    if (!respuesta.ok) {
      throw new Error(datos.error || 'No se pudo registrar tu solicitud.');
    }

    cerrarReembolso();
    renderizarPedidos();
  } catch (e) {
    error.textContent = e.message;
    error.classList.remove('oculto');
    botones.forEach(b => { b.disabled = false; });
  }
}

(function configurarReembolso() {
  const iniciar = () => {
    const modal = document.getElementById('reembolso-modal');
    if (!modal) return;

    document.getElementById('cerrar-reembolso').addEventListener('click', cerrarReembolso);
    document.getElementById('reembolso-no').addEventListener('click', cerrarReembolso);
    modal.addEventListener('click', e => { if (e.target === modal) cerrarReembolso(); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape') cerrarReembolso(); });

    document.getElementById('reembolso-si').addEventListener('click', () => {
      document.getElementById('reembolso-paso-confirmar').classList.add('oculto');
      document.getElementById('reembolso-paso-razon').classList.remove('oculto');
    });

    const botonesRazon = [...modal.querySelectorAll('.reembolso-razon')];
    botonesRazon.forEach(boton => {
      boton.addEventListener('click', () => enviarReembolso(boton.dataset.razon, botonesRazon));
    });
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar);
  else iniciar();
})();

async function renderizarPedidos() {
  const contenedor = document.getElementById('cuenta-pedidos-lista');
  if (!contenedor || !window.usuarioActual) return;

  contenedor.className = '';
  contenedor.innerHTML = '<p class="cuenta-vacio-texto">Cargando tus pedidos...</p>';

  try {
    const idToken = await window.obtenerTokenSesion();

    const respuesta = await fetch(obtenerBaseApi() + '/api/pedidos', {
      headers: { Authorization: `Bearer ${idToken}` }
    });

    const pedidos = await respuesta.json();

    if (!respuesta.ok) {
      throw new Error(pedidos.message || pedidos.error || 'No se pudieron cargar tus pedidos.');
    }

    if (!pedidos.length) {
      contenedor.className = 'cuenta-vacio';
      contenedor.innerHTML = '<p>Aún no tienes pedidos.</p>';
      return;
    }

    contenedor.innerHTML = pedidos.map(pedido => `
      <div class="pedido-card">
        <div class="pedido-card-header">
          <p class="pedido-id">Pedido ${pedido.idEnvio}</p>
          ${pedido.fecha ? `<p class="pedido-fecha">${pedido.fecha}</p>` : ''}
        </div>

        ${pedido.cancelada ? '<p class="pedido-cancelado">Compra cancelada</p>' : armarBarraEstatus(pedido.estatus)}

        <div class="pedido-productos">
          ${pedido.productos.map(producto => `
            <p>${producto.nombre}${producto.talla ? ' - Talla ' + producto.talla : ''}${producto.color ? ' - ' + producto.color : ''}${producto.grip ? ' - ' + producto.grip : ''}${producto.belt ? ' - Hebilla ' + producto.belt : ''} × ${producto.cantidad}</p>
          `).join('')}
        </div>

        ${armarAvisoDisponibilidad(pedido)}

        <p class="pedido-direccion">
          Entrega: ${pedido.direccion.calle} ${pedido.direccion.numero}, ${pedido.direccion.colonia}, ${pedido.direccion.ciudad}, ${pedido.direccion.estado}, CP ${pedido.direccion.cp}
        </p>

        ${armarBloqueReembolso(pedido)}
      </div>
    `).join('');

    contenedor.querySelectorAll('[data-reembolso-id]').forEach(boton => {
      boton.addEventListener('click', () => abrirReembolso(boton.dataset.reembolsoId));
    });
  } catch (error) {
    console.error('No se pudieron cargar los pedidos:', error);
    contenedor.className = 'cuenta-vacio';
    contenedor.innerHTML = '<p>No se pudieron cargar tus pedidos. Intenta de nuevo más tarde.</p>';
  }
}

function mostrarAviso(titulo, texto, alCerrar) {
  const previo = document.getElementById('aviso-modal');
  if (previo) previo.remove();

  const modal = document.createElement('div');
  modal.id = 'aviso-modal';
  modal.className = 'politica-modal';
  modal.setAttribute('role', 'dialog');
  modal.setAttribute('aria-modal', 'true');
  modal.innerHTML = `
    <div class="politica-box aviso-box">
      <button class="cerrar-politica" type="button" aria-label="Cerrar">&times;</button>
      <h2></h2>
      <p></p>
      <button class="aviso-aceptar" type="button">Entendido</button>
    </div>
  `;
  modal.querySelector('h2').textContent = titulo;
  modal.querySelector('p').textContent = texto;

  const cerrar = () => {
    document.removeEventListener('keydown', alTeclear);
    modal.remove();
    if (typeof alCerrar === 'function') alCerrar();
  };
  const alTeclear = (e) => { if (e.key === 'Escape') cerrar(); };

  modal.querySelector('.cerrar-politica').addEventListener('click', cerrar);
  modal.querySelector('.aviso-aceptar').addEventListener('click', cerrar);
  modal.addEventListener('click', (e) => { if (e.target === modal) cerrar(); });
  document.addEventListener('keydown', alTeclear);

  document.body.appendChild(modal);
  modal.querySelector('.aviso-aceptar').focus();
}

function cuandoHayUsuario(funcion) {
  if (window.usuarioActual) {
    funcion();
    return;
  }

  let ejecutada = false;

  const ejecutar = () => {
    if (ejecutada) return;
    ejecutada = true;
    document.removeEventListener('usuario-actualizado', ejecutar);
    funcion();
  };

  document.addEventListener('usuario-actualizado', ejecutar);
  setTimeout(ejecutar, 4000);
}

async function confirmarLinkClipSiAplica() {
  const parametros = new URLSearchParams(window.location.search);
  const resultado = parametros.get('pago');

  if (resultado !== 'clip' && resultado !== 'clip_error') return;

  const idPago = sessionStorage.getItem('clip_payment_request_id');

  window.history.replaceState({}, document.title, window.location.origin + window.location.pathname);

  if (resultado === 'clip_error') {
    sessionStorage.removeItem('clip_payment_request_id');
    mostrarAviso('Pago no completado', 'No se completó el pago con Clip. No se hizo ningún cobro. Puedes intentar de nuevo.');
    return;
  }

  if (!idPago) return;

  try {
    const respuesta = await fetch(obtenerBaseApi() + '/api/confirmar-link-clip', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ paymentRequestId: idPago })
    });

    const datos = await respuesta.json();

    if (respuesta.ok && datos.ok) {
      sessionStorage.removeItem('clip_payment_request_id');
      registrarCompraMeta();

      cuandoHayUsuario(() => {
        carrito = [];
        guardarCarrito();
        actualizarContadorCarrito();
      });

      mostrarAviso('¡Gracias por tu compra!', 'Tu pedido ya quedó registrado y lo puedes ver en "Mi cuenta → Pedidos".');
      return;
    }

    console.warn('Respuesta de confirmar-link-clip:', respuesta.status, datos);

    if (datos && datos.detalle) {
      mostrarAviso('Pedido pendiente', 'Tu pago se cobró, pero no pudimos registrar el pedido: ' + datos.detalle);
      return;
    }

    mostrarAviso('Pago en revisión', 'Tu pago todavía no se confirma. Si elegiste pagar en efectivo, tu pedido se registrará solo en cuanto recibamos el pago. Si ya pagaste con tarjeta, revisa "Mi cuenta → Pedidos" en unos minutos.');
  } catch (error) {
    console.error('No se pudo confirmar el pago con Clip:', error);
  }
}

async function confirmarPedidoSiAplica() {
  const parametros = new URLSearchParams(window.location.search);

  if (parametros.get('pago') !== 'aprobado') return;

  const paymentId = parametros.get('payment_id') || parametros.get('collection_id');
  const orderId = parametros.get('token');

  if (!paymentId && !orderId) return;

  const cuerpo = paymentId
    ? { proveedor: 'mercadopago', paymentId }
    : { proveedor: 'paypal', orderId };

  try {
    const respuesta = await fetch(obtenerBaseApi() + '/api/confirmar-pedido', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(cuerpo)
    });

    const datos = await respuesta.json();

    if (respuesta.ok && datos.ok) {
      registrarCompraMeta();
      carrito = [];
      guardarCarrito();
      actualizarContadorCarrito();
      mostrarAviso('¡Gracias por tu compra!', 'Tu pedido ya quedó registrado y lo puedes ver en "Mi cuenta → Pedidos".');
    }
  } catch (error) {
    console.error('No se pudo confirmar el pedido:', error);
  } finally {
    const urlLimpia = window.location.origin + window.location.pathname;
    window.history.replaceState({}, document.title, urlLimpia);
  }
}

const CLIP_API_KEY = '03de9677-7a6d-4100-bd5a-9b25fe8f8ab0';

let clipTarjeta = null;

function obtenerTarjetaClip() {
  if (clipTarjeta) return clipTarjeta;
  if (!window.ClipSDK) return null;

  const clip = new window.ClipSDK(CLIP_API_KEY);
  clipTarjeta = clip.element.create('Card', { theme: 'light', locale: 'es' });
  clipTarjeta.mount('clip-card');

  return clipTarjeta;
}

function totalCheckout() {
  const productos = itemsCheckout.reduce(
    (suma, item) => suma + Number(item.precio) * Number(item.cantidad),
    0
  );

  return productos + (itemsCheckout.length ? costoEnvioPara(productos) : 0);
}

function actualizarBotonClip() {
  const boton = document.getElementById('btn-confirmar-pago-clip');
  if (!boton) return;

  boton.textContent = `Pagar ${dinero(totalCheckout())}`;
}

function configurarPagoClip() {
  const btnMostrar = document.getElementById('btn-mostrar-tarjeta-clip');
  const panel = document.getElementById('panel-tarjeta-clip');
  const btnPagar = document.getElementById('btn-confirmar-pago-clip');

  if (btnMostrar && panel) {
    btnMostrar.addEventListener('click', () => {
      panel.classList.toggle('oculto');

      if (!panel.classList.contains('oculto')) {
        actualizarBotonClip();
        obtenerTarjetaClip();
      }
    });
  }

  if (btnPagar) {
    btnPagar.addEventListener('click', pagarConTarjetaClip);
  }
}

function pagoClipExitoso() {
  registrarCompraMeta();
  carrito = [];
  guardarCarrito();
  actualizarContadorCarrito();

  mostrarAviso('¡Gracias por tu compra!', 'Tu pedido ya quedó registrado y lo puedes ver en "Mi cuenta → Pedidos".', () => {
    window.location.href = window.location.origin + window.location.pathname;
  });
}

async function pagarConTarjetaClip() {
  const mensaje = document.getElementById('checkout-mensaje');
  const boton = document.getElementById('btn-confirmar-pago-clip');

  if (!itemsCheckout.length) return;

  if (!window.usuarioActual) {
    pedirInicioSesion('Inicia sesión para pagar con tarjeta.');
    return;
  }

  const direccion = obtenerDireccionCheckout();

  if (!direccion) {
    if (mensaje) mensaje.textContent = (tipoEntrega === 'tienda' ? 'Completa tu nombre y teléfono antes de pagar.' : 'Completa tu dirección de entrega antes de pagar.');
    return;
  }

  if (mensaje) mensaje.textContent = '';
  if (boton) {
    boton.disabled = true;
    boton.textContent = 'Procesando...';
  }

  try {
    const tarjeta = obtenerTarjetaClip();

    if (!tarjeta) {
      throw new Error('No se pudo cargar el formulario de tarjeta. Recarga la página e intenta de nuevo.');
    }

    let token;

    try {
      token = await tarjeta.cardToken();
    } catch (error) {
      throw new Error((error && error.message) || 'Revisa los datos de tu tarjeta.');
    }

    let prevencion = null;

    try {
      prevencion = await tarjeta.preventionData();
    } catch (error) {
      prevencion = null;
    }

    const campoGuardar = document.getElementById('checkout-guardar-direccion');
    if (tipoEntrega === 'envio' && campoGuardar && campoGuardar.checked) {
      await guardarDireccionDesdeCheckout();
    }

    const idToken = await window.obtenerTokenSesion();

    const respuesta = await fetch(obtenerBaseApi() + '/api/pagar-con-clip', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`
      },
      body: JSON.stringify({
        token: token.id,
        productos: itemsCheckout,
        direccion,
        prevention_data: prevencion
      })
    });

    const datos = await respuesta.json();

    if (datos.requiere3ds) {
      await validar3dsClip(datos.url, datos.paymentId);
      return;
    }

    if (!respuesta.ok || !datos.ok) {
      throw new Error(datos.mensaje || datos.error || 'No se pudo procesar el pago.');
    }

    pagoClipExitoso();
  } catch (error) {
    console.error('No se pudo pagar con tarjeta:', error);
    if (mensaje) mensaje.textContent = error.message || 'No se pudo procesar el pago.';
  } finally {
    if (boton) boton.disabled = false;
    actualizarBotonClip();
  }
}

function validar3dsClip(url, paymentId) {
  return new Promise(resolver => {
    const mensaje = document.getElementById('checkout-mensaje');

    const contenedor = document.createElement('div');
    contenedor.className = 'clip-3ds-overlay';
    contenedor.innerHTML = `
      <button type="button" class="clip-3ds-cancelar">Cancelar</button>
      <iframe title="Validación del banco" src="${url}"></iframe>
    `;
    document.body.appendChild(contenedor);

    const origen = new URL(url).origin;

    function cerrar() {
      window.removeEventListener('message', alRecibirMensaje);
      contenedor.remove();
      resolver();
    }

    async function alRecibirMensaje(evento) {
      if (evento.origin !== origen) return;

      const idRetorno = evento.data && evento.data.paymentId;
      if (!idRetorno || idRetorno !== paymentId) return;

      window.removeEventListener('message', alRecibirMensaje);
      contenedor.remove();

      try {
        const idToken = await window.obtenerTokenSesion();

        const respuesta = await fetch(obtenerBaseApi() + '/api/confirmar-pago-clip', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${idToken}`
          },
          body: JSON.stringify({ paymentId: idRetorno })
        });

        const datos = await respuesta.json();

        if (respuesta.ok && datos.ok) {
          pagoClipExitoso();
        } else if (mensaje) {
          mensaje.textContent = datos.mensaje || 'No se pudo confirmar el pago.';
        }
      } catch (error) {
        console.error('No se pudo confirmar el pago con 3DS:', error);
        if (mensaje) mensaje.textContent = 'No se pudo confirmar el pago. Revisa "Mis pedidos" antes de intentar de nuevo.';
      }

      resolver();
    }

    window.addEventListener('message', alRecibirMensaje);

    contenedor.querySelector('.clip-3ds-cancelar').addEventListener('click', () => {
      if (mensaje) mensaje.textContent = 'Cancelaste la validación del banco. No se hizo ningún cobro.';
      cerrar();
    });
  });
}

const MERCADO_PAGO_PUBLIC_KEY = 'TU_LLAVE_PUBLICA_DE_MERCADO_PAGO';

let instanciaMP = null;
let camposTarjetaCuentaMontados = false;
let camposCvvCheckoutMontados = false;
let tarjetaSeleccionadaCheckoutId = null;

function obtenerInstanciaMP() {
  if (!instanciaMP && window.MercadoPago) {
    instanciaMP = new window.MercadoPago(MERCADO_PAGO_PUBLIC_KEY, { locale: 'es-MX' });
  }

  return instanciaMP;
}

function montarCamposTarjetaCuenta() {
  if (camposTarjetaCuentaMontados) return;

  const mp = obtenerInstanciaMP();
  if (!mp) return;

  mp.fields.create('cardNumber', { placeholder: '•••• •••• •••• ••••' }).mount('tarjeta-numero');
  mp.fields.create('expirationDate', { placeholder: 'MM/AA' }).mount('tarjeta-vencimiento');
  mp.fields.create('securityCode', { placeholder: 'CVV' }).mount('tarjeta-cvv');

  camposTarjetaCuentaMontados = true;
}

function configurarFormularioTarjeta() {
  const formTarjeta = document.getElementById('form-tarjeta');
  if (!formTarjeta) return;

  formTarjeta.addEventListener('submit', async evento => {
    evento.preventDefault();

    if (!window.usuarioActual) {
      pedirInicioSesion('Inicia sesión para guardar una tarjeta.');
      return;
    }

    const mensaje = document.getElementById('tarjeta-mensaje');
    const boton = document.getElementById('btn-guardar-tarjeta');
    const nombreInput = document.getElementById('tarjeta-nombre');

    if (mensaje) mensaje.textContent = '';
    if (boton) boton.disabled = true;

    try {
      const mp = obtenerInstanciaMP();
      if (!mp) throw new Error('No se pudo cargar Mercado Pago. Intenta de nuevo.');

      const token = await mp.fields.createCardToken({
        cardholderName: nombreInput ? nombreInput.value.trim() : ''
      });

      const idToken = await window.obtenerTokenSesion();

      const respuesta = await fetch(obtenerBaseApi() + '/api/tarjetas', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`
        },
        body: JSON.stringify({ token: token.id })
      });

      const datos = await respuesta.json();

      if (!respuesta.ok) {
        throw new Error(datos.message || datos.error || 'No se pudo guardar la tarjeta.');
      }

      formTarjeta.reset();
      if (mensaje) {
        mensaje.className = 'checkout-mensaje checkout-mensaje-ok';
        mensaje.textContent = 'Tarjeta guardada correctamente.';
      }

      renderizarTarjetasGuardadas();
    } catch (error) {
      console.error('No se pudo guardar la tarjeta:', error);
      if (mensaje) {
        mensaje.className = 'checkout-mensaje';
        mensaje.textContent = error.message || 'No se pudo guardar la tarjeta. Revisa los datos.';
      }
    } finally {
      if (boton) boton.disabled = false;
    }
  });
}

async function obtenerTarjetasGuardadas() {
  if (!window.usuarioActual) return [];

  const idToken = await window.obtenerTokenSesion();

  const respuesta = await fetch(obtenerBaseApi() + '/api/tarjetas', {
    headers: { Authorization: `Bearer ${idToken}` }
  });

  if (!respuesta.ok) return [];

  return respuesta.json();
}

async function renderizarTarjetasGuardadas() {
  const contenedor = document.getElementById('cuenta-tarjetas-lista');
  if (!contenedor) return;

  contenedor.innerHTML = '<p class="cuenta-vacio-texto">Cargando tarjetas...</p>';

  const tarjetas = await obtenerTarjetasGuardadas();

  if (!tarjetas.length) {
    contenedor.innerHTML = '<p class="cuenta-vacio-texto">Aún no tienes tarjetas guardadas.</p>';
    return;
  }

  contenedor.innerHTML = tarjetas.map(tarjeta => `
    <div class="direccion-card" data-id="${tarjeta.id}">
      <p><strong>${tarjeta.marca || 'Tarjeta'} terminada en ${tarjeta.ultimosDigitos}</strong></p>
      <p>Vence ${String(tarjeta.mesVencimiento).padStart(2, '0')}/${tarjeta.anioVencimiento}</p>
      ${tarjeta.titular ? `<p>${tarjeta.titular}</p>` : ''}
      <button type="button" class="btn-eliminar-direccion" data-id="${tarjeta.id}">Eliminar</button>
    </div>
  `).join('');

  contenedor.querySelectorAll('.btn-eliminar-direccion').forEach(boton => {
    boton.addEventListener('click', () => eliminarTarjetaGuardada(boton.dataset.id));
  });
}

async function eliminarTarjetaGuardada(id) {
  if (!window.usuarioActual) return;

  try {
    const idToken = await window.obtenerTokenSesion();

    await fetch(obtenerBaseApi() + '/api/tarjetas', {
      method: 'DELETE',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`
      },
      body: JSON.stringify({ cardId: id })
    });

    renderizarTarjetasGuardadas();
  } catch (error) {
    console.error('No se pudo eliminar la tarjeta:', error);
  }
}

function configurarPagoTarjetaGuardada() {
  const btnMostrar = document.getElementById('btn-mostrar-tarjetas-guardadas');
  const panel = document.getElementById('panel-tarjetas-guardadas');
  const btnConfirmar = document.getElementById('btn-confirmar-pago-tarjeta');

  if (btnMostrar && panel) {
    btnMostrar.addEventListener('click', async () => {
      if (!window.usuarioActual) {
        pedirInicioSesion('Inicia sesión para pagar con una tarjeta guardada.');
        return;
      }

      panel.classList.toggle('oculto');

      if (!panel.classList.contains('oculto')) {
        await cargarTarjetasCheckout();
      }
    });
  }

  if (btnConfirmar) {
    btnConfirmar.addEventListener('click', confirmarPagoTarjetaGuardada);
  }
}

async function cargarTarjetasCheckout() {
  const lista = document.getElementById('checkout-tarjetas-lista');
  if (!lista) return;

  lista.innerHTML = '<p class="cuenta-vacio-texto">Cargando tus tarjetas...</p>';

  const tarjetas = await obtenerTarjetasGuardadas();

  if (!tarjetas.length) {
    lista.innerHTML = '<p class="cuenta-vacio-texto">No tienes tarjetas guardadas. Agrega una desde "Mi cuenta".</p>';
    return;
  }

  lista.innerHTML = tarjetas.map(tarjeta => `
    <button type="button" class="checkout-tarjeta-opcion" data-id="${tarjeta.id}">
      ${tarjeta.marca || 'Tarjeta'} •••• ${tarjeta.ultimosDigitos} — vence ${String(tarjeta.mesVencimiento).padStart(2, '0')}/${tarjeta.anioVencimiento}
    </button>
  `).join('');

  lista.querySelectorAll('.checkout-tarjeta-opcion').forEach(boton => {
    boton.addEventListener('click', () => {
      lista.querySelectorAll('.checkout-tarjeta-opcion').forEach(item => item.classList.remove('selected'));
      boton.classList.add('selected');
      tarjetaSeleccionadaCheckoutId = boton.dataset.id;

      const bloqueCvv = document.getElementById('checkout-cvv-bloque');
      if (bloqueCvv) bloqueCvv.classList.remove('oculto');

      if (!camposCvvCheckoutMontados) {
        const mp = obtenerInstanciaMP();
        if (mp) {
          mp.fields.create('securityCode', { placeholder: 'CVV' }).mount('checkout-cvv');
          camposCvvCheckoutMontados = true;
        }
      }
    });
  });
}

async function confirmarPagoTarjetaGuardada() {
  const mensaje = document.getElementById('checkout-mensaje');
  const boton = document.getElementById('btn-confirmar-pago-tarjeta');

  if (!tarjetaSeleccionadaCheckoutId) {
    if (mensaje) mensaje.textContent = 'Selecciona una tarjeta.';
    return;
  }

  const direccion = obtenerDireccionCheckout();

  if (!direccion) {
    if (mensaje) mensaje.textContent = (tipoEntrega === 'tienda' ? 'Completa tu nombre y teléfono antes de pagar.' : 'Completa tu dirección de entrega antes de pagar.');
    return;
  }

  if (boton) boton.disabled = true;
  if (mensaje) mensaje.textContent = '';

  const campoGuardar = document.getElementById('checkout-guardar-direccion');
  if (tipoEntrega === 'envio' && campoGuardar && campoGuardar.checked) {
    await guardarDireccionDesdeCheckout();
  }

  try {
    const mp = obtenerInstanciaMP();
    if (!mp) throw new Error('No se pudo cargar Mercado Pago.');

    const token = await mp.fields.createCardToken({ cardId: tarjetaSeleccionadaCheckoutId });
    const idToken = await window.obtenerTokenSesion();

    const respuesta = await fetch(obtenerBaseApi() + '/api/pagar-con-tarjeta', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`
      },
      body: JSON.stringify({ token: token.id, productos: itemsCheckout, direccion })
    });

    const datos = await respuesta.json();

    if (!respuesta.ok || datos.ok === false) {
      throw new Error(datos.mensaje || datos.message || datos.error || 'No se pudo procesar el pago.');
    }

    carrito = [];
    guardarCarrito();
    actualizarContadorCarrito();

    window.location.href = `${window.location.origin}${window.location.pathname}?pago=aprobado`;
  } catch (error) {
    console.error('No se pudo pagar con la tarjeta guardada:', error);
    if (mensaje) mensaje.textContent = error.message || 'No se pudo procesar el pago.';
  } finally {
    if (boton) boton.disabled = false;
  }
}

function configurarCuenta() {
  document.querySelectorAll('.cuenta-tab').forEach(tab => {
    tab.addEventListener('click', () => activarSeccionCuenta(tab.dataset.tab));
  });

  const formDireccion = document.getElementById('form-direccion');

  if (formDireccion) {
    formDireccion.addEventListener('submit', event => {
      event.preventDefault();
      guardarNuevaDireccion();
      formDireccion.reset();

      const estadoTexto = document.getElementById('dir-cp-estado');
      if (estadoTexto) estadoTexto.textContent = '';
    });
  }

  activarSugerenciasCp({ cp: 'dir-cp', colonia: 'dir-colonia', ciudad: 'dir-ciudad', estado: 'dir-estado', texto: 'dir-cp-estado', calle: 'dir-calle' });

  const inputCp = document.getElementById('dir-cp');

  if (inputCp) {
    inputCp.addEventListener('input', () => {
      inputCp.value = inputCp.value.replace(/\D/g, '').slice(0, 5);

      if (inputCp.value.length === 5) {
        buscarDatosPorCP();
      }
    });
  }

  document.addEventListener('abrir-mi-cuenta', () => mostrarCuenta());

  document.addEventListener('usuario-actualizado', () => {
    if (window.usuarioActual) {
      renderizarInformacionCuenta();
    } else if (vistaCuenta && !vistaCuenta.classList.contains('oculto')) {
      mostrarInicio();
    }
  });
}

function renderizarInformacionCuenta() {
  const usuario = window.usuarioActual;
  if (!usuario) return;

  const infoNombre = document.getElementById('cuenta-info-nombre');
  const infoCorreo = document.getElementById('cuenta-info-correo');

  if (infoNombre) infoNombre.textContent = usuario.displayName || 'Sin nombre registrado';
  if (infoCorreo) infoCorreo.textContent = usuario.email || '-';
}

async function buscarDatosPorCP() {
  const inputCp = document.getElementById('dir-cp');
  const estadoTexto = document.getElementById('dir-cp-estado');
  const cp = inputCp ? inputCp.value.trim() : '';

  if (cp.length !== 5) return;

  try {
    const respuesta = await fetch(`https://postali.app/api/v1/mx/cp/${cp}`);

    if (!respuesta.ok) {
      throw new Error('CP no encontrado');
    }

    const datos = await respuesta.json();

    const inputCiudad = document.getElementById('dir-ciudad');
    const inputEstado = document.getElementById('dir-estado');
    const listaColonias = document.getElementById('dir-colonias-lista');

    if (inputCiudad) inputCiudad.value = datos.municipio || '';
    if (inputEstado) inputEstado.value = datos.estado || '';

    if (listaColonias) {
      listaColonias.innerHTML = (datos.asentamientos || [])
        .map(asentamiento => `<option value="${asentamiento.nombre}"></option>`)
        .join('');
    }

    if (estadoTexto) {
      estadoTexto.textContent = datos.municipio ? `${datos.municipio}, ${datos.estado}` : '';
    }
  } catch (error) {
    if (estadoTexto) estadoTexto.textContent = 'No se encontró ese código postal.';
    console.error('Error consultando el codigo postal:', error);
  }
}

async function obtenerDirecciones() {
  if (!window.usuarioActual || typeof window.obtenerDireccionesFirestore !== 'function') return [];

  try {
    return await window.obtenerDireccionesFirestore();
  } catch (error) {
    console.error('No se pudieron cargar las direcciones:', error);
    return [];
  }
}

async function guardarNuevaDireccion() {
  if (!window.usuarioActual || typeof window.guardarDireccionFirestore !== 'function') return;

  const nombrePila = document.getElementById('dir-nombre').value.trim();
  const apellidos = document.getElementById('dir-apellidos').value.trim();

  const direccion = {
    nombre: [nombrePila, apellidos].filter(Boolean).join(' '),
    nombrePila,
    apellidos,
    calle: document.getElementById('dir-calle').value.trim(),
    numero: document.getElementById('dir-numero').value.trim(),
    colonia: document.getElementById('dir-colonia').value.trim(),
    ciudad: document.getElementById('dir-ciudad').value.trim(),
    estado: document.getElementById('dir-estado').value.trim(),
    cp: document.getElementById('dir-cp').value.trim(),
    telefono: document.getElementById('dir-telefono').value.trim(),
    referencia: document.getElementById('dir-referencia').value.trim()
  };

  try {
    await window.guardarDireccionFirestore(direccion);
    await renderizarDirecciones();
  } catch (error) {
    console.error('No se pudo guardar la direccion:', error);
    mostrarAviso('No se pudo guardar', 'No se pudo guardar la dirección. Intenta de nuevo.');
  }
}

async function eliminarDireccion(id) {
  if (!window.usuarioActual || typeof window.eliminarDireccionFirestore !== 'function') return;

  try {
    await window.eliminarDireccionFirestore(id);
    await renderizarDirecciones();
  } catch (error) {
    console.error('No se pudo eliminar la direccion:', error);
  }
}

async function renderizarDirecciones() {
  const contenedor = document.getElementById('cuenta-direcciones-lista');
  if (!contenedor) return;

  contenedor.innerHTML = '<p class="cuenta-vacio-texto">Cargando direcciones...</p>';

  const direcciones = await obtenerDirecciones();

  if (direcciones.length === 0) {
    contenedor.innerHTML = '<p class="cuenta-vacio-texto">Aún no tienes direcciones guardadas.</p>';
    return;
  }

  contenedor.innerHTML = direcciones.map(dir => `
    <div class="direccion-card" data-id="${dir.id}">
      <p><strong>${dir.nombre}</strong></p>
      <p>${dir.calle}${dir.numero ? ' ' + dir.numero : ''}${dir.colonia ? ', ' + dir.colonia : ''}</p>
      <p>${dir.ciudad}, ${dir.estado}, CP ${dir.cp}</p>
      ${dir.telefono ? `<p>Tel: ${dir.telefono}</p>` : ''}
      <button type="button" class="btn-eliminar-direccion" data-id="${dir.id}">Eliminar</button>
    </div>
  `).join('');

  contenedor.querySelectorAll('.btn-eliminar-direccion').forEach(boton => {
    boton.addEventListener('click', () => {
      eliminarDireccion(boton.dataset.id);
    });
  });
}

function dinero(valor) {
  return '$' + Number(valor || 0).toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function renderizarCarrito() {
  if (!carritoContenido || !carritoTotal) return;

  const subC = document.getElementById('carrito-subtotal');
  const envC = document.getElementById('carrito-envio');
  const resumen = document.getElementById('carrito-resumen');

  carritoContenido.innerHTML = '';

  if (carrito.length === 0) {
    carritoContenido.innerHTML = `
      <div class="carrito-vacio">
        <p class="carrito-vacio-titulo">Tu carrito está vacío</p>
        <p>Cuando agregues productos, aparecerán aquí.</p>
        <button type="button" class="carrito-seguir carrito-vacio-boton" id="btn-carrito-vacio-inicio">Ir a la tienda</button>
      </div>
    `;

    const irInicio = document.getElementById('btn-carrito-vacio-inicio');
    if (irInicio) irInicio.addEventListener('click', () => mostrarInicio());

    if (resumen) resumen.classList.add('oculto');
    carritoTotal.textContent = dinero(0);
    if (subC) subC.textContent = dinero(0);
    if (envC) envC.textContent = dinero(0);
    return;
  }

  if (resumen) resumen.classList.remove('oculto');

  let total = 0;

  carrito.forEach((item, indice) => {
    const subtotal = item.precio * item.cantidad;
    total += subtotal;

    const detalles = [
      item.color || 'Color único',
      item.talla ? 'Talla ' + item.talla : '',
      item.grip ? 'Grip ' + item.grip : '',
      item.belt ? 'Hebilla ' + item.belt : ''
    ].filter(Boolean).join(' · ');

    const tarjeta = document.createElement('article');
    tarjeta.classList.add('carrito-item');

    tarjeta.innerHTML = `
      <img class="carrito-item-img" src="${item.imagen}" alt="${item.nombre}">

      <div class="carrito-item-info">
        <h3>${item.nombre}</h3>
        <p class="carrito-item-detalle">${detalles}</p>
        ${etiquetaEntrega(item)}
        <p class="carrito-item-precio">${dinero(item.precio)} c/u</p>

        <div class="carrito-cantidad" aria-label="Cantidad">
          <button type="button" class="carrito-cantidad-btn" data-accion="menos" data-indice="${indice}" aria-label="Quitar una pieza"${item.cantidad <= 1 ? ' disabled' : ''}>−</button>
          <span>${item.cantidad}</span>
          <button type="button" class="carrito-cantidad-btn" data-accion="mas" data-indice="${indice}" aria-label="Agregar una pieza">+</button>
        </div>
      </div>

      <div class="carrito-item-lado">
        <strong class="carrito-item-subtotal">${dinero(subtotal)}</strong>
        <button type="button" class="carrito-quitar" data-accion="quitar" data-indice="${indice}">Eliminar</button>
      </div>
    `;

    carritoContenido.appendChild(tarjeta);
  });

  const hayEspecial = carrito.some(i => clasificarEntrega(i) === 'especial');
  const hayInmediata = carrito.some(i => clasificarEntrega(i) === 'inmediata');
  if (hayEspecial) {
    const aviso = document.createElement('p');
    aviso.className = 'carrito-aviso-entrega';
    aviso.textContent = hayInmediata
      ? 'Tu carrito incluye productos de entrega inmediata y pedidos especiales desde España. Te confirmamos por WhatsApp cómo se enviará tu pedido.'
      : 'Tu carrito incluye pedidos especiales desde España. Te confirmamos por WhatsApp el tiempo exacto de entrega.';
    carritoContenido.appendChild(aviso);
  }

  if (subC) subC.textContent = dinero(total);
  if (envC) envC.textContent = 'Se calcula al pagar';

  carritoTotal.textContent = dinero(total);

  carritoContenido.querySelectorAll('[data-accion]').forEach(boton => {
    boton.addEventListener('click', () => {
      const indice = Number(boton.dataset.indice);
      const item = carrito[indice];
      if (!item) return;

      if (boton.dataset.accion === 'mas') {
        item.cantidad = Math.min(Number(item.cantidad) + 1, 20);
      } else if (boton.dataset.accion === 'menos') {
        item.cantidad = Math.max(Number(item.cantidad) - 1, 1);
      } else {
        carrito.splice(indice, 1);
      }

      guardarCarrito();
      actualizarContadorCarrito();
      renderizarCarrito();
    });
  });
}

function guardarCarrito() {
  const clave = claveCarritoUsuario();
  if (!clave) return;

  localStorage.setItem(clave, JSON.stringify(carrito));
}

function actualizarContadorCarrito() {
  const totalItems = carrito.reduce((total, item) => total + item.cantidad, 0);

  if (cartCount) {
    cartCount.textContent = totalItems;
  }
}

function obtenerLista(valor) {
  if (!valor) return [];

  return String(valor)
    .split(',')
    .map(item => item.trim())
    .filter(Boolean);
}

function renderizarTallas(tallasTexto, conservar) {
  const sizeGrid = document.querySelector('.size-grid');
  if (!sizeGrid) return;

  const tallas = obtenerLista(tallasTexto);
  const bloqueTalla = sizeGrid.closest('.detalle-opcion');
  if (bloqueTalla) bloqueTalla.classList.toggle('oculto', tallas.length === 1 && /^(talla\s+)?(u|ú)nica$|^unitalla$/i.test(String(tallas[0]).trim()));

  sizeGrid.innerHTML = '';

  if (tallas.length === 0) {
    sizeGrid.innerHTML = '<p class="mensaje-vacio">Sin tallas disponibles.</p>';
    tallaSeleccionada = '';
    return;
  }

  const sinVariantes = productoActual && !(productoActual.variantes || []).length && productoActual.tallas === tallasTexto;
  const actual = varianteActual && varianteActual.tallas === tallasTexto
    ? varianteActual
    : (sinVariantes ? productoActual : null);
  const agotadas = actual && actual.mxVariantes
    ? tallasAgotadasEn(actual.mxVariantes, tallasTexto, gripSeleccionado, hebillaSeleccionada)
    : [];
  const previa = conservar ? tallas.findIndex(t => t === tallaSeleccionada && !agotadas.includes(t)) : -1;
  const primeraLibre = previa >= 0 ? previa : tallas.findIndex(t => !agotadas.includes(t));
  const indiceInicial = primeraLibre >= 0 ? primeraLibre : 0;

  tallaSeleccionada = tallas[indiceInicial];

  if (actual) {
    const bloquear = Number(actual.stock) <= 0 || tallas.every(t => agotadas.includes(t));
    if (btnAgregarCarrito) {
      btnAgregarCarrito.disabled = bloquear;
      btnAgregarCarrito.textContent = bloquear ? 'Agotado' : 'Agregar al carrito';
    }
    if (btnComprarAhora) {
      btnComprarAhora.disabled = bloquear;
      btnComprarAhora.textContent = bloquear ? 'Agotado' : 'Comprar';
    }
  }

  tallas.forEach((talla, index) => {
    const boton = document.createElement('button');
    boton.textContent = talla;

    if (agotadas.includes(talla)) {
      boton.classList.add('talla-agotada');
      boton.disabled = true;
      boton.title = 'Agotado';
    }

    if (index === indiceInicial) {
      boton.classList.add('selected');
    }

    boton.addEventListener('click', () => {
      tallaSeleccionada = talla;

      document.querySelectorAll('.size-grid button').forEach(btn => {
        btn.classList.remove('selected');
      });

      boton.classList.add('selected');
      actualizarUrlProducto(true);
      actualizarEntregaProducto();
    });

    sizeGrid.appendChild(boton);
  });

  actualizarEntregaProducto();
}

function esMantilla(product) {
  const texto = [product.nombre, product.name, product.subcategoria].filter(Boolean).join(' ');
  return /saddle\s*pad|mantilla/i.test(texto);
}

function cargarVisorCaballo() {
  if (window.abrirVisorMantilla) return Promise.resolve();

  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = '/mantilla-caballo.js';
    script.onload = resolve;
    script.onerror = reject;
    document.head.appendChild(script);
  });
}

function prepararBotonCaballo(product) {
  const anterior = document.getElementById('btn-ver-caballo');
  if (anterior) anterior.remove();

  if (!btnComprarAhora || !esMantilla(product)) return;

  const boton = document.createElement('button');
  boton.type = 'button';
  boton.id = 'btn-ver-caballo';
  boton.className = 'ver-caballo-btn';
  boton.textContent = 'Ver en mi caballo';

  boton.addEventListener('click', async () => {
    try {
      await cargarVisorCaballo();
    } catch (error) {
      return;
    }

    window.abrirVisorMantilla({
      nombre: product.name || product.nombre,
      variantes: product.variantes || [],
      colorActual: varianteActual ? varianteActual.color : '',
      imagen: varianteActual ? varianteActual.image_url : product.image_url
    });
  });

  btnComprarAhora.after(boton);
}

function asegurarBloqueHebilla() {
  let opcion = document.querySelector('.belt-opcion');
  if (opcion) return opcion;

  const gripOpcion = document.querySelector('.grip-opcion');
  if (!gripOpcion) return null;

  opcion = document.createElement('div');
  opcion.className = 'detalle-opcion belt-opcion oculto';
  opcion.innerHTML = '<p>Hebilla</p><div class="belt-grid"></div>';
  gripOpcion.after(opcion);
  return opcion;
}

function renderizarHebilla(beltTexto, variante, conservar) {
  const opcion = asegurarBloqueHebilla();
  if (!opcion) return;

  const grid = opcion.querySelector('.belt-grid');
  let opciones = obtenerLista(beltTexto);

  if (variante && variante.mxVariantes) {
    const existentes = opciones.filter(hebilla => variante.mxVariantes.some(v => v.o.some(o => claveTitulo(o) === claveTitulo(hebilla))));
    if (existentes.length) opciones = existentes;
  }

  const previa = conservar && opciones.includes(hebillaSeleccionada) ? hebillaSeleccionada : '';

  grid.innerHTML = '';
  hebillaSeleccionada = '';

  if (opciones.length === 0) {
    opcion.classList.add('oculto');
    return;
  }

  opcion.classList.remove('oculto');
  hebillaSeleccionada = previa || opciones[0];

  opciones.forEach(hebilla => {
    const boton = document.createElement('button');
    boton.type = 'button';
    boton.textContent = hebilla;

    if (hebilla === hebillaSeleccionada) {
      boton.classList.add('selected');
    }

    boton.addEventListener('click', () => {
      hebillaSeleccionada = hebilla;

      grid.querySelectorAll('button').forEach(btn => {
        btn.classList.remove('selected');
      });

      boton.classList.add('selected');

      const fuenteTallas = varianteActual || (productoActual && !(productoActual.variantes || []).length ? productoActual : null);
      if (fuenteTallas && fuenteTallas.tallas) renderizarTallas(fuenteTallas.tallas, true);
      actualizarEntregaProducto();
    });

    grid.appendChild(boton);
  });
}

function renderizarGrip(gripTexto, variante, conservar) {
  const gripGrid = document.querySelector('.grip-grid');
  const gripOpcion = document.querySelector('.grip-opcion');
  if (!gripGrid || !gripOpcion) return;

  let opciones = obtenerLista(gripTexto);

  if (variante && variante.mxVariantes) {
    const existentes = opciones.filter(grip => variante.mxVariantes.some(v => v.o.some(o => claveTitulo(o) === claveTitulo(grip))));
    if (existentes.length) opciones = existentes;
  }

  const previo = conservar && opciones.includes(gripSeleccionado) ? gripSeleccionado : '';

  gripGrid.innerHTML = '';
  gripSeleccionado = '';

  if (opciones.length === 0) {
    gripOpcion.classList.add('oculto');
    return;
  }

  gripOpcion.classList.remove('oculto');
  gripSeleccionado = previo || opciones[0];

  opciones.forEach((grip, index) => {
    const boton = document.createElement('button');
    boton.type = 'button';
    boton.textContent = grip;

    if (grip === gripSeleccionado) {
      boton.classList.add('selected');
    }

    boton.addEventListener('click', () => {
      gripSeleccionado = grip;

      document.querySelectorAll('.grip-grid button').forEach(btn => {
        btn.classList.remove('selected');
      });

      boton.classList.add('selected');

      if (varianteActual && varianteActual.tallas) renderizarTallas(varianteActual.tallas, true);
      actualizarEntregaProducto();
    });

    gripGrid.appendChild(boton);
  });
}
function conImagen(item, src) {
  Object.defineProperty(item, 'imagen', { value: src || '', enumerable: false, writable: true });
  return item;
}

function armarProductoParaPagar() {
  const tallaSeleccionada = document.querySelector('.size-grid button.selected');
  const gripSeleccionadoBoton = document.querySelector('.grip-grid button.selected');
  const hebillaSeleccionadaBoton = document.querySelector('.belt-grid button.selected');

  return conImagen({
    nombre: productoActual.name || productoActual.nombre || 'Producto',
    precio: varianteActual
      ? Number(varianteActual.precio || varianteActual.price)
      : Number(productoActual.price || productoActual.precio),
    cantidad: Math.max(1, Number(cantidadProducto) || 1),
    talla: tallaSeleccionada ? tallaSeleccionada.textContent.trim() : '',
    grip: gripSeleccionadoBoton ? gripSeleccionadoBoton.textContent.trim() : '',
    belt: hebillaSeleccionadaBoton ? hebillaSeleccionadaBoton.textContent.trim() : '',
    color: varianteActual ? varianteActual.color : 'Único'
  }, (document.getElementById('detalle-imagen') || {}).src);
}

if (btnComprarAhora) {
  btnComprarAhora.addEventListener('click', () => {
    if (!productoActual) return;
    mostrarCheckout([armarProductoParaPagar()]);
  });
}

if (btnFinalizarCompra) {
  btnFinalizarCompra.addEventListener('click', () => {
    if (!carrito.length) return;

    const itemsCarrito = carrito.map(item => conImagen({
      nombre: item.nombre,
      precio: Number(item.precio),
      cantidad: item.cantidad,
      talla: item.talla && item.talla !== 'Sin talla' ? item.talla : '',
      color: item.color,
      grip: item.grip || '',
      belt: item.belt || ''
    }, item.imagen));

    mostrarCheckout(itemsCarrito);
  });
}

if (btnPagarMercadoPago) {
  btnPagarMercadoPago.addEventListener('click', () => {
    procesarPagoCheckout('mercadopago');
  });
}

function irA(url) {
  window.location.href = url;
}

async function pagarConClip() {
  const mensaje = document.getElementById('checkout-mensaje');
  const boton = document.getElementById('btn-pagar-clip');

  if (!itemsCheckout.length) return;

  if (!window.usuarioActual) {
    pedirInicioSesion('Inicia sesión para pagar con Clip.');
    return;
  }

  const direccion = obtenerDireccionCheckout();

  if (!direccion) {
    if (mensaje) mensaje.textContent = (tipoEntrega === 'tienda' ? 'Completa tu nombre y teléfono antes de pagar.' : 'Completa tu dirección de entrega antes de pagar.');
    return;
  }

  if (mensaje) mensaje.textContent = '';

  const textoOriginal = boton ? boton.innerHTML : '';

  if (boton) {
    boton.disabled = true;
    boton.textContent = 'Abriendo Clip...';
  }

  try {
    const campoGuardar = document.getElementById('checkout-guardar-direccion');
    if (tipoEntrega === 'envio' && campoGuardar && campoGuardar.checked) {
      await guardarDireccionDesdeCheckout();
    }

    guardarCompraMeta();

    const idToken = await window.obtenerTokenSesion();

    const respuesta = await fetch(obtenerBaseApi() + '/api/crear-link-clip', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`
      },
      body: JSON.stringify({
        productos: itemsCheckout,
        direccion,
        tipoEntrega,
        urlRetorno: window.location.origin + window.location.pathname
      })
    });

    const datos = await respuesta.json();

    if (!respuesta.ok || !datos.ok) {
      throw new Error(datos.mensaje || 'No se pudo generar el link de pago.');
    }

    sessionStorage.setItem('clip_payment_request_id', datos.paymentRequestId);

    irA(datos.url);
  } catch (error) {
    console.error('No se pudo pagar con Clip:', error);
    if (mensaje) mensaje.textContent = error.message || 'No se pudo abrir Clip.';

    if (boton) {
      boton.disabled = false;
      boton.innerHTML = textoOriginal;
    }
  }
}

if (btnPagarClip) {
  btnPagarClip.addEventListener('click', pagarConClip);
}

const contenidoOriginalBtnClip = btnPagarClip ? btnPagarClip.innerHTML : '';

function restaurarBotonesDePago() {
  if (btnPagarClip) {
    btnPagarClip.disabled = false;
    btnPagarClip.innerHTML = contenidoOriginalBtnClip;
  }

  if (btnPagarPaypal) btnPagarPaypal.disabled = false;

  const btnStripe = document.getElementById('btn-tarjeta-stripe');
  if (btnStripe) btnStripe.disabled = false;
}

window.addEventListener('pageshow', evento => {
  if (evento.persisted) restaurarBotonesDePago();
});

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') restaurarBotonesDePago();
});

if (btnPagarPaypal) {
  btnPagarPaypal.addEventListener('click', () => {
    procesarPagoCheckout('paypal');
  });
}
function obtenerPrecio(producto) {
  return Number(producto.precio || producto.price || 0);
}

function obtenerCategoria(producto) {
  return producto.categoria || producto['categorÃ­a'] || '';
}

function claveColor(color) {
  return String(color || '').trim().toLowerCase();
}

function esColorUnico(color) {
  return ['', 'color unico', 'color único', 'unico', 'único', 'sin color'].includes(claveColor(color));
}

function coloresDeProducto(producto) {
  return (producto.variantes || [])
    .map(variante => claveColor(variante.color))
    .filter(color => color && !esColorUnico(color));
}

function obtenerSubcategoria(producto) {
  return producto.subcategoria || producto['subcategorÃ­a'] || '';
}

function resetearFiltros() {
  filtrosActivos = {
    subcategorias: [],
    colores: [],
    precioMin: '',
    precioMax: '',
    orden: 'default'
  };
}

function configurarPanelFiltros() {
  if (!btnToggleFiltros || !filtrosPanel) return;

  btnToggleFiltros.addEventListener('click', () => {
    const abierto = !filtrosPanel.classList.contains('open');
    if (abierto) {
      abrirFiltros();
    } else {
      cerrarFiltros();
    }
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') cerrarFiltros();
  });

  document.addEventListener('click', (event) => {
    if (!filtrosPanel.classList.contains('open')) return;
    if (filtrosPanel.contains(event.target) || btnToggleFiltros.contains(event.target)) return;
    cerrarFiltros();
  });
}

function abrirFiltros() {
  if (!btnToggleFiltros || !filtrosPanel) return;
  filtrosPanel.classList.add('open');
  btnToggleFiltros.classList.add('is-open');
  btnToggleFiltros.setAttribute('aria-expanded', 'true');
}

function cerrarFiltros() {
  if (!btnToggleFiltros || !filtrosPanel) return;
  filtrosPanel.classList.remove('open');
  btnToggleFiltros.classList.remove('is-open');
  btnToggleFiltros.setAttribute('aria-expanded', 'false');
}
function renderizarFiltros(lista) {
  const panel = document.getElementById('filtros-panel');
  if (!panel) return;

  const subcategorias = [...new Set(
    lista
      .map(producto => obtenerSubcategoria(producto))
      .filter(Boolean)
  )];

  const nombresColor = new Map();
  lista.forEach(producto => {
    (producto.variantes || []).forEach(variante => {
      const clave = claveColor(variante.color);
      if (clave && !esColorUnico(clave) && !nombresColor.has(clave)) {
        nombresColor.set(clave, String(variante.color).trim());
      }
    });
  });
  const colores = [...nombresColor.entries()].sort((a, b) => a[1].localeCompare(b[1], 'es'));

  panel.innerHTML = `
    <div class="filtros-head">
      <h3>Filtrar</h3>
      <button class="cerrar-filtros" type="button" aria-label="Cerrar filtros">×</button>
    </div>

    <div class="filtro-grupo">
      <h4>Subcategoría</h4>
      ${subcategorias.map(subcategoria => `
        <label class="filtro-opcion">
          <input type="checkbox" value="${subcategoria}" class="filtro-subcategoria">
          <span>${subcategoria}</span>
        </label>
      `).join('')}
    </div>

    ${colores.length ? `
    <div class="filtro-grupo">
      <h4>Color</h4>
      <div class="filtro-colores">
        ${colores.map(([clave, nombre]) => `
          <label class="filtro-color">
            <input type="checkbox" value="${clave}" class="filtro-color-input"${filtrosActivos.colores.includes(clave) ? ' checked' : ''}>
            <span>${nombre}</span>
          </label>
        `).join('')}
      </div>
    </div>` : ''}

    <div class="filtro-grupo">
      <h4>Precio</h4>
      <div class="precio-inputs">
        <input type="number" id="precio-min" placeholder="Min">
        <input type="number" id="precio-max" placeholder="Máx">
      </div>
    </div>

    <div class="filtro-grupo">
      <h4>Ordenar</h4>
      <select id="orden-productos" class="filtro-select">
        <option value="default">Recomendados</option>
        <option value="precio-menor">Precio menor</option>
        <option value="precio-mayor">Precio mayor</option>
        <option value="nombre">Nombre A-Z</option>
      </select>
    </div>

    <button class="btn-limpiar-filtros" id="limpiar-filtros">
      Limpiar filtros
    </button>
  `;

  const btnCerrar = panel.querySelector('.cerrar-filtros');
  if (btnCerrar) btnCerrar.addEventListener('click', cerrarFiltros);

  panel.querySelectorAll('.filtro-subcategoria').forEach(input => {
    input.addEventListener('change', actualizarVistaConFiltros);
  });

  panel.querySelectorAll('.filtro-color-input').forEach(input => {
    input.addEventListener('change', actualizarVistaConFiltros);
  });

  panel.querySelector('#precio-min').addEventListener('input', actualizarVistaConFiltros);
  panel.querySelector('#precio-max').addEventListener('input', actualizarVistaConFiltros);
  panel.querySelector('#orden-productos').addEventListener('change', actualizarVistaConFiltros);

  panel.querySelector('#limpiar-filtros').addEventListener('click', () => {
    resetearFiltros();
    renderizarFiltros(productosColeccionActual);
    mostrarProductos(productosColeccionActual);
  });
}

function aplicarFiltrosColeccion() {
  const panel = document.getElementById('filtros-panel');

  if (panel) {
    filtrosActivos.subcategorias = [...panel.querySelectorAll('.filtro-subcategoria:checked')]
      .map(input => input.value);

    filtrosActivos.colores = [...panel.querySelectorAll('.filtro-color-input:checked')]
      .map(input => input.value);

    filtrosActivos.precioMin = panel.querySelector('#precio-min')?.value || '';
    filtrosActivos.precioMax = panel.querySelector('#precio-max')?.value || '';
    filtrosActivos.orden = panel.querySelector('#orden-productos')?.value || 'default';
  }

  let resultado = [...productosColeccionActual];

  if (filtrosActivos.subcategorias.length > 0) {
    resultado = resultado.filter(producto =>
      filtrosActivos.subcategorias.includes(obtenerSubcategoria(producto))
    );
  }

  if (filtrosActivos.colores.length > 0) {
    resultado = resultado.filter(producto =>
      coloresDeProducto(producto).some(color => filtrosActivos.colores.includes(color))
    );
  }

  if (filtrosActivos.precioMin !== '') {
    resultado = resultado.filter(producto =>
      obtenerPrecio(producto) >= Number(filtrosActivos.precioMin)
    );
  }

  if (filtrosActivos.precioMax !== '') {
    resultado = resultado.filter(producto =>
      obtenerPrecio(producto) <= Number(filtrosActivos.precioMax)
    );
  }

  if (filtrosActivos.orden === 'precio-menor') {
    resultado.sort((a, b) => obtenerPrecio(a) - obtenerPrecio(b));
  }

  if (filtrosActivos.orden === 'precio-mayor') {
    resultado.sort((a, b) => obtenerPrecio(b) - obtenerPrecio(a));
  }

  if (filtrosActivos.orden === 'nombre') {
    resultado.sort((a, b) => a.nombre.localeCompare(b.nombre));
  }

  return resultado;
}

function actualizarVistaConFiltros() {
  mostrarProductos(aplicarFiltrosColeccion(), true);
}
function configurarBusqueda() {
  if (!btnBuscar || !busquedaPanel || !inputBusqueda || !resultadosBusqueda) return;

  btnBuscar.addEventListener('click', event => {
    event.preventDefault();
    event.stopPropagation();
    abrirBusqueda();
  });

  cerrarBusqueda?.addEventListener('click', cerrarPanelBusqueda);

  inputBusqueda.addEventListener('input', () => {
    renderizarResultadosBusqueda(inputBusqueda.value);
  });

  inputBusqueda.addEventListener('keydown', event => {
    if (event.key !== 'Enter') return;
    event.preventDefault();

    const resultados = obtenerResultadosBusqueda(inputBusqueda.value);
    if (!resultados.length) return;

    mostrarBusquedaComoColeccion(resultados, inputBusqueda.value);
    cerrarPanelBusqueda();
  });

  busquedaPanel.addEventListener('click', event => {
    if (event.target === busquedaPanel) cerrarPanelBusqueda();
  });

  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') cerrarPanelBusqueda();
  });

  window.addEventListener('scroll', () => {
    if (busquedaPanel.classList.contains('oculto')) return;
    if (Math.abs(window.scrollY - scrollAlAbrirBusqueda) > 60) cerrarPanelBusqueda();
  }, { passive: true });
}

let scrollAlAbrirBusqueda = 0;

function abrirBusqueda() {
  if (!busquedaPanel || !inputBusqueda) return;
  busquedaPanel.classList.remove('oculto');
  busquedaPanel.setAttribute('aria-hidden', 'false');
  scrollAlAbrirBusqueda = window.scrollY;
  inputBusqueda.focus();
  renderizarResultadosBusqueda(inputBusqueda.value);
}

function cerrarPanelBusqueda() {
  if (!busquedaPanel) return;
  busquedaPanel.classList.add('oculto');
  busquedaPanel.setAttribute('aria-hidden', 'true');
  if (inputBusqueda) inputBusqueda.value = '';
}

function normalizarBusqueda(valor) {
  return String(valor || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

function obtenerResultadosBusqueda(termino) {
  const texto = normalizarBusqueda(termino);
  if (!texto) return productos.slice(0, 6);

  const palabras = texto.split(' ').filter(Boolean);

  return productos.filter(producto => {
    const colores = (producto.variantes || []).map(variante => variante.color);

    const contenido = [
      producto.nombre,
      producto.name,
      producto.categoria,
      producto.subcategoria,
      producto.descripcion,
      producto.description,
      producto.slug,
      producto.color,
      ...colores
    ].map(normalizarBusqueda).join(' ');

    return palabras.every(palabra => contenido.includes(palabra));
  });
}

function escaparBusquedaHtml(valor) {
  return String(valor || '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

function renderizarResultadosBusqueda(termino) {
  if (!resultadosBusqueda) return;

  const resultados = obtenerResultadosBusqueda(termino).slice(0, 8);

  if (!resultados.length) {
    resultadosBusqueda.innerHTML = '<p class="search-empty">No encontramos productos.</p>';
    return;
  }

  resultadosBusqueda.innerHTML = resultados.map((producto, index) => `
    <button class="search-result" type="button" data-search-index="${index}">
      <img src="${escaparBusquedaHtml(producto.image_url || producto.imagen_url || producto.imagen || '')}" alt="${escaparBusquedaHtml(producto.nombre || producto.name || 'Producto')}">
      <span>
        <strong>${escaparBusquedaHtml(producto.nombre || producto.name || 'Producto')}</strong>
        <small>${escaparBusquedaHtml(producto.categoria || '')}${producto.subcategoria ? ' - ' + escaparBusquedaHtml(producto.subcategoria) : ''}</small>
      </span>
    </button>
  `).join('');

  resultadosBusqueda.querySelectorAll('.search-result').forEach(boton => {
    boton.addEventListener('click', () => {
      const producto = resultados[Number(boton.dataset.searchIndex)];
      if (!producto) return;
      mostrarDetalleProducto(producto);
      cerrarPanelBusqueda();
    });
  });
}

function mostrarBusquedaComoColeccion(resultados, termino) {
  actualizarRuta('/buscar?q=' + encodeURIComponent(termino));
  productosColeccionActual = resultados;
  ultimaCategoria = 'Busqueda';
  ultimaSubcategoria = termino;

  vistaInicio?.classList.add('oculto');
  vistaProducto?.classList.add('oculto');
  vistaCarrito?.classList.add('oculto');
  vistaCuenta?.classList.add('oculto');
  vistaCheckout?.classList.add('oculto');
  vistaColeccion?.classList.remove('oculto');

  if (tituloCatalogo) tituloCatalogo.textContent = `Busqueda: ${termino}`;
  if (descripcionCatalogo) descripcionCatalogo.textContent = `${resultados.length} producto(s) encontrado(s)`;

  resetearFiltros();
  renderizarFiltros(productosColeccionActual);
  mostrarProductos(productosColeccionActual, true);
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

const URL_BACKEND_VERCEL = 'https://www.inequestrian.com.mx';

function obtenerBaseApi() {
  const host = window.location.hostname;

  if (host.endsWith('github.io')) {
    return URL_BACKEND_VERCEL;
  }

  return '';
}

async function iniciarPago(productosParaPagar, metodo = 'mercadopago', direccion = null) {
  const ruta = metodo === 'paypal' ? '/api/crear-pago-paypal' : '/api/crear-pago';
  const endpoint = obtenerBaseApi() + ruta;

  try {
    const idToken = window.usuarioActual ? await window.obtenerTokenSesion() : null;

    const respuesta = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(idToken ? { Authorization: `Bearer ${idToken}` } : {})
      },
      body: JSON.stringify({
        productos: productosParaPagar,
        direccion,
        tipoEntrega,
        urlRetorno: window.location.origin + window.location.pathname
      })
    });

    const data = await respuesta.json();

    if (!respuesta.ok) {
      throw new Error(data.message || data.error || 'No se pudo iniciar el pago');
    }

    window.location.href = data.init_point;
  } catch (error) {
    mostrarAviso('No se pudo iniciar el pago', error.message);
  }
}

(function configurarPoliticas() {
  const POLITICAS = {
    'link-reembolso': {
      titulo: 'Política De Rembolso',
      texto: 'En caso de devoluciones o reembolsos, cuentan con 30 días posteriores a la entrega. Se requiere que no se quiten las etiquetas de la prenda y que esté sin usar en perfectas condiciones. El envío de la prenda reembolsada correrá por parte del cliente; es importante notar que las tallas vienen reducidas, por lo que recomendamos pedir una talla arriba de la que normalmente usan.'
    },
    'link-privacidad': {
      titulo: 'Política De Privacidad',
      texto: "InEquestrian Shop gestiona esta tienda y este sitio web, incluidos los datos, el contenido, las funciones, las herramientas, los productos y los servicios para ofrecerle a usted, el cliente, una experiencia de compra seleccionada (los “Servicios”). Esta Política de privacidad describe cómo recopilamos, utilizamos y divulgamos su información personal cuando visita, utiliza o realiza una compra u otra transacción a través de los Servicios o cuando se comunica con nosotros por cualquier otro medio. En caso de conflicto entre nuestros Términos del Servicio y esta Política de privacidad, prevalecerá esta Política de privacidad en lo que respecta a la recopilación, el tratamiento y la divulgación de su información personal.\n\nLe rogamos que lea atentamente esta Política de privacidad. Al utilizar y acceder a cualquiera de los Servicios, usted reconoce haber leído esta Política de privacidad y entender la forma en que se recopila, utiliza y divulga su información personal, de conformidad con lo establecido en la presente Política de privacidad.\n\nSi tiene alguna reclamación sobre cómo tratamos su información personal, le rogamos que se ponga en contacto con nosotros a través de los detalles de contacto que se indican más abajo. Según el lugar en el que resida, es posible que tenga derecho a recurrir nuestra decisión poniéndose en contacto con nosotros a través de los detalles de contacto que se indican más abajo, o a presentar una reclamación ante la autoridad local de protección de datos."
    },
    'link-terminos': {
      titulo: 'Términos De Servicio',
      texto: 'Al realizar tu compra entiendes que el tiempo de entrega puede variar con base en la disponibilidad del producto; serás notificado a la brevedad acerca de esto.'
    },
    'link-envio': {
      titulo: 'Política De Envio',
      texto: 'Al realizar tu pedido previamente revisaremos la disponibilidad de los productos; si está disponible en la boutique recibirás tu pedido en 3 días hábiles, en caso de no contar con tus productos en la boutique se pedirán de España y el tiempo de envío y entrega será de 10-15 días hábiles.'
    }
  };

  const iniciar = () => {
    const modal = document.getElementById('politica-modal');
    const titulo = document.getElementById('politica-titulo');
    const texto = document.getElementById('politica-texto');
    const cerrar = document.getElementById('cerrar-politica');
    if (!modal || !titulo || !texto) return;

    const cerrarModal = () => modal.classList.add('oculto');

    Object.keys(POLITICAS).forEach((id) => {
      const link = document.getElementById(id);
      if (!link) return;
      link.addEventListener('click', (e) => {
        e.preventDefault();
        titulo.textContent = POLITICAS[id].titulo;
        texto.textContent = POLITICAS[id].texto;
        modal.classList.remove('oculto');
      });
    });

    if (cerrar) cerrar.addEventListener('click', cerrarModal);
    modal.addEventListener('click', (e) => { if (e.target === modal) cerrarModal(); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') cerrarModal(); });
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar);
  else iniciar();
})();

(function configurarReintentoImagenes() {
  const MAX_REINTENTOS = 3;
  const RESPALDO = 'imagenes/productos/placeholder.jpg';

  document.addEventListener('error', (e) => {
    const img = e.target;
    if (!img || img.tagName !== 'IMG') return;

    const original = img.dataset.srcOriginal || img.getAttribute('src');
    if (!original || original === RESPALDO || original.startsWith('data:')) return;
    img.dataset.srcOriginal = original;

    const intentos = Number(img.dataset.reintentos || 0);

    if (intentos >= MAX_REINTENTOS) {
      img.dataset.reintentos = 'fin';
      img.src = RESPALDO;
      return;
    }
    if (img.dataset.reintentos === 'fin') return;

    img.dataset.reintentos = String(intentos + 1);
    setTimeout(() => {
      const separador = original.includes('?') ? '&' : '?';
      img.src = `${original}${separador}r=${Date.now()}`;
    }, 600 * (intentos + 1));
  }, true);
})();

(function iniciarBarraAnuncios() {
  const INTERVALO = 4000;

  const iniciar = () => {
    const barra = document.getElementById('barra-anuncios');
    if (!barra) return;

    const anuncios = [...barra.querySelectorAll('.anuncio')];
    if (anuncios.length < 2) return;

    let actual = 0;
    let temporizador = null;

    const siguiente = () => {
      anuncios[actual].classList.remove('activo');
      actual = (actual + 1) % anuncios.length;
      anuncios[actual].classList.add('activo');
    };

    const arrancar = () => {
      if (!temporizador) temporizador = setInterval(siguiente, INTERVALO);
    };
    const detener = () => {
      clearInterval(temporizador);
      temporizador = null;
    };

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) detener(); else arrancar();
    });

    arrancar();
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar);
  else iniciar();
})();

let stripeInstancia = null;
let stripeElementos = null;
let stripeIntentId = null;
let stripeTotal = 0;

function cargarStripeJs() {
  if (window.Stripe) return Promise.resolve();

  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://js.stripe.com/v3/';
    script.onload = resolve;
    script.onerror = () => reject(new Error('No se pudo cargar Stripe. Revisa tu conexión.'));
    document.head.appendChild(script);
  });
}

function cerrarPanelStripe() {
  const panel = document.getElementById('panel-stripe');
  const abrir = document.getElementById('btn-tarjeta-stripe');

  if (panel) panel.classList.add('oculto');
  if (abrir) abrir.classList.remove('oculto');

  if (stripeElementos) {
    try {
      const elemento = stripeElementos.getElement('payment');
      if (elemento) elemento.destroy();
    } catch (error) {  }
  }

  stripeElementos = null;
  stripeIntentId = null;
}

async function abrirTarjetaStripe() {
  const mensaje = document.getElementById('checkout-mensaje');
  const boton = document.getElementById('btn-tarjeta-stripe');

  if (!itemsCheckout.length) return;

  if (!window.usuarioActual) {
    pedirInicioSesion('Inicia sesión para pagar con tarjeta.');
    return;
  }

  const direccion = obtenerDireccionCheckout();

  if (!direccion) {
    if (mensaje) mensaje.textContent = (tipoEntrega === 'tienda' ? 'Completa tu nombre y teléfono antes de pagar.' : 'Completa tu dirección de entrega antes de pagar.');
    return;
  }

  if (mensaje) mensaje.textContent = '';

  const textoOriginal = boton.innerHTML;
  boton.disabled = true;
  boton.textContent = 'Preparando pago seguro...';

  try {
    const campoGuardar = document.getElementById('checkout-guardar-direccion');
    if (tipoEntrega === 'envio' && campoGuardar && campoGuardar.checked) {
      await guardarDireccionDesdeCheckout();
    }

    await cargarStripeJs();

    const idToken = await window.obtenerTokenSesion();

    const respuesta = await fetch(obtenerBaseApi() + '/api/stripe', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`
      },
      body: JSON.stringify({ accion: 'crear', productos: itemsCheckout, direccion, tipoEntrega })
    });

    const datos = await respuesta.json();

    if (!respuesta.ok || !datos.ok) {
      throw new Error(datos.message || datos.error || 'No se pudo iniciar el pago con tarjeta.');
    }

    stripeInstancia = window.Stripe(datos.publishableKey);
    stripeIntentId = datos.paymentIntentId;
    stripeTotal = Number(datos.total);
    guardarCompraMeta();

    stripeElementos = stripeInstancia.elements({
      clientSecret: datos.clientSecret,
      locale: 'es',
      appearance: {
        theme: 'flat',
        variables: {
          fontFamily: '"Times New Roman", Times, serif',
          colorPrimary: '#1f1f1f',
          colorBackground: '#f6f4f1',
          colorText: '#1f1f1f',
          colorDanger: '#a33a3a',
          borderRadius: '0px',
          spacingUnit: '4px'
        },
        rules: {
          '.Input': { border: '1px solid #ddd6ca', padding: '14px' },
          '.Input:focus': { border: '1px solid #1f1f1f', boxShadow: 'none' },
          '.Label': { color: '#6b5d52' }
        }
      }
    });

    const elementoPago = stripeElementos.create('payment', { layout: 'tabs' });

    elementoPago.on('loaderror', evento => {
      const texto = evento && evento.error && evento.error.message
        ? evento.error.message
        : 'No se pudo cargar el formulario de tarjeta.';
      if (mensaje) mensaje.textContent = texto;
    });

    elementoPago.mount('#stripe-element');

    const botonPagar = document.getElementById('btn-confirmar-stripe');
    botonPagar.textContent = 'Pagar ' + dinero(stripeTotal);
    botonPagar.disabled = false;

    document.getElementById('panel-stripe').classList.remove('oculto');
    boton.classList.add('oculto');
    document.getElementById('panel-stripe').scrollIntoView({ behavior: 'smooth', block: 'center' });
  } catch (error) {
    console.error('No se pudo abrir el pago con tarjeta:', error);
    if (mensaje) mensaje.textContent = error.message || 'No se pudo iniciar el pago con tarjeta.';
  } finally {
    boton.disabled = false;
    boton.innerHTML = textoOriginal;
  }
}

async function confirmarCobroStripeEnServidor(paymentIntentId) {
  const respuesta = await fetch(obtenerBaseApi() + '/api/stripe', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ accion: 'confirmar', paymentIntentId })
  });

  return { respuesta, datos: await respuesta.json() };
}

async function pagarConStripe() {
  const mensaje = document.getElementById('checkout-mensaje');
  const boton = document.getElementById('btn-confirmar-stripe');

  if (!stripeInstancia || !stripeElementos) return;

  if (mensaje) mensaje.textContent = '';

  const textoOriginal = boton.textContent;
  boton.disabled = true;
  boton.textContent = 'Procesando pago...';

  try {
    const resultado = await stripeInstancia.confirmPayment({
      elements: stripeElementos,
      confirmParams: {
        return_url: window.location.origin + window.location.pathname + '?pago=stripe'
      },
      redirect: 'if_required'
    });

    if (resultado.error) {
      throw new Error(resultado.error.message || 'No se pudo procesar la tarjeta.');
    }

    const intento = resultado.paymentIntent;

    if (intento && intento.status === 'succeeded') {
      const { respuesta, datos } = await confirmarCobroStripeEnServidor(intento.id);

      if (respuesta.ok && datos.ok) {
        pagoClipExitoso();
        return;
      }

      mostrarAviso('Pago recibido', 'Tu pago se realizó correctamente. Tu pedido aparecerá en "Mi cuenta → Pedidos" en unos minutos.');
      return;
    }

    throw new Error('El pago no se completó. No se hizo ningún cobro.');
  } catch (error) {
    console.error('No se pudo pagar con tarjeta:', error);
    if (mensaje) mensaje.textContent = error.message || 'No se pudo procesar el pago.';
    boton.disabled = false;
    boton.textContent = textoOriginal;
  }
}

async function confirmarStripeSiAplica() {
  const parametros = new URLSearchParams(window.location.search);

  if (parametros.get('pago') !== 'stripe') return;

  const intentId = parametros.get('payment_intent');
  const estado = parametros.get('redirect_status');

  window.history.replaceState({}, document.title, window.location.origin + window.location.pathname);

  if (!intentId) return;

  if (estado && estado !== 'succeeded') {
    mostrarAviso('Pago no completado', 'No se completó el pago con tarjeta. No se hizo ningún cobro. Puedes intentar de nuevo.');
    return;
  }

  try {
    const { respuesta, datos } = await confirmarCobroStripeEnServidor(intentId);

    if (respuesta.ok && datos.ok) {
      registrarCompraMeta();
      carrito = [];
      guardarCarrito();
      actualizarContadorCarrito();
      mostrarAviso('¡Gracias por tu compra!', 'Tu pedido ya quedó registrado y lo puedes ver en "Mi cuenta → Pedidos".');
      return;
    }

    mostrarAviso('Pago en revisión', 'Tu pago todavía no se confirma. Revisa "Mi cuenta → Pedidos" en unos minutos.');
  } catch (error) {
    console.error('No se pudo confirmar el pago con tarjeta:', error);
  }
}

(function configurarStripe() {
  const abrir = document.getElementById('btn-tarjeta-stripe');
  const pagar = document.getElementById('btn-confirmar-stripe');
  const cancelar = document.getElementById('btn-cancelar-stripe');

  if (abrir) abrir.addEventListener('click', abrirTarjetaStripe);
  if (pagar) pagar.addEventListener('click', pagarConStripe);
  if (cancelar) cancelar.addEventListener('click', cerrarPanelStripe);
})();

const camposRequeridosSoloEnvio = ['checkout-cp', 'checkout-calle', 'checkout-numero', 'checkout-colonia', 'checkout-ciudad', 'checkout-estado'];

function aplicarTipoEntrega(tipo) {
  tipoEntrega = tipo === 'tienda' ? 'tienda' : 'envio';

  const contenedor = document.querySelector('.checkout-direccion');
  if (contenedor) contenedor.classList.toggle('entrega-tienda', tipoEntrega === 'tienda');

  const panelStripeAbierto = document.getElementById('panel-stripe');
  if (panelStripeAbierto && !panelStripeAbierto.classList.contains('oculto')) cerrarPanelStripe();

  camposRequeridosSoloEnvio.forEach(id => {
    const campo = document.getElementById(id);
    if (campo) campo.required = tipoEntrega === 'envio';
  });

  const mensaje = document.getElementById('checkout-mensaje');
  if (mensaje) mensaje.textContent = '';

  renderizarResumenCheckout();
}

document.querySelectorAll('input[name="tipo-entrega"]').forEach(radio => {
  radio.addEventListener('change', () => {
    if (radio.checked) aplicarTipoEntrega(radio.value);
  });
});

function metaEvento(nombre, datos) {
  try {
    if (typeof window.fbq === 'function') window.fbq('track', nombre, datos);
  } catch (error) {}
}

function metaContenidos(items) {
  return (items || []).map(item => ({ id: String(item.id), quantity: Number(item.cantidad) || 1 }));
}

function metaInitiateCheckout(items) {
  if (!items || !items.length) return;

  const valor = items.reduce((suma, item) => suma + Number(item.precio) * Number(item.cantidad), 0);

  metaEvento('InitiateCheckout', {
    content_ids: items.map(item => String(item.id)),
    content_type: 'product',
    contents: metaContenidos(items),
    num_items: items.reduce((suma, item) => suma + Number(item.cantidad), 0),
    value: valor,
    currency: 'MXN'
  });
}

function guardarCompraMeta() {
  try {
    if (!itemsCheckout.length) return;

    sessionStorage.setItem('meta_compra', JSON.stringify({
      value: totalCheckout(),
      ids: itemsCheckout.map(item => String(item.id)),
      contents: metaContenidos(itemsCheckout),
      num: itemsCheckout.reduce((suma, item) => suma + Number(item.cantidad), 0)
    }));
  } catch (error) {}
}

function registrarCompraMeta() {
  try {
    const guardada = sessionStorage.getItem('meta_compra');
    if (!guardada) return;

    sessionStorage.removeItem('meta_compra');
    const compra = JSON.parse(guardada);

    metaEvento('Purchase', {
      content_ids: compra.ids,
      content_type: 'product',
      contents: compra.contents,
      num_items: compra.num,
      value: compra.value,
      currency: 'MXN'
    });
  } catch (error) {}
}