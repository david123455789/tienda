(function () {
  const recortes = new Map();
  let estado = null;
  let raiz = null;

  const CABALLOS = [
    { id: 'castano', nombre: 'Castaño', x: 487, y: 181, quad: [[535.3, 184.1], [746.4, 226.3], [746.4, 365.3], [489.9, 365.3]] },
    { id: 'alazan', nombre: 'Alazán', x: 474, y: 176, quad: [[525.3, 179.9], [737.4, 228.3], [737.4, 366.4], [476.9, 366.4]] },
    { id: 'tordillo', nombre: 'Tordillo', x: 466, y: 172, quad: [[525.3, 178.9], [740.5, 235.6], [740.5, 363.3], [468.6, 363.3]] },
    { id: 'negro', nombre: 'Negro', x: 471, y: 163, quad: [[529.1, 167.7], [754.7, 228.5], [754.7, 362.4], [474.5, 362.4]] },
    { id: 'palomillo', nombre: 'Palomillo', x: 476, y: 176, quad: [[527.1, 179.8], [751.6, 235.5], [751.6, 369.4], [480.7, 369.4]] },
    { id: 'pinto', nombre: 'Pinto', x: 475, y: 177, quad: [[525.1, 179.9], [745.6, 228.3], [745.6, 369.4], [477.8, 369.4]] }
  ].map(c => ({
    ...c,
    foto: `/imagenes/caballos/${c.id}.webp`,
    capa: `/imagenes/caballos/${c.id}-capa.png`,
    mini: `/imagenes/caballos/${c.id}-mini.webp`
  }));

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

  function realzar(lienzo) {
    try {
      const ctx = lienzo.getContext('2d');
      const imagen = ctx.getImageData(0, 0, lienzo.width, lienzo.height);
      const d = imagen.data;
      let suma = 0, suma2 = 0, n = 0;
      for (let i = 0; i < d.length; i += 4) {
        if (d[i + 3] < 200) continue;
        const l = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
        suma += l; suma2 += l * l; n++;
      }
      if (!n) return;
      const media = suma / n;
      const desv = Math.sqrt(Math.max(1, suma2 / n - media * media));
      const claro = media > 150;
      const k = claro ? 1 : Math.min(1.8, Math.max(1, 26 / desv));
      const objetivo = claro ? media : Math.max(media, 70);
      const ancho = lienzo.width, alto = lienzo.height;
      const luz = new Float32Array(ancho * alto);
      for (let p = 0, i = 0; p < luz.length; p++, i += 4) {
        luz[p] = d[i + 3] < 200 ? media : 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
      }
      const radio = 2;
      const horizontal = new Float32Array(luz.length);
      for (let y = 0; y < alto; y++) {
        for (let x = 0; x < ancho; x++) {
          let acc = 0, cuenta = 0;
          for (let dx = -radio; dx <= radio; dx++) {
            const xx = x + dx;
            if (xx < 0 || xx >= ancho) continue;
            acc += luz[y * ancho + xx]; cuenta++;
          }
          horizontal[y * ancho + x] = acc / cuenta;
        }
      }
      const suave = new Float32Array(luz.length);
      for (let y = 0; y < alto; y++) {
        for (let x = 0; x < ancho; x++) {
          let acc = 0, cuenta = 0;
          for (let dy = -radio; dy <= radio; dy++) {
            const yy = y + dy;
            if (yy < 0 || yy >= alto) continue;
            acc += horizontal[yy * ancho + x]; cuenta++;
          }
          suave[y * ancho + x] = acc / cuenta;
        }
      }
      const ganancia = media < 110 ? 2.4 : claro ? 1.6 : 1.8;
      const corte = v => (v < 0 ? 0 : v > 255 ? 255 : v);
      for (let p = 0, i = 0; p < luz.length; p++, i += 4) {
        if (d[i + 3] < 200) continue;
        const l = luz[p];
        const delta = (objetivo - media) + (l - media) * (k - 1) + (l - suave[p]) * ganancia;
        d[i] = corte(d[i] + delta);
        d[i + 1] = corte(d[i + 1] + delta);
        d[i + 2] = corte(d[i + 2] + delta);
      }
      ctx.putImageData(imagen, 0, 0);
    } catch (error) {
      return;
    }
  }

  function colorPromedio(lienzo) {
    try {
      const c = document.createElement('canvas');
      c.width = c.height = 24;
      const x = c.getContext('2d');
      x.drawImage(lienzo, 0, 0, 24, 24);
      const d = x.getImageData(0, 0, 24, 24).data;
      let r = 0, g = 0, b = 0, n = 0;
      for (let i = 0; i < d.length; i += 4) {
        if (d[i + 3] > 200) {
          r += d[i]; g += d[i + 1]; b += d[i + 2]; n++;
        }
      }
      return n ? `rgb(${Math.round(r / n)}, ${Math.round(g / n)}, ${Math.round(b / n)})` : '#777';
    } catch (error) {
      return '#777';
    }
  }

  function triangulo(ctx, img, s, d) {
    const cx = (d[0][0] + d[1][0] + d[2][0]) / 3;
    const cy = (d[0][1] + d[1][1] + d[2][1]) / 3;
    const empujar = p => {
      const vx = p[0] - cx, vy = p[1] - cy, l = Math.hypot(vx, vy) || 1;
      return [p[0] + (vx / l) * 0.7, p[1] + (vy / l) * 0.7];
    };
    const e = d.map(empujar);
    const det = (s[1][0] - s[0][0]) * (s[2][1] - s[0][1]) - (s[2][0] - s[0][0]) * (s[1][1] - s[0][1]);
    if (!det) return;
    const a = ((d[1][0] - d[0][0]) * (s[2][1] - s[0][1]) - (d[2][0] - d[0][0]) * (s[1][1] - s[0][1])) / det;
    const c = ((d[2][0] - d[0][0]) * (s[1][0] - s[0][0]) - (d[1][0] - d[0][0]) * (s[2][0] - s[0][0])) / -det;
    const b = ((d[1][1] - d[0][1]) * (s[2][1] - s[0][1]) - (d[2][1] - d[0][1]) * (s[1][1] - s[0][1])) / det;
    const dd = ((d[2][1] - d[0][1]) * (s[1][0] - s[0][0]) - (d[1][1] - d[0][1]) * (s[2][0] - s[0][0])) / -det;
    const tx = d[0][0] - a * s[0][0] - c * s[0][1];
    const ty = d[0][1] - b * s[0][0] - dd * s[0][1];
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(e[0][0], e[0][1]);
    ctx.lineTo(e[1][0], e[1][1]);
    ctx.lineTo(e[2][0], e[2][1]);
    ctx.closePath();
    ctx.clip();
    ctx.transform(a, b, c, dd, tx, ty);
    ctx.drawImage(img, 0, 0);
    ctx.restore();
  }

  function dibujarCuadrilatero(ctx, img, q, n) {
    const w = img.width, h = img.height;
    const punto = (u, v) => [
      (1 - v) * ((1 - u) * q[0][0] + u * q[1][0]) + v * ((1 - u) * q[3][0] + u * q[2][0]),
      (1 - v) * ((1 - u) * q[0][1] + u * q[1][1]) + v * ((1 - u) * q[3][1] + u * q[2][1])
    ];
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        const u0 = i / n, u1 = (i + 1) / n, v0 = j / n, v1 = (j + 1) / n;
        const d00 = punto(u0, v0), d10 = punto(u1, v0), d01 = punto(u0, v1), d11 = punto(u1, v1);
        const s00 = [u0 * w, v0 * h], s10 = [u1 * w, v0 * h], s01 = [u0 * w, v1 * h], s11 = [u1 * w, v1 * h];
        triangulo(ctx, img, [s00, s10, s01], [d00, d10, d01]);
        triangulo(ctx, img, [s10, s11, s01], [d10, d11, d01]);
      }
    }
  }

  function escalarMantilla(m, c) {
    if (!m.escalas) m.escalas = {};
    if (m.escalas[c.id]) return m.escalas[c.id];
    const q = c.quad;
    const largo = (a, b) => Math.hypot(q[b][0] - q[a][0], q[b][1] - q[a][1]);
    const e = document.createElement('canvas');
    e.width = Math.max(16, Math.round((largo(0, 1) + largo(3, 2)) / 2));
    e.height = Math.max(16, Math.round((largo(0, 3) + largo(1, 2)) / 2));
    const x = e.getContext('2d');
    x.imageSmoothingEnabled = true;
    x.imageSmoothingQuality = 'high';
    x.drawImage(m.lienzo, 0, 0, e.width, e.height);
    if (!m.multiplicar) realzar(e);
    m.escalas[c.id] = e;
    return e;
  }

  function componerCaballo(ctx) {
    const c = estado.preset, m = estado.mantilla, capa = estado.capa;
    if (!c || !m || !capa) return;
    if (!estado.tmp || estado.tmp.width !== capa.width || estado.tmp.height !== capa.height) {
      estado.tmp = document.createElement('canvas');
      estado.tmp.width = capa.width;
      estado.tmp.height = capa.height;
    }
    const t = estado.tmp.getContext('2d');
    t.setTransform(1, 0, 0, 1, 0, 0);
    t.globalCompositeOperation = 'source-over';
    t.clearRect(0, 0, capa.width, capa.height);
    t.save();
    t.translate(-c.x, -c.y);
    t.fillStyle = m.promedio;
    t.fillRect(c.x, c.y, capa.width, capa.height);
    dibujarCuadrilatero(t, escalarMantilla(m, c), c.quad, 14);
    t.restore();
    t.setTransform(1, 0, 0, 1, 0, 0);
    t.globalCompositeOperation = 'multiply';
    t.drawImage(capa, 0, 0);
    t.globalCompositeOperation = 'destination-in';
    t.drawImage(capa, 0, 0);
    t.globalCompositeOperation = 'source-over';
    ctx.drawImage(estado.tmp, c.x, c.y);
  }

  function marcaAgua(ctx, canvas) {
    const tamano = Math.max(14, Math.round(canvas.width * 0.02));
    ctx.font = `${tamano}px Georgia, serif`;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
    ctx.shadowBlur = 4;
    ctx.textBaseline = 'bottom';
    ctx.fillText(`${estado.nombre} · inequestrian.com.mx`, tamano, canvas.height - tamano * 0.8);
  }

  async function obtenerMantilla(src) {
    if (recortes.has(src)) return recortes.get(src);
    const img = await cargarImagen(src);
    const resultado = recortarFondo(img);
    resultado.promedio = colorPromedio(resultado.lienzo);
    recortes.set(src, resultado);
    return resultado;
  }

  function dibujar(destino, conMarca) {
    const { foto, mantilla, canvas } = estado;
    if (!foto || !mantilla) return;

    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(foto, 0, 0, canvas.width, canvas.height);

    if (estado.preset) {
      componerCaballo(ctx);
      if (conMarca) marcaAgua(ctx, canvas);
      return;
    }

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

    if (conMarca) marcaAgua(ctx, canvas);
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
    estado.preset = null;
    estado.capa = null;
    raiz.classList.remove('visor-preset');

    estado.puntosSilla = [];
    cambiarModo('mover');
    mostrarPaso(2);
    colocarInicio();
  }

  async function usarCaballo(caballo) {
    let foto, capa;
    try {
      [foto, capa] = await Promise.all([cargarImagen(caballo.foto), cargarImagen(caballo.capa)]);
    } catch (error) {
      raiz.querySelector('[data-mensaje]').textContent = 'No pudimos cargar ese caballo. Intenta de nuevo.';
      return;
    }
    if (!raiz) return;
    estado.canvas.width = foto.naturalWidth;
    estado.canvas.height = foto.naturalHeight;
    estado.foto = foto;
    estado.capa = capa;
    estado.preset = caballo;
    estado.puntosSilla = [];
    estado.modoSilla = false;
    raiz.classList.add('visor-preset');
    raiz.querySelectorAll('[data-caballo]').forEach(b => b.classList.toggle('selected', b.dataset.caballo === caballo.id));
    mostrarPaso(2);
    pedirDibujo();
  }

  function llenarCaballos(contenedor) {
    CABALLOS.forEach(caballo => {
      const boton = document.createElement('button');
      boton.type = 'button';
      boton.className = 'visor-caballo-caballo';
      boton.dataset.caballo = caballo.id;
      boton.innerHTML = `<img src="${caballo.mini}" alt="" loading="lazy"><span>${caballo.nombre}</span>`;
      boton.addEventListener('click', () => usarCaballo(caballo));
      contenedor.appendChild(boton);
    });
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
          <p class="visor-caballo-texto">Elige el color de caballo que más se parezca al tuyo para ver cómo se vería esta mantilla.</p>
          <div class="visor-caballo-caballos" data-lista-caballos></div>
          <p class="visor-caballo-texto visor-caballo-o">¿Prefieres ver tu propio caballo? Sube una foto <strong>de lado</strong>, de perfil y completo.</p>
          <ul class="visor-caballo-consejos">
            <li>Que el caballo esté parado y se vea el costado completo.</li>
            <li>Tu foto no se sube a ningún servidor: se queda en tu dispositivo.</li>
          </ul>
          <button type="button" class="visor-caballo-subir" data-subir>Subir foto de mi caballo</button>
          <p class="visor-caballo-error" data-mensaje></p>
        </div>

        <div data-paso="2" class="oculto">
          <canvas class="visor-caballo-lienzo" width="800" height="600"></canvas>
          <div class="visor-caballo-caballos solo-preset" data-lista-caballos-2></div>
          <div class="visor-caballo-modos solo-manual">
            <button type="button" data-modo="mover" class="activo">Mover mantilla</button>
            <button type="button" data-modo="silla">Marcar la silla</button>
          </div>
          <p class="visor-caballo-ayuda solo-manual" data-ayuda-mover>Arrastra la mantilla para acomodarla. En celular, pellizca con dos dedos para cambiar el tamaño y girarla.</p>
          <p class="visor-caballo-ayuda solo-manual oculto" data-ayuda-silla>Toca uno por uno los puntos alrededor de la silla, siguiendo su orilla. Con tres puntos la silla ya queda encima de la mantilla. Usa más puntos para afinar.</p>
          <div class="visor-caballo-pincel-bloque solo-manual oculto" data-bloque-silla>
            <button type="button" data-quitar-punto>Quitar último punto</button>
            <button type="button" data-borrar-silla>Borrar contorno</button>
          </div>

          <div class="visor-caballo-colores-bloque">
            <p>Color <span data-color-nombre></span></p>
            <div class="visor-caballo-colores"></div>
          </div>

          <div class="visor-caballo-controles solo-manual">
            <label>Tamaño <input type="range" min="8" max="90" value="30" data-control="tamano"></label>
            <label>Giro <input type="range" min="-60" max="60" value="0" data-control="giro"></label>
          </div>

          <div class="visor-caballo-acciones">
            <button type="button" class="solo-manual" data-voltear>Voltear</button>
            <button type="button" class="solo-manual" data-centrar>Centrar</button>
            <button type="button" data-subir>Subir mi foto</button>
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
      modoSilla: false,
      preset: null,
      capa: null,
      tmp: null
    };

    llenarCaballos(raiz.querySelector('[data-lista-caballos]'));
    llenarCaballos(raiz.querySelector('[data-lista-caballos-2]'));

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