const fs = require('fs');
const path = require('path');

const ORIGEN = 'https://maximilianequestrian.com/products.json';
const ARCHIVO = path.join(__dirname, '..', 'agotados-maximilian.json');

async function pedirPagina(pagina) {
  for (let intento = 1; intento <= 4; intento++) {
    try {
      const r = await fetch(`${ORIGEN}?limit=250&page=${pagina}`, {
        headers: { 'user-agent': 'Mozilla/5.0 (compatible; InEquestrianBot/1.0)', accept: 'application/json' }
      });
      if (r.ok) return (await r.json()).products || [];
    } catch (e) {}
    await new Promise(res => setTimeout(res, 2000 * intento));
  }
  throw new Error('No se pudo leer la página ' + pagina);
}

(async () => {
  const todos = [];
  for (let pagina = 1; pagina <= 20; pagina++) {
    const lista = await pedirPagina(pagina);
    if (!lista.length) break;
    todos.push(...lista);
    if (lista.length < 250) break;
  }

  if (todos.length < 10) throw new Error('Respuesta sospechosamente corta: ' + todos.length);

  const productos = todos.map(p => ({
    h: p.handle,
    t: p.title,
    v: (p.variants || []).map(v => ({
      o: [v.option1, v.option2, v.option3].filter(Boolean),
      a: !!v.available
    }))
  }));

  if (fs.existsSync(ARCHIVO)) {
    try {
      const anterior = JSON.parse(fs.readFileSync(ARCHIVO, 'utf8'));
      if (productos.length < anterior.productos.length * 0.6) {
        console.log('Menos productos que antes; no se actualiza.');
        return;
      }
    } catch (e) {}
  }

  const nuevo = JSON.stringify({ productos });
  if (!fs.existsSync(ARCHIVO) || fs.readFileSync(ARCHIVO, 'utf8') !== nuevo) {
    fs.writeFileSync(ARCHIVO, nuevo);
    console.log(`Disponibilidad actualizada: ${productos.length} productos.`);
  } else {
    console.log('Sin cambios.');
  }
})().catch(e => {
  console.error(e.message);
  process.exit(1);
});