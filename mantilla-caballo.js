(function () {
  const recortes = new Map();
  let estado = null;
  let raiz = null;

  function cargarImagen(src) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = reject;
      img.src = src;
    });
  }

  function recortarFondo(img) {
    const maximo = 900;
    const factor = Math.min(1, maximo / Math.max(img.naturalWidth, img.naturalHeight));
    const ancho = Math.max(1, Math.round(img.naturalWidth * factor));
    const alto = Math.max(1, Math.round(img.naturalHeight * factor));

    const lienzo = document.createElement('canvas');
    lienzo.width = ancho;
    lienzo.height = alto;
    const ctx = lienzo.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(img, 0, 0, ancho, alto);

    let datos;
    try {
      datos = ctx.getImageData(0, 0, ancho, alto);
    } catch (error) {
      return { lienzo, multiplicar: true };
    }

    const px = datos.data;
    const esquinas = [[0, 0], [ancho - 1, 0], [0, alto - 1], [ancho - 1, alto - 1]];
    let r0 = 0;
    let g0 = 0;
    let b0 = 0;
    esquinas.forEach(([x, y]) => {
      const i = (y * ancho + x) * 4;
      r0 += px[i];
      g0 += px[i + 1];
      b0 += px[i + 2];
    });
    r0 /= 4;
    g0 /= 4;
    b0 /= 4;

    const tolerancia = 30;
    const fondo = new Uint8Array(ancho * alto);
    const pila = new Int32Array(ancho * alto);
    let tope = 0;

    const esFondo = idx => {
      const i = idx * 4;
      return px[i + 3] < 8 || Math.abs(px[i] - r0) + Math.abs(px[i + 1] - g0) + Math.abs(px[i + 2] - b0) <= tolerancia;
    };

    const sembrar = idx => {
      if (!fondo[idx] && esFondo(idx)) {
        fondo[idx] = 1;
        pila[tope++] = idx;
      }
    };

    for (let x = 0; x < ancho; x++) {
      sembrar(x);
      sembrar((alto - 1) * ancho + x);
    }
    for (let y = 0; y < alto; y++) {
      sembrar(y * ancho);
      sembrar(y * ancho + ancho - 1);
    }

    while (tope > 0) {
      const idx = pila[--tope];
      const x = idx % ancho;
      const y = (idx - x) / ancho;
      if (x > 0) sembrar(idx - 1);
      if (x < ancho - 1) sembrar(idx + 1);
      if (y > 0) sembrar(idx - ancho);
      if (y < alto - 1) sembrar(idx + ancho);
    }

    const total = ancho * alto;
    const etiquetas = new Int32Array(total);
    const tamanos = [0];
    let siguiente = 0;

    for (let inicio = 0; inicio < total; inicio++) {
      if (fondo[inicio] || etiquetas[inicio]) continue;
      siguiente++;
      let contador = 0;
      tope = 0;
      pila[tope++] = inicio;
      etiquetas[inicio] = siguiente;
      while (tope > 0) {
        const idx = pila[--tope];
        contador++;
        const x = idx % ancho;
        const y = (idx - x) / ancho;
        if (x > 0 && !fondo[idx - 1] && !etiquetas[idx - 1]) { etiquetas[idx - 1] = siguiente; pila[tope++] = idx - 1; }
        if (x < ancho - 1 && !fondo[idx + 1] && !etiquetas[idx + 1]) { etiquetas[idx + 1] = siguiente; pila[tope++] = idx + 1; }
        if (y > 0 && !fondo[idx - ancho] && !etiquetas[idx - ancho]) { etiquetas[idx - ancho] = siguiente; pila[tope++] = idx - ancho; }
        if (y < alto - 1 && !fondo[idx + ancho] && !etiquetas[idx + ancho]) { etiquetas[idx + ancho] = siguiente; pila[tope++] = idx + ancho; }
      }
      tamanos[siguiente] = contador;
    }

    let mayor = 0;
    for (let e = 1; e <= siguiente; e++) {
      if (!mayor || tamanos[e] > tamanos[mayor]) mayor = e;
    }

    const solido = new Uint8Array(total);
    for (let idx = 0; idx < total; idx++) {
      solido[idx] = etiquetas[idx] === mayor && mayor ? 1 : 0;
    }

    const minFila = new Int32Array(alto).fill(ancho);
    const maxFila = new Int32Array(alto).fill(-1);
    const minColumna = new Int32Array(ancho).fill(alto);
    const maxColumna = new Int32Array(ancho).fill(-1);

    for (let y = 0; y < alto; y++) {
      for (let x = 0; x < ancho; x++) {
        if (!solido[y * ancho + x]) continue;
        if (x < minFila[y]) minFila[y] = x;
        if (x > maxFila[y]) maxFila[y] = x;
        if (y < minColumna[x]) minColumna[x] = y;
        if (y > maxColumna[x]) maxColumna[x] = y;
      }
    }

    const mascara = new Uint8Array(total);
    for (let y = 0; y < alto; y++) {
      for (let x = 0; x < ancho; x++) {
        const dentro = x >= minFila[y] && x <= maxFila[y] && y >= minColumna[x] && y <= maxColumna[x];
        mascara[y * ancho + x] = solido[y * ancho + x] || dentro ? 255 : 0;
      }
    }

    const erosion = new Uint8Array(mascara);
    for (let y = 1; y < alto - 1; y++) {
      for (let x = 1; x < ancho - 1; x++) {
        const idx = y * ancho + x;
        if (mascara[idx] && (!mascara[idx - 1] || !mascara[idx + 1] || !mascara[idx - ancho] || !mascara[idx + ancho])) {
          erosion[idx] = 0;
        }
      }
    }

    const suave = new Uint8Array(ancho * alto);
    for (let y = 1; y < alto - 1; y++) {
      for (let x = 1; x < ancho - 1; x++) {
        let suma = 0;
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            suma += erosion[(y + dy) * ancho + x + dx];
          }
        }
        suave[y * ancho + x] = suma / 9;
      }
    }

    let minX = ancho;
    let minY = alto;
    let maxX = 0;
    let maxY = 0;
    for (let y = 0; y < alto; y++) {
      for (let x = 0; x < ancho; x++) {
        const idx = y * ancho + x;
        px[idx * 4 + 3] = suave[idx];
        if (suave[idx] > 40) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }

    if (maxX <= minX || maxY <= minY) return { lienzo, multiplicar: true };

    ctx.putImageData(datos, 0, 0);

    const margen = 2;
    const sx = Math.max(0, minX - margen);
    const sy = Math.max(0, minY - margen);
    const sw = Math.min(ancho - sx, maxX - minX + 1 + margen * 2);
    const sh = Math.min(alto - sy, maxY - minY + 1 + margen * 2);

    const recorte = document.createElement('canvas');
    recorte.width = sw;
    recorte.height = sh;
    recorte.getContext('2d').drawImage(lienzo, sx, sy, sw, sh, 0, 0, sw, sh);

    return { lienzo: recorte, multiplicar: false };
  }

  async function obtenerMantilla(src) {
    if (recortes.has(src)) return recortes.get(src);
    const img = await cargarImagen(src);
    const resultado = recortarFondo(img);
    recortes.set(src, resultado);
    return resultado;
  }

  function dibujar(destino, conMarca) {
    const { foto, mantilla, canvas } = estado;
    if (!foto || !mantilla) return;

    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(foto, 0, 0, canvas.width, canvas.height);

    const ancho = estado.ancho;
    const alto = ancho * (mantilla.lienzo.height / mantilla.lienzo.width);

    ctx.save();
    ctx.translate(estado.x, estado.y);
    ctx.rotate((estado.giro * Math.PI) / 180);
    ctx.scale(estado.volteada ? -1 : 1, 1);
    if (mantilla.multiplicar) {
      ctx.globalCompositeOperation = 'multiply';
    } else {
      ctx.shadowColor = 'rgba(0, 0, 0, 0.28)';
      ctx.shadowBlur = Math.max(4, canvas.width * 0.006);
      ctx.shadowOffsetY = Math.max(1, canvas.width * 0.002);
    }
    ctx.drawImage(mantilla.lienzo, -ancho / 2, -alto / 2, ancho, alto);
    ctx.restore();

    const puntos = estado.puntosSilla;
    if (puntos.length >= 3) {
      ctx.save();
      ctx.beginPath();
      puntos.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
      ctx.closePath();
      ctx.clip();
      ctx.drawImage(foto, 0, 0, canvas.width, canvas.height);
      ctx.restore();
    }

    if (!conMarca && estado.modoSilla && puntos.length) {
      ctx.save();
      ctx.lineWidth = Math.max(2, canvas.width * 0.003);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.95)';
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      puntos.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
      if (puntos.length >= 3) ctx.closePath();
      ctx.stroke();
      ctx.setLineDash([]);
      const radio = Math.max(5, canvas.width * 0.008);
      puntos.forEach(p => {
        ctx.beginPath();
        ctx.arc(p.x, p.y, radio, 0, Math.PI * 2);
        ctx.fillStyle = '#c9a24d';
        ctx.fill();
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 2;
        ctx.stroke();
      });
      ctx.restore();
    }

    if (conMarca) {
      const tamano = Math.max(14, Math.round(canvas.width * 0.02));
      ctx.font = `${tamano}px Georgia, serif`;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
      ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
      ctx.shadowBlur = 4;
      ctx.textBaseline = 'bottom';
      ctx.fillText(`${estado.nombre} · inequestrian.com.mx`, tamano, canvas.height - tamano * 0.8);
    }
  }

  function pedirDibujo() {
    if (estado.pendiente) return;
    estado.pendiente = true;
    requestAnimationFrame(() => {
      estado.pendiente = false;
      dibujar();
    });
  }

  function ajustarControles() {
    const ancho = raiz.querySelector('[data-control="tamano"]');
    const giro = raiz.querySelector('[data-control="giro"]');
    ancho.value = Math.round((estado.ancho / estado.canvas.width) * 100);
    giro.value = Math.round(estado.giro);
  }

  function cambiarModo(modo) {
    estado.modoSilla = modo === 'silla';
    raiz.querySelectorAll('[data-modo]').forEach(b => b.classList.toggle('activo', b.dataset.modo === modo));
    raiz.querySelector('[data-bloque-silla]').classList.toggle('oculto', !estado.modoSilla);
    raiz.querySelector('[data-ayuda-mover]').classList.toggle('oculto', estado.modoSilla);
    raiz.querySelector('[data-ayuda-silla]').classList.toggle('oculto', !estado.modoSilla);
    estado.canvas.classList.toggle('visor-caballo-pincel', estado.modoSilla);
    pedirDibujo();
  }

  function colocarInicio() {
    const { canvas } = estado;
    estado.ancho = canvas.width * 0.22;
    estado.x = canvas.width * 0.5;
    estado.y = canvas.height * 0.42;
    estado.giro = 0;
    estado.volteada = false;
    ajustarControles();
    pedirDibujo();
  }

  function aCanvas(evento) {
    const caja = estado.canvas.getBoundingClientRect();
    return {
      x: ((evento.clientX - caja.left) / caja.width) * estado.canvas.width,
      y: ((evento.clientY - caja.top) / caja.height) * estado.canvas.height
    };
  }

  function configurarGestos() {
    const canvas = estado.canvas;
    const punteros = new Map();
    let distanciaPrevia = 0;
    let anguloPrevio = 0;

    canvas.addEventListener('pointerdown', evento => {
      canvas.setPointerCapture(evento.pointerId);
      punteros.set(evento.pointerId, aCanvas(evento));
      if (estado.modoSilla) {
        estado.puntosSilla.push(aCanvas(evento));
        pedirDibujo();
        return;
      }
      if (punteros.size === 2) {
        const [a, b] = [...punteros.values()];
        distanciaPrevia = Math.hypot(b.x - a.x, b.y - a.y);
        anguloPrevio = Math.atan2(b.y - a.y, b.x - a.x);
      }
    });

    canvas.addEventListener('pointermove', evento => {
      if (!punteros.has(evento.pointerId)) return;
      const anterior = punteros.get(evento.pointerId);
      const actual = aCanvas(evento);
      punteros.set(evento.pointerId, actual);

      if (estado.modoSilla) return;

      if (punteros.size === 1) {
        estado.x += actual.x - anterior.x;
        estado.y += actual.y - anterior.y;
      } else if (punteros.size === 2) {
        const [a, b] = [...punteros.values()];
        const distancia = Math.hypot(b.x - a.x, b.y - a.y);
        const angulo = Math.atan2(b.y - a.y, b.x - a.x);
        if (distanciaPrevia > 0) {
          estado.ancho = Math.min(canvas.width * 0.9, Math.max(canvas.width * 0.08, estado.ancho * (distancia / distanciaPrevia)));
        }
        let delta = ((angulo - anguloPrevio) * 180) / Math.PI;
        if (delta > 180) delta -= 360;
        if (delta < -180) delta += 360;
        estado.giro = Math.max(-60, Math.min(60, estado.giro + delta));
        distanciaPrevia = distancia;
        anguloPrevio = angulo;
        ajustarControles();
      }
      pedirDibujo();
    });

    const soltar = evento => {
      punteros.delete(evento.pointerId);
      distanciaPrevia = 0;
    };

    canvas.addEventListener('pointerup', soltar);
    canvas.addEventListener('pointercancel', soltar);

    canvas.addEventListener('wheel', evento => {
      evento.preventDefault();
      const factor = evento.deltaY < 0 ? 1.05 : 0.95;
      estado.ancho = Math.min(canvas.width * 0.9, Math.max(canvas.width * 0.08, estado.ancho * factor));
      ajustarControles();
      pedirDibujo();
    }, { passive: false });
  }

  function cerrar() {
    if (!raiz) return;
    document.removeEventListener('keydown', alTeclear);
    document.body.classList.remove('visor-caballo-abierto');
    raiz.remove();
    raiz = null;
    estado = null;
  }

  function alTeclear(evento) {
    if (evento.key === 'Escape') cerrar();
  }

  function mostrarPaso(numero) {
    raiz.querySelector('[data-paso="1"]').classList.toggle('oculto', numero !== 1);
    raiz.querySelector('[data-paso="2"]').classList.toggle('oculto', numero !== 2);
  }

  async function usarFoto(archivo) {
    if (!archivo || !archivo.type.startsWith('image/')) return;

    const url = URL.createObjectURL(archivo);
    let foto;
    try {
      foto = await cargarImagen(url);
    } catch (error) {
      URL.revokeObjectURL(url);
      raiz.querySelector('[data-mensaje]').textContent = 'No pudimos abrir esa imagen. Prueba con otra foto.';
      return;
    }

    const maximo = 1600;
    const factor = Math.min(1, maximo / Math.max(foto.naturalWidth, foto.naturalHeight));
    estado.canvas.width = Math.max(1, Math.round(foto.naturalWidth * factor));
    estado.canvas.height = Math.max(1, Math.round(foto.naturalHeight * factor));
    estado.foto = foto;

    estado.puntosSilla = [];
    cambiarModo('mover');
    mostrarPaso(2);
    colocarInicio();
  }

  async function elegirColor(opcion, boton) {
    raiz.querySelectorAll('.visor-caballo-color').forEach(b => b.classList.remove('selected'));
    boton.classList.add('selected');
    raiz.querySelector('[data-color-nombre]').textContent = opcion.color;

    try {
      estado.mantilla = await obtenerMantilla(opcion.imagen);
    } catch (error) {
      return;
    }
    pedirDibujo();
  }

  async function descargar() {
    dibujar(null, true);
    const blob = await new Promise(resolve => estado.canvas.toBlob(resolve, 'image/jpeg', 0.92));
    dibujar();
    if (!blob) return;
    const enlace = document.createElement('a');
    enlace.href = URL.createObjectURL(blob);
    enlace.download = 'mantilla-en-mi-caballo.jpg';
    document.body.appendChild(enlace);
    enlace.click();
    enlace.remove();
    setTimeout(() => URL.revokeObjectURL(enlace.href), 2000);
  }

  async function compartir() {
    dibujar(null, true);
    const blob = await new Promise(resolve => estado.canvas.toBlob(resolve, 'image/jpeg', 0.92));
    dibujar();
    if (!blob) return;
    const archivo = new File([blob], 'mantilla-en-mi-caballo.jpg', { type: 'image/jpeg' });
    if (navigator.canShare && navigator.canShare({ files: [archivo] })) {
      try {
        await navigator.share({ files: [archivo], title: estado.nombre, text: estado.nombre + ' en mi caballo' });
      } catch (error) {
        return;
      }
    } else {
      descargar();
    }
  }

  function abrir(datos) {
    if (raiz) cerrar();

    const opciones = [];
    const vistas = new Set();
    (datos.variantes || []).forEach(variante => {
      const imagen = variante.image_url || variante.imagen;
      if (!imagen || vistas.has(imagen)) return;
      vistas.add(imagen);
      opciones.push({ color: variante.color || 'Único', imagen });
    });

    if (!opciones.length && datos.imagen) opciones.push({ color: datos.colorActual || 'Único', imagen: datos.imagen });

    raiz = document.createElement('div');
    raiz.className = 'visor-caballo';
    raiz.setAttribute('role', 'dialog');
    raiz.setAttribute('aria-modal', 'true');
    raiz.innerHTML = `
      <div class="visor-caballo-fondo" data-cerrar></div>
      <div class="visor-caballo-panel">
        <button type="button" class="visor-caballo-cerrar" data-cerrar aria-label="Cerrar">×</button>
        <p class="eyebrow">Probador</p>
        <h2>Ver en mi caballo</h2>

        <div data-paso="1">
          <p class="visor-caballo-texto">Sube una foto de tu caballo <strong>de lado</strong>, de perfil y completo, para ver cómo se vería esta mantilla.</p>
          <ul class="visor-caballo-consejos">
            <li>Que el caballo esté parado y se vea el costado completo.</li>
            <li>Con buena luz y sin objetos que tapen el lomo.</li>
            <li>Tu foto no se sube a ningún servidor: se queda en tu dispositivo.</li>
          </ul>
          <button type="button" class="add-cart-btn" data-subir>Subir foto de mi caballo</button>
          <p class="visor-caballo-error" data-mensaje></p>
        </div>

        <div data-paso="2" class="oculto">
          <canvas class="visor-caballo-lienzo" width="800" height="600"></canvas>
          <div class="visor-caballo-modos">
            <button type="button" data-modo="mover" class="activo">Mover mantilla</button>
            <button type="button" data-modo="silla">Marcar la silla</button>
          </div>
          <p class="visor-caballo-ayuda" data-ayuda-mover>Arrastra la mantilla para acomodarla. En celular, pellizca con dos dedos para cambiar el tamaño y girarla.</p>
          <p class="visor-caballo-ayuda oculto" data-ayuda-silla>Toca uno por uno los puntos alrededor de la silla, siguiendo su orilla. Con tres puntos la silla ya queda encima de la mantilla. Usa más puntos para afinar.</p>
          <div class="visor-caballo-pincel-bloque oculto" data-bloque-silla>
            <button type="button" data-quitar-punto>Quitar último punto</button>
            <button type="button" data-borrar-silla>Borrar contorno</button>
          </div>

          <div class="visor-caballo-colores-bloque">
            <p>Color <span data-color-nombre></span></p>
            <div class="visor-caballo-colores"></div>
          </div>

          <div class="visor-caballo-controles">
            <label>Tamaño <input type="range" min="8" max="90" value="30" data-control="tamano"></label>
            <label>Giro <input type="range" min="-60" max="60" value="0" data-control="giro"></label>
          </div>

          <div class="visor-caballo-acciones">
            <button type="button" data-voltear>Voltear</button>
            <button type="button" data-centrar>Centrar</button>
            <button type="button" data-subir>Cambiar foto</button>
            <button type="button" data-descargar>Descargar</button>
            <button type="button" data-compartir>Compartir</button>
          </div>
        </div>

        <input type="file" accept="image/*" class="oculto" data-archivo>
      </div>
    `;

    document.body.appendChild(raiz);
    document.body.classList.add('visor-caballo-abierto');
    document.addEventListener('keydown', alTeclear);

    estado = {
      canvas: raiz.querySelector('canvas'),
      nombre: datos.nombre || 'Mantilla',
      foto: null,
      mantilla: null,
      ancho: 240,
      x: 400,
      y: 250,
      giro: 0,
      volteada: false,
      pendiente: false,
      puntosSilla: [],
      modoSilla: false
    };

    raiz.querySelectorAll('[data-cerrar]').forEach(el => el.addEventListener('click', cerrar));

    const archivo = raiz.querySelector('[data-archivo]');
    raiz.querySelectorAll('[data-subir]').forEach(el => el.addEventListener('click', () => archivo.click()));
    archivo.addEventListener('change', () => {
      usarFoto(archivo.files[0]);
      archivo.value = '';
    });

    raiz.querySelector('[data-control="tamano"]').addEventListener('input', evento => {
      estado.ancho = (Number(evento.target.value) / 100) * estado.canvas.width;
      pedirDibujo();
    });
    raiz.querySelector('[data-control="giro"]').addEventListener('input', evento => {
      estado.giro = Number(evento.target.value);
      pedirDibujo();
    });
    raiz.querySelectorAll('[data-modo]').forEach(b => b.addEventListener('click', () => cambiarModo(b.dataset.modo)));
    raiz.querySelector('[data-quitar-punto]').addEventListener('click', () => {
      estado.puntosSilla.pop();
      pedirDibujo();
    });
    raiz.querySelector('[data-borrar-silla]').addEventListener('click', () => {
      estado.puntosSilla = [];
      pedirDibujo();
    });
    raiz.querySelector('[data-voltear]').addEventListener('click', () => {
      estado.volteada = !estado.volteada;
      pedirDibujo();
    });
    raiz.querySelector('[data-centrar]').addEventListener('click', colocarInicio);
    raiz.querySelector('[data-descargar]').addEventListener('click', descargar);
    raiz.querySelector('[data-compartir]').addEventListener('click', compartir);

    const contenedor = raiz.querySelector('.visor-caballo-colores');
    let botonInicial = null;
    let opcionInicial = null;

    opciones.forEach(opcion => {
      const boton = document.createElement('button');
      boton.type = 'button';
      boton.className = 'visor-caballo-color';
      boton.title = opcion.color;
      boton.innerHTML = `<img src="${opcion.imagen}" alt="${opcion.color}">`;
      boton.addEventListener('click', () => elegirColor(opcion, boton));
      contenedor.appendChild(boton);

      if (!botonInicial || opcion.color === datos.colorActual) {
        botonInicial = boton;
        opcionInicial = opcion;
      }
    });

    if (opciones.length <= 1) raiz.querySelector('.visor-caballo-colores-bloque').classList.add('oculto');
    if (opcionInicial) elegirColor(opcionInicial, botonInicial);

    configurarGestos();
  }

  window.abrirVisorMantilla = abrir;
})();