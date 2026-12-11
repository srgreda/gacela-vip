/* ============================================================
   GACELA — main.js
   Archivo único generado al fusionar:
     1) stock.js     → StockStore (simulador de stock en localStorage)
     2) app.js       → Núcleo de la interfaz (catálogo, carrito, croquis, modales)
     3) checkout.js  → GacelaPay (simulador de pagos con tarjeta y QR)

   Orden de dependencias:
     - StockStore debe existir ANTES de que app.js defina `state`
       (porque `state.selectedSizes` llama a `StockStore.firstAvailable`).
     - app.js define PRODUCTS, state, formatMoney, calculateCartTotals,
       buildWhatsAppUrl, PROMO_CODE, saveCartToStorage y renderCart,
       que checkout.js usa en tiempo de ejecución (no al cargarse).
     - GacelaPay (checkout.js) registra listeners globales y se invoca
       desde app.js cuando el usuario confirma el pago.

   Carga en el HTML:
     <script src="qr.js"></script>   <!-- librería de terceros, cacheable -->
     <script src="main.js"></script> <!-- tu código unificado -->

   Para regenerar:  python3 scripts/build_main.py
   ============================================================ */

'use strict';


/* ============================================================
   SECCIÓN: STOCKSTORE — Simulador de stock (localStorage)
   Origen: stock.js
   ============================================================ */

const StockStore = (() => {
  const KEY = 'gacela_stock_sim_v1';
  const DEFAULTS = {
    'gacela-01': { S: 6, M: 4, L: 0, XL: 2 }, 'gacela-02': { S: 3, M: 2, L: 1, XL: 0 },
    'gacela-03': { S: 5, M: 5, L: 3, XL: 2 }, 'gacela-04': { S: 2, M: 1, L: 0, XL: 0 },
    'gacela-05': { S: 4, M: 6, L: 2, XL: 1 },
    // Plantillas de Nuevos Drops (2 por categoría)
    'gacela-hoodie-02': { S: 4, M: 5, L: 3, XL: 2 },
    'gacela-polera-02': { S: 5, M: 6, L: 4, XL: 2 },
    'gacela-polera-03': { S: 4, M: 5, L: 3, XL: 1 },
    'gacela-polera-04': { S: 5, M: 5, L: 3, XL: 2 },
    'gacela-camisa-01': { S: 3, M: 5, L: 4, XL: 2 },
    'gacela-camisa-02': { S: 4, M: 4, L: 3, XL: 1 },
    'gacela-short-01': { S: 4, M: 6, L: 3, XL: 2 },
    'gacela-short-02': { S: 5, M: 5, L: 2, XL: 1 },
    'gacela-pantalon-02': { S: 3, M: 4, L: 3, XL: 1 },
    'gacela-pantalon-03': { S: 2, M: 4, L: 2, XL: 0 },
    'gacela-chaqueta-02': { S: 2, M: 3, L: 2, XL: 1 },
    'gacela-chaqueta-03': { S: 3, M: 4, L: 2, XL: 1 },
    'gacela-zero-02': { S: 4, M: 5, L: 3, XL: 2 },
    'gacela-zero-03': { S: 3, M: 4, L: 2, XL: 1 },
    // Accesorios
    'gacela-acc-01': { '85 cm': 5, '95 cm': 6, '105 cm': 3 }, 'gacela-acc-02': { '85 cm': 4, '95 cm': 2, '105 cm': 0 },
    'gacela-acc-03': { 'Única': 8 }, 'gacela-acc-04': { 'Única': 2 },
    'gacela-acc-05': { '50 cm': 3, '60 cm': 0 }, 'gacela-acc-06': { 'Única': 7 }, 'gacela-acc-07': { 'Única': 5 }
  };
  const subs = [];
  const clone = (o) => JSON.parse(JSON.stringify(o));
  let data;
  const load = () => { try { const stored = JSON.parse(localStorage.getItem(KEY)); data = stored ? { ...clone(DEFAULTS), ...stored } : clone(DEFAULTS); } catch { data = clone(DEFAULTS); } };
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch { } subs.forEach((f) => f()); };
  load();
  window.addEventListener('storage', (e) => { if (e.key === KEY) { load(); subs.forEach((f) => f()); } });
  const api = {
    get: (id, size) => Math.max(0, parseInt(data[id]?.[size], 10) || 0),
    set(id, size, n) { (data[id] ||= {})[size] = Math.max(0, parseInt(n, 10) || 0); save(); },
    dec(id, size, n) { api.set(id, size, api.get(id, size) - n); },
    setAll(n) { Object.values(data).forEach((s) => Object.keys(s).forEach((k) => (s[k] = n))); save(); },
    reset() { data = clone(DEFAULTS); save(); },
    total: (id, sizes) => sizes.reduce((a, s) => a + api.get(id, s), 0),
    firstAvailable: (id, sizes, pref) => (pref && api.get(id, pref) > 0 ? pref : sizes.find((s) => api.get(id, s) > 0) || pref || sizes[0]),
    subscribe: (f) => subs.push(f)
  };
  return api;
})();

document.addEventListener('DOMContentLoaded', () => {
  const btn = document.createElement('button');
  btn.className = 'sim-fab'; btn.textContent = '🧪 Simulador de stock'; btn.type = 'button';
  const panel = document.createElement('aside');
  panel.className = 'sim-panel'; panel.hidden = true;
  document.body.append(btn, panel);

  const render = () => {
    const orders = (() => { try { return JSON.parse(localStorage.getItem('gacela_orders_sim_v1')) || []; } catch { return []; } })();
    panel.innerHTML = `<div class="sim-h"><b>Simulador de stock</b><button type="button" data-sim="close" aria-label="Cerrar">✕</button></div>
      <p class="sim-note">Modo pruebas: los cambios se guardan en este navegador. Una compra simulada descuenta stock.</p>
      ${PRODUCTS.map((p) => `<div class="sim-row"><span>${p.name}</span><div class="sim-sizes">${p.sizes.map((s) => `
        <label>${s}<span class="sim-ctl"><button type="button" data-sim="dec" data-id="${p.id}" data-s="${s}">−</button><input type="number" min="0" value="${StockStore.get(p.id, s)}" data-sim="set" data-id="${p.id}" data-s="${s}"><button type="button" data-sim="inc" data-id="${p.id}" data-s="${s}">+</button></span></label>`).join('')}</div></div>`).join('')}
      <div class="sim-actions"><button type="button" data-sim="reset">Restablecer</button><button type="button" data-sim="zero">Agotar todo</button><button type="button" data-sim="fill">Reponer a 10</button></div>
      <div class="sim-orders"><b>Pedidos simulados (${orders.length})</b>${orders.slice(0, 5).map((o) => `<div>${o.id} · ${o.method === 'qr' ? 'QR' : 'Tarjeta' + (o.card ? ' ····' + o.card.last4 : '')} · $${o.total.toFixed(2)}</div>`).join('') || '<div>Sin pedidos</div>'}
      ${orders.length ? '<button type="button" data-sim="clearOrders">Borrar pedidos</button>' : ''}</div>`;
  };
  panel.addEventListener('click', (e) => {
    const t = e.target.closest('[data-sim]'); if (!t) return;
    const { sim: a, id, s } = t.dataset;
    if (a === 'close') panel.hidden = true;
    else if (a === 'inc') StockStore.set(id, s, StockStore.get(id, s) + 1);
    else if (a === 'dec') StockStore.set(id, s, StockStore.get(id, s) - 1);
    else if (a === 'reset') StockStore.reset();
    else if (a === 'zero') StockStore.setAll(0);
    else if (a === 'fill') StockStore.setAll(10);
    else if (a === 'clearOrders') { localStorage.removeItem('gacela_orders_sim_v1'); render(); }
  });
  panel.addEventListener('change', (e) => { if (e.target.dataset.sim === 'set') StockStore.set(e.target.dataset.id, e.target.dataset.s, e.target.value); });
  btn.addEventListener('click', () => { panel.hidden = !panel.hidden; if (!panel.hidden) render(); });
  StockStore.subscribe(() => { if (!panel.hidden) render(); });
  window.GacelaSimRefresh = () => { if (!panel.hidden) render(); };
});

/* ============================================================
   SECCIÓN: NÚCLEO DE LA INTERFAZ — Catálogo, Carrito, Croquis, Modales
   Origen: app.js
   ============================================================ */



// Configuración de WhatsApp (cambia el prefijo de país si corresponde)
const WHATSAPP_COUNTRY_CODE = '591';
const WHATSAPP_NUMBER = '67992051';

const FREE_SHIPPING_THRESHOLD = 90;
const PROMO_CODE = 'GACELA10';
const PROMO_DISCOUNT_RATE = 0.1;
const CART_STORAGE_KEY = 'gacela_demo_cart_v1';

// 5 Prendas de Ejemplo — Catálogo GACELA Drop 01
const PRODUCTS = [
  {
    id: 'gacela-01',
    name: 'Polera Boxy "NTF Nonstop Rose"',
    category: 'Poleras',
    price: 42.0,
    tag: 'DROP OFICIAL',
    stock: 'En stock',
    fabric: 'Algodón Pima 280 GSM · Negro Profundo',
    fit: 'Boxy Fit / Hombros caídos',
    sizes: ['S', 'M', 'L', 'XL'],
    image: 'assets/images/drops/ntf-negro-4.jpeg',
    gallery: [
      { src: 'assets/images/drops/ntf-negro-4.jpeg', pos: '50% 50%', z: 1, alt: 'Frente completo' },
      { src: 'assets/images/drops/ntf-negro-3.jpeg', pos: '50% 50%', z: 1, alt: 'Espalda completa' },
      { src: 'assets/images/drops/ntf-negro-1.jpeg', pos: '50% 50%', z: 1, alt: 'Detalle gráfico y parche' },
      { src: 'assets/images/drops/ntf-negro-2.jpeg', pos: '50% 50%', z: 1, alt: 'Detalle cuello y bordado' }
    ],
    description:
      'Polera boxy negra con tipografía bordada "Ntf Nonstop", gráfico frontal de rosa roja, emblema de llama lateral y etiqueta tejida inferior.'
  },
  {
    id: 'gacela-02',
    name: 'Hoodie Oversize "Obsidiana"',
    category: 'Hoodies',
    price: 72.0,
    tag: 'BEST SELLER',
    stock: 'Últimas unidades',
    fabric: 'Franela Reactiva 420 GSM · Sin cordones',
    fit: 'Oversize Drop Shoulder',
    sizes: ['S', 'M', 'L', 'XL'],
    image: 'assets/images/garment-2-hoodie.jpg',
    description:
      'Polerón pesado con capucha doble estructurada sin cordones, puños acanalados de alta densidad y bolsillo canguro oculto en negro profundo.'
  },
  {
    id: 'gacela-03',
    name: 'Pantalón Baggy Cargo "Noche"',
    category: 'Pantalones',
    price: 68.0,
    tag: 'LIMITADO',
    stock: 'En stock',
    fabric: 'Drill Pesado 100% Algodón · Mate',
    fit: 'Baggy Wide-Leg / Pinzas en rodilla',
    sizes: ['S', 'M', 'L', 'XL'],
    image: 'assets/images/garment-3-baggy-cargo.jpg',
    description:
      'Pantalón urbano de pierna ancha con pinzas articuladas en rodilla y bolsillos cargo ocultos de perfil limpio para mantener la línea monocroma.'
  },
  {
    id: 'gacela-04',
    name: 'Chaqueta Bomber "Gacela V1"',
    category: 'Chaquetas',
    price: 95.0,
    tag: 'CAPSULE',
    stock: 'Edición Limitada',
    fabric: 'Nylon Técnico Repelente · Cierre Metálico',
    fit: 'Cropped Estructurado',
    sizes: ['S', 'M', 'L', 'XL'],
    image: 'assets/images/garment-4-bomber.jpg',
    description:
      'Chaqueta bomber corta de acabado técnico mate con cierre metálico negro, bolsillos laterales con solapa y forro interior respirable.'
  },
  {
    id: 'gacela-05',
    name: 'Zero Sleeve "Sombra"',
    category: 'Zero Sleeve',
    price: 34.0,
    tag: 'DROP 01',
    stock: 'En stock',
    fabric: 'Jersey Peinado 260 GSM · Acid Wash',
    fit: 'Relaxed Boxy Sin Mangas',
    sizes: ['S', 'M', 'L', 'XL'],
    image: 'assets/images/garment-5-zero-sleeve.jpg',
    description:
      'Prenda sin mangas de sisas amplias y lavado ácido carbón oscuro. Ideal para layering urbano sobre mangas largas o uso individual.'
  },

  /* ============================================================
     NUEVOS DROPS (PLANTILLAS) — 2 por cada categoría de prendas
     Instrucción: Sustituye 'image' por la ruta de tu foto manual
     (ej: 'assets/images/drops/mi-prenda.jpg') cuando la tengas.
     ============================================================ */
  // ── HOODIES (DROP OFICIAL) ──
  {
    id: 'gacela-hoodie-02',
    name: 'Hoodie Boxy "Liberty NTF — Nonstop"',
    category: 'Hoodies',
    price: 68.0,
    tag: 'DROP OFICIAL',
    stock: 'En stock',
    fabric: 'Algodón Frisa Pesada 420 GSM · Rosa Neón',
    fit: 'Boxy Fit / Capucha Estructurada',
    sizes: ['S', 'M', 'L', 'XL'],
    image: 'assets/images/drops/chompa-rosa-frente.jpeg',
    whiteStudio: true,
    gallery: [
      { src: 'assets/images/drops/chompa-rosa-frente.jpeg', fit: 'contain', bg: '#ffffff', pos: '50% 50%', z: 1, alt: 'Vista frontal' },
      { src: 'assets/images/drops/chompa-rosa-atras.jpeg', fit: 'contain', bg: '#ffffff', pos: '50% 50%', z: 1, alt: 'Vista espalda Liberty' }
    ],
    description:
      'Chompa boxy fit en tono rosa neón con estampado frontal "Liberty Ntf / NONSTOP", logos en manga y arte Liberty en la espalda.'
  },

  // ── POLERAS (NUEVOS DROPS OFICIALES) ──
  {
    id: 'gacela-polera-02',
    name: 'Polera Boxy "NTF Facts"',
    category: 'Poleras',
    price: 38.0,
    tag: 'DROP OFICIAL',
    stock: 'En stock',
    fabric: 'Algodón Peinado 280 GSM · Blanco Óptico',
    fit: 'Boxy Oversize / Cuello Rib Grueso',
    sizes: ['S', 'M', 'L', 'XL'],
    image: 'assets/images/drops/facts-blanco-1.jpeg',
    gallery: [
      { src: 'assets/images/drops/facts-blanco-1.jpeg', pos: '50% 50%', z: 1, alt: 'Frente completo' },
      { src: 'assets/images/drops/facts-blanco-4.jpeg', pos: '50% 30%', z: 1, alt: 'Espalda en modelo' },
      { src: 'assets/images/drops/facts-blanco-2.jpeg', pos: '50% 50%', z: 1, alt: 'Detalle relieve NTF FACTS' },
      { src: 'assets/images/drops/facts-blanco-3.jpeg', pos: '50% 50%', z: 1, alt: 'Detalle espalda baja' }
    ],
    description:
      'Polera boxy blanca con tipografía "NONSTOP" desgastada y "NTF FACTS" en relieve negro al pecho, sello posterior minimalista y etiqueta tejida.'
  },
  {
    id: 'gacela-polera-03',
    name: 'Polera Boxy "The Sky is the Limit"',
    category: 'Poleras',
    price: 36.0,
    tag: '3 COLORES',
    stock: 'En stock',
    fabric: 'Algodón Peinado 260 GSM · Frente & Espalda',
    fit: 'Boxy Fit / Hombros caídos',
    sizes: ['S', 'M', 'L', 'XL'],
    image: 'assets/images/drops/casual-polera-negra-blanca.jpeg',
    wideImage: true,
    description:
      'Polera boxy casual con logo ovalado "NTF STUDIOS" en el pecho, etiqueta tejida en el ruedo y gráfico tipográfico "The Sky is the Limit" en espalda.'
  },
  {
    id: 'gacela-polera-04',
    name: 'Polera Boxy "NTF Heart"',
    category: 'Poleras',
    price: 39.0,
    tag: 'NUEVO DROP',
    stock: 'En stock',
    fabric: 'Algodón Heavyweight 280 GSM · Serigrafía HD',
    fit: 'Boxy Fit / Drop Shoulder',
    sizes: ['S', 'M', 'L', 'XL'],
    image: 'assets/images/drops/corazon-polera-negra.jpeg',
    wideImage: true,
    description:
      'Polera boxy con emblema "NTF" en el pecho y corazón protagonista de gran formato en la espalda (versión metálica plata o glossy rosa).'
  },

  // ── CAMISAS ──
  {
    id: 'gacela-camisa-01',
    name: 'Camisa Oversize "Lienzo"',
    category: 'Camisas',
    price: 48.0,
    tag: 'NUEVO DROP',
    stock: 'En stock',
    fabric: 'Popelina Pesada 100% Algodón · Botones Ocultos',
    fit: 'Oversize Square Cut',
    sizes: ['S', 'M', 'L', 'XL'],
    // PLANTILLA: reemplaza por tu foto manual (ej. 'assets/images/drops/camisa-lienzo.jpg')
    image: 'assets/images/drops/plantilla-camisa-lienzo.svg',
    description:
      'Camisa de silueta amplia con tapeta de botones oculta y cuello camisero estructurado de estilo vanguardista.'
  },
  {
    id: 'gacela-camisa-02',
    name: 'Camisa Cubana "Sombra"',
    category: 'Camisas',
    price: 46.0,
    tag: 'NUEVO DROP',
    stock: 'En stock',
    fabric: 'Lino & Algodón Estructurado · Negro Mate',
    fit: 'Relaxed Camp Collar',
    sizes: ['S', 'M', 'L', 'XL'],
    // PLANTILLA: reemplaza por tu foto manual (ej. 'assets/images/drops/camisa-sombra.jpg')
    image: 'assets/images/drops/plantilla-camisa-sombra.svg',
    description:
      'Camisa de cuello camp cubano abierta y corte recto, ideal para capas sobre poleras o uso veraniego.'
  },

  // ── SHORTS ──
  {
    id: 'gacela-short-01',
    name: 'Short Baggy Cargo "Táctico"',
    category: 'Shorts',
    price: 42.0,
    tag: 'NUEVO DROP',
    stock: 'En stock',
    fabric: 'Ripstop Algodón Antidesgarro · Cintura Elástica',
    fit: 'Baggy Knee-Length (Bajo rodilla)',
    sizes: ['S', 'M', 'L', 'XL'],
    // PLANTILLA: reemplaza por tu foto manual (ej. 'assets/images/drops/short-tactico.jpg')
    image: 'assets/images/drops/plantilla-short-tactico.svg',
    description:
      'Short cargo urbano con bolsillos de fuelle 3D, cordón técnico interno y largo holgado contemporáneo.'
  },
  {
    id: 'gacela-short-02',
    name: 'Short Heavy Fleece "Bruma"',
    category: 'Shorts',
    price: 38.0,
    tag: 'NUEVO DROP',
    stock: 'En stock',
    fabric: 'Franela Peinada 380 GSM · Textura Mate',
    fit: 'Relaxed Sweatshort',
    sizes: ['S', 'M', 'L', 'XL'],
    // PLANTILLA: reemplaza por tu foto manual (ej. 'assets/images/drops/short-bruma.jpg')
    image: 'assets/images/drops/plantilla-short-bruma.svg',
    description:
      'Bermuda de franela pesada sin frunce exagerado, tiro caído y bolsillos profundos con costuras reforzadas.'
  },

  // ── PANTALONES ──
  {
    id: 'gacela-pantalon-02',
    name: 'Pantalón Parachute "Asfalto"',
    category: 'Pantalones',
    price: 65.0,
    tag: 'NUEVO DROP',
    stock: 'En stock',
    fabric: 'Nylon Táctico Mate · Tancas Ajustables',
    fit: 'Balloon / Parachute Fit',
    sizes: ['S', 'M', 'L', 'XL'],
    // PLANTILLA: reemplaza por tu foto manual (ej. 'assets/images/drops/pantalon-asfalto.jpg')
    image: 'assets/images/drops/plantilla-pantalon-asfalto.svg',
    description:
      'Pantalón parachute ligero y resistente con ceñidores elásticos en tobillos para regular la silueta.'
  },
  {
    id: 'gacela-pantalon-03',
    name: 'Pantalón Wide-Leg "Pliegues"',
    category: 'Pantalones',
    price: 70.0,
    tag: 'EDICIÓN LIMITADA',
    stock: 'En stock',
    fabric: 'Drill Sarga 340 GSM · Doble Pinza Frontal',
    fit: 'Extra Wide-Leg / Caída Recta',
    sizes: ['S', 'M', 'L', 'XL'],
    // PLANTILLA: reemplaza por tu foto manual (ej. 'assets/images/drops/pantalon-pliegues.jpg')
    image: 'assets/images/drops/plantilla-pantalon-pliegues.svg',
    description:
      'Pantalón sastrero urbano de pernera ancha con caída limpia desde la cintura y dobladillo marcado.'
  },

  // ── CHAQUETAS ──
  {
    id: 'gacela-chaqueta-02',
    name: 'Chaqueta Workwear "Kevlar"',
    category: 'Chaquetas',
    price: 89.0,
    tag: 'NUEVO DROP',
    stock: 'En stock',
    fabric: 'Lona Canvas 100% Algodón · Cuello Corderoy',
    fit: 'Boxy Work Jacket',
    sizes: ['S', 'M', 'L', 'XL'],
    // PLANTILLA: reemplaza por tu foto manual (ej. 'assets/images/drops/chaqueta-kevlar.jpg')
    image: 'assets/images/drops/plantilla-chaqueta-kevlar.svg',
    description:
      'Chaqueta estilo carpintero con cuello en pana contrastada, cierre bidireccional y bolsillos de parche.'
  },
  {
    id: 'gacela-chaqueta-03',
    name: 'Chaqueta Windbreaker "Onyx"',
    category: 'Chaquetas',
    price: 82.0,
    tag: 'NUEVO DROP',
    stock: 'En stock',
    fabric: 'Microfibra Técnica Cortavientos · Repelente',
    fit: 'Loose Hooded Windbreaker',
    sizes: ['S', 'M', 'L', 'XL'],
    // PLANTILLA: reemplaza por tu foto manual (ej. 'assets/images/drops/chaqueta-onyx.jpg')
    image: 'assets/images/drops/plantilla-chaqueta-onyx.svg',
    description:
      'Rompevientos técnico con capucha ajustable, medio cierre y bolsillo canguro central con solapa.'
  },

  // ── ZERO SLEEVE ──
  {
    id: 'gacela-zero-02',
    name: 'Zero Sleeve Ribbed "Phantom"',
    category: 'Zero Sleeve',
    price: 32.0,
    tag: 'NUEVO DROP',
    stock: 'En stock',
    fabric: 'Algodón Rib Canalé 2×2 · 280 GSM',
    fit: 'Structured Tank / Hombro Amplio',
    sizes: ['S', 'M', 'L', 'XL'],
    // PLANTILLA: reemplaza por tu foto manual (ej. 'assets/images/drops/zero-phantom.jpg')
    image: 'assets/images/drops/plantilla-zero-phantom.svg',
    description:
      'Musculosa de punto canalé de alta densidad con hombros anchos y cuello cerrado de perfil sobrio.'
  },
  {
    id: 'gacela-zero-03',
    name: 'Zero Sleeve Muscle "Dusk"',
    category: 'Zero Sleeve',
    price: 35.0,
    tag: 'NUEVO DROP',
    stock: 'En stock',
    fabric: 'Jersey Peinado 260 GSM · Borde Rallado',
    fit: 'Drop Armhole Muscle Tee',
    sizes: ['S', 'M', 'L', 'XL'],
    // PLANTILLA: reemplaza por tu foto manual (ej. 'assets/images/drops/zero-dusk.jpg')
    image: 'assets/images/drops/plantilla-zero-dusk.svg',
    description:
      'Corte de sisa abierta profunda para layering deportivo o veraniego con costuras planas de seguridad.'
  },
  {
    id: 'gacela-acc-01',
    group: 'accesorio',
    name: 'Cinturón "Diamantes"',
    category: 'Cinturones',
    price: 22.0,
    tag: 'DROP OFICIAL',
    stock: 'En stock',
    fabric: 'Cuero sintético negro · Pedrería brillante',
    fit: 'Hebilla western con incrustaciones',
    sizes: ['85 cm', '95 cm', '105 cm'],
    image: 'assets/images/drops/cinturon-diamantes.jpeg',
    whiteStudio: true,
    gallery: [
      { src: 'assets/images/drops/cinturon-diamantes.jpeg', fit: 'contain', bg: '#ffffff', pos: '50% 50%', z: 1, alt: 'Vista general' },
      { src: 'assets/images/drops/cinturon-diamantes.jpeg', pos: '62% 52%', z: 1.5, alt: 'Detalle hebilla y pedrería' }
    ],
    description: 'Cinturón negro con hileras de cristales, remaches metálicos y hebilla estilo western con incrustaciones.'
  },
  {
    id: 'gacela-acc-07',
    group: 'accesorio',
    name: 'Billetera "Monogram Classic"',
    category: 'Billeteras',
    price: 24.0,
    tag: 'DROP OFICIAL',
    stock: 'En stock',
    fabric: 'Cuero texturizado · Patrón monogram dorado',
    fit: 'Formato bi-fold clásico con caja',
    sizes: ['Única'],
    image: 'assets/images/drops/primera-billetera.jpeg',
    gallery: [
      { src: 'assets/images/drops/primera-billetera.jpeg', pos: '50% 50%', z: 1, alt: 'Vista general' },
      { src: 'assets/images/drops/primera-billetera.jpeg', pos: '56% 52%', z: 1.5, alt: 'Detalle textura monogram' }
    ],
    description: 'Billetera bi-fold en acabado café texturizado con patrón monogram clásico, compartimentos para tarjetas y caja de presentación.'
  },
  {
    id: 'gacela-acc-02',
    group: 'accesorio',
    name: 'Cinturón Táctico "Riel"',
    category: 'Cinturones',
    price: 18.0,
    tag: 'BEST SELLER',
    stock: 'En stock',
    fabric: 'Lona técnica · Hebilla metálica negra',
    fit: 'Ajuste libre sobre riel',
    sizes: ['85 cm', '95 cm', '105 cm'],
    image: 'assets/images/acc-2-cinturon-tactico.jpg',
    description: 'Cinturón de lona técnica con textura diagonal y hebilla de metal pesado. Ideal para cargos y pantalones baggy.'
  },
  {
    id: 'gacela-acc-03',
    group: 'accesorio',
    name: 'Gafas Redondas "Noir"',
    category: 'Gafas',
    price: 12.0,
    tag: 'NUEVO',
    stock: 'En stock',
    fabric: 'Acetato negro · Lente UV400',
    fit: 'Montura redonda unisex',
    sizes: ['Única'],
    image: 'assets/images/acc-3-gafas-redondas.jpg',
    description: 'Gafas de montura redonda con lentes oscuros y protección UV400. Un acento retro dentro de la estética urbana.'
  },
  {
    id: 'gacela-acc-04',
    group: 'accesorio',
    name: 'Gafas Shield "Visor"',
    category: 'Gafas',
    price: 16.0,
    tag: 'EDICIÓN LIMITADA',
    stock: 'Últimas unidades',
    fabric: 'Policarbonato · Lente espejado UV400',
    fit: 'Lente envolvente continuo',
    sizes: ['Única'],
    image: 'assets/images/acc-4-gafas-shield.jpg',
    description: 'Lente envolvente de una sola pieza con silueta futurista. Protección UV400 y ajuste liviano.'
  },
  {
    id: 'gacela-acc-05',
    group: 'accesorio',
    name: 'Cadena Cubana "Eslabón"',
    category: 'Cadenas',
    price: 19.0,
    tag: 'BEST SELLER',
    stock: 'En stock',
    fabric: 'Acero inoxidable pulido',
    fit: 'Eslabón grueso 12 mm',
    sizes: ['50 cm', '60 cm'],
    image: 'assets/images/acc-5-cadena-cubana.jpg',
    description: 'Cadena de eslabón cubano en acero inoxidable pulido. No se oxida y mantiene el brillo.'
  },
  {
    id: 'gacela-acc-06',
    group: 'accesorio',
    name: 'Cadena Cruz "Fe"',
    category: 'Cadenas',
    price: 11.0,
    tag: 'NUEVO',
    stock: 'En stock',
    fabric: 'Acero inoxidable · Dije cruz',
    fit: 'Cadena fina 3 mm',
    sizes: ['Única'],
    image: 'assets/images/acc-6-cadena-cruz.jpg',
    description: 'Cadena fina de acero con dije de cruz minimalista. Se combina bien con otras cadenas.'
  }
];

// Galería por prenda: respeta galerías personalizadas y genera fallback para plantillas.
PRODUCTS.forEach((p) => {
  if (Array.isArray(p.gallery) && p.gallery.length) return;
  if (p.wideImage) {
    p.gallery = [
      { src: p.image, fit: 'contain', bg: '#d0d2d7', pos: '50% 50%', z: 1, alt: 'Frente y Espalda' },
      { src: p.image, pos: '12% 50%', z: 1, alt: 'Vista Frontal' },
      { src: p.image, pos: '90% 50%', z: 1, alt: 'Vista Espalda' }
    ];
    return;
  }
  p.gallery = [
    { src: p.image, pos: '50% 50%', z: 1, alt: 'Vista general' },
    { src: p.image, pos: p.group === 'accesorio' ? '50% 45%' : '50% 38%', z: p.group === 'accesorio' ? 1.7 : 1.9, alt: 'Detalle' }
  ];
  if (p.group !== 'accesorio') p.gallery.push({ src: 'assets/images/hero-lookbook.jpg', pos: '50% 50%', z: 1, alt: 'Lookbook' });
});

// Colores por prenda (vista de categoría).
//  - name / hex: nombre y círculo que se muestra.
//  - images: (opcional) fotos REALES de la prenda en ese color. Acepta rutas o { src, pos, z, alt }.
//    Si no hay `images`, se usa la galería base con un tinte de `tint` (vista referencial).
//  Para cambiar las fotos al elegir un color, solo agrega el arreglo `images` de ese color.
const COLOR_PRESETS = {
  'gacela-01': [
    {
      name: 'Negro',
      hex: '#0a0a0a',
      images: [
        { src: 'assets/images/drops/ntf-negro-4.jpeg', pos: '50% 50%', z: 1, alt: 'Frente completo' },
        { src: 'assets/images/drops/ntf-negro-3.jpeg', pos: '50% 50%', z: 1, alt: 'Espalda completa' },
        { src: 'assets/images/drops/ntf-negro-1.jpeg', pos: '50% 50%', z: 1, alt: 'Detalle gráfico y parche' },
        { src: 'assets/images/drops/ntf-negro-2.jpeg', pos: '50% 50%', z: 1, alt: 'Detalle cuello y bordado' }
      ]
    }
  ],
  'gacela-02': [
    { name: 'Negro', hex: '#000000' },
    { name: 'Azul marino', hex: '#1b2f6b', tint: '#1b2f6b' },
    { name: 'Verde oliva', hex: '#4b5a2a', tint: '#4b5a2a' }
  ],
  'gacela-03': [
    { name: 'Negro', hex: '#000000' },
    { name: 'Beige', hex: '#c8b89a', tint: '#9d8f75' },
    { name: 'Gris', hex: '#8d8d8d', tint: '#6f6f6f' }
  ],
  'gacela-04': [
    { name: 'Negro', hex: '#000000' },
    { name: 'Verde militar', hex: '#3f4a2c', tint: '#3f4a2c' },
    { name: 'Azul marino', hex: '#1b2f6b', tint: '#1b2f6b' }
  ],
  'gacela-05': [
    { name: 'Negro', hex: '#000000' },
    { name: 'Blanco', hex: '#ffffff', tint: '#d2d2d2' },
    { name: 'Gris', hex: '#8d8d8d', tint: '#6f6f6f' }
  ],
  // Colores para nuevos drops oficiales
  'gacela-hoodie-02': [
    {
      name: 'Rosa Neón',
      hex: '#ff529b',
      images: [
        { src: 'assets/images/drops/chompa-rosa-frente.jpeg', fit: 'contain', bg: '#ffffff', pos: '50% 50%', z: 1, alt: 'Vista frontal' },
        { src: 'assets/images/drops/chompa-rosa-atras.jpeg', fit: 'contain', bg: '#ffffff', pos: '50% 50%', z: 1, alt: 'Vista espalda Liberty' }
      ]
    }
  ],
  'gacela-acc-01': [
    {
      name: 'Negro / Pedrería',
      hex: '#1a1a1a',
      images: [
        { src: 'assets/images/drops/cinturon-diamantes.jpeg', fit: 'contain', bg: '#ffffff', pos: '50% 50%', z: 1, alt: 'Vista general' },
        { src: 'assets/images/drops/cinturon-diamantes.jpeg', pos: '62% 52%', z: 1.5, alt: 'Detalle hebilla y pedrería' }
      ]
    }
  ],
  'gacela-acc-07': [
    {
      name: 'Café Monogram',
      hex: '#5c4033',
      images: [
        { src: 'assets/images/drops/primera-billetera.jpeg', pos: '50% 50%', z: 1, alt: 'Vista general' },
        { src: 'assets/images/drops/primera-billetera.jpeg', pos: '56% 52%', z: 1.5, alt: 'Detalle textura monogram' }
      ]
    }
  ],
  'gacela-polera-02': [
    {
      name: 'Blanco',
      hex: '#f5f5f5',
      images: [
        { src: 'assets/images/drops/facts-blanco-1.jpeg', pos: '50% 50%', z: 1, alt: 'Frente completo' },
        { src: 'assets/images/drops/facts-blanco-4.jpeg', pos: '50% 30%', z: 1, alt: 'Espalda en modelo' },
        { src: 'assets/images/drops/facts-blanco-2.jpeg', pos: '50% 50%', z: 1, alt: 'Detalle relieve NTF FACTS' },
        { src: 'assets/images/drops/facts-blanco-3.jpeg', pos: '50% 50%', z: 1, alt: 'Detalle espalda baja' }
      ]
    }
  ],
  'gacela-polera-03': [
    {
      name: 'Negro / Blanco',
      hex: 'linear-gradient(135deg, #0c0c0c 55%, #f5f5f5 55%)',
      images: [
        { src: 'assets/images/drops/casual-polera-negra-blanca.jpeg', fit: 'contain', bg: '#d0d2d7', alt: 'Frente y Espalda' },
        { src: 'assets/images/drops/casual-polera-negra-blanca.jpeg', pos: '12% 50%', z: 1, alt: 'Vista Frontal' },
        { src: 'assets/images/drops/casual-polera-negra-blanca.jpeg', pos: '90% 50%', z: 1, alt: 'Vista Espalda' }
      ]
    },
    {
      name: 'Blanco / Azul',
      hex: 'linear-gradient(135deg, #ffffff 55%, #1b3b8c 55%)',
      images: [
        { src: 'assets/images/drops/casual-polera-blanca-azul.jpeg', fit: 'contain', bg: '#cfd2d8', alt: 'Frente y Espalda' },
        { src: 'assets/images/drops/casual-polera-blanca-azul.jpeg', pos: '10% 50%', z: 1, alt: 'Vista Frontal' },
        { src: 'assets/images/drops/casual-polera-blanca-azul.jpeg', pos: '88% 50%', z: 1, alt: 'Vista Espalda' }
      ]
    },
    {
      name: 'Blanco / Rojo',
      hex: 'linear-gradient(135deg, #f0efeb 55%, #c81e1e 55%)',
      images: [
        { src: 'assets/images/drops/casual-polera-blanca-rojo.jpeg', fit: 'contain', bg: '#d5d5d7', alt: 'Frente y Espalda' },
        { src: 'assets/images/drops/casual-polera-blanca-rojo.jpeg', pos: '14% 50%', z: 1, alt: 'Vista Frontal' },
        { src: 'assets/images/drops/casual-polera-blanca-rojo.jpeg', pos: '90% 50%', z: 1, alt: 'Vista Espalda' }
      ]
    }
  ],
  'gacela-polera-04': [
    {
      name: 'Negro / Plata',
      hex: 'linear-gradient(135deg, #0c0c0c 55%, #b5b5b5 55%)',
      images: [
        { src: 'assets/images/drops/corazon-polera-negra.jpeg', fit: 'contain', bg: '#cfd1d6', alt: 'Frente y Espalda' },
        { src: 'assets/images/drops/corazon-polera-negra.jpeg', pos: '4% 50%', z: 1, alt: 'Vista Frontal' },
        { src: 'assets/images/drops/corazon-polera-negra.jpeg', pos: '96% 50%', z: 1, alt: 'Vista Espalda Corazón' }
      ]
    },
    {
      name: 'Blanco / Rosa',
      hex: 'linear-gradient(135deg, #f4f2ee 55%, #f48fb1 55%)',
      images: [
        { src: 'assets/images/drops/corazon-polera-blanca.jpeg', fit: 'contain', bg: '#d0d2d7', alt: 'Frente y Espalda' },
        { src: 'assets/images/drops/corazon-polera-blanca.jpeg', pos: '10% 50%', z: 1, alt: 'Vista Frontal' },
        { src: 'assets/images/drops/corazon-polera-blanca.jpeg', pos: '90% 50%', z: 1, alt: 'Vista Espalda Corazón' }
      ]
    }
  ],
  'gacela-camisa-01': [
    { name: 'Negro', hex: '#0a0a0a' },
    { name: 'Blanco Lienzo', hex: '#f7f7f7', tint: '#dedede' },
    { name: 'Gris Pizarra', hex: '#4b5563', tint: '#4b5563' }
  ],
  'gacela-camisa-02': [
    { name: 'Negro Sombra', hex: '#111111' },
    { name: 'Beige Arena', hex: '#c9bca4', tint: '#b3a68e' },
    { name: 'Verde Sabana', hex: '#48523f', tint: '#48523f' }
  ],
  'gacela-short-01': [
    { name: 'Negro Táctico', hex: '#111111' },
    { name: 'Gris Plomo', hex: '#424242', tint: '#424242' },
    { name: 'Verde Ranger', hex: '#343d2c', tint: '#343d2c' }
  ],
  'gacela-short-02': [
    { name: 'Negro', hex: '#0a0a0a' },
    { name: 'Gris Bruma', hex: '#8a8d91', tint: '#6f7275' },
    { name: 'Azul Petróleo', hex: '#1d2c38', tint: '#1d2c38' }
  ],
  'gacela-pantalon-02': [
    { name: 'Negro Asfalto', hex: '#171717' },
    { name: 'Gris Acero', hex: '#5c636a', tint: '#5c636a' },
    { name: 'Verde Militar', hex: '#383e29', tint: '#383e29' }
  ],
  'gacela-pantalon-03': [
    { name: 'Negro Sastre', hex: '#080808' },
    { name: 'Gris Carbón', hex: '#3e3e3e', tint: '#3e3e3e' },
    { name: 'Marrón Oscuro', hex: '#382a20', tint: '#382a20' }
  ],
  'gacela-chaqueta-02': [
    { name: 'Negro Lona', hex: '#151515' },
    { name: 'Tierra Tostada', hex: '#634832', tint: '#634832' },
    { name: 'Verde Canvas', hex: '#3c4530', tint: '#3c4530' }
  ],
  'gacela-chaqueta-03': [
    { name: 'Negro Onyx', hex: '#0b0b0b' },
    { name: 'Gris Reflectivo', hex: '#a3a3a3', tint: '#8a8a8a' },
    { name: 'Azul Tormenta', hex: '#1c2836', tint: '#1c2836' }
  ],
  'gacela-zero-02': [
    { name: 'Negro Phantom', hex: '#0a0a0a' },
    { name: 'Blanco Óptico', hex: '#ffffff', tint: '#d8d8d8' },
    { name: 'Gris Lavado', hex: '#787878', tint: '#606060' }
  ],
  'gacela-zero-03': [
    { name: 'Negro Carbón', hex: '#131313' },
    { name: 'Gris Dusk', hex: '#585858', tint: '#585858' },
    { name: 'Verde Oliva', hex: '#444a36', tint: '#444a36' }
  ]
};
PRODUCTS.forEach((p) => { if (COLOR_PRESETS[p.id]) p.colors = COLOR_PRESETS[p.id]; });

const GARMENTS = PRODUCTS.filter((p) => p.group !== 'accesorio');
const ACCESSORIES = PRODUCTS.filter((p) => p.group === 'accesorio');

// Estado de la aplicación
const state = {
  activeCategory: 'all',
  searchQuery: '',
  accCategory: 'all',
  sortOrder: 'featured',
  selectedSizes: Object.fromEntries(PRODUCTS.map((p) => [p.id, StockStore.firstAvailable(p.id, p.sizes, 'M')])),
  selectedColors: {},   // id de prenda -> nombre de color (vista de categoría)
  catView: { open: false, category: null, slides: {} },
  cart: loadCartFromStorage(),
  promoApplied: false,
  mapZoom: 1,
  routeVisible: true
};

// ============================================================
// UTILIDADES
// ============================================================
function formatMoney(amount) {
  return `$${amount.toFixed(2)}`;
}

function buildWhatsAppUrl(message) {
  const fullPhone = `${WHATSAPP_COUNTRY_CODE}${WHATSAPP_NUMBER}`;
  return `https://wa.me/${fullPhone}?text=${encodeURIComponent(message)}`;
}

function loadCartFromStorage() {
  try {
    const raw = localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveCartToStorage() {
  try {
    localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(state.cart));
  } catch {
    // Ignorar errores de almacenamiento si el navegador restringe localStorage
  }
}

function showToast(text) {
  const container = document.getElementById('toastContainer');
  if (!container) return;

  const toast = document.createElement('div');
  toast.className = 'toast';
  toast.textContent = text;
  container.appendChild(toast);

  setTimeout(() => {
    toast.remove();
  }, 2800);
}

function waIconSvg() {
  return `
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" aria-hidden="true">
      <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"></path>
    </svg>
  `;
}

// ============================================================
// RENDERIZADO DEL CATÁLOGO
// ============================================================
function getFilteredProducts() {
  const query = state.searchQuery.trim().toLowerCase();

  let list = GARMENTS.filter((product) => {
    const matchesCategory =
      state.activeCategory === 'all' || product.category === state.activeCategory;
    const matchesSearch =
      !query ||
      product.name.toLowerCase().includes(query) ||
      product.category.toLowerCase().includes(query) ||
      product.fabric.toLowerCase().includes(query) ||
      product.description.toLowerCase().includes(query);
    return matchesCategory && matchesSearch;
  });

  if (state.sortOrder === 'price-asc') {
    list = [...list].sort((a, b) => a.price - b.price);
  } else if (state.sortOrder === 'price-desc') {
    list = [...list].sort((a, b) => b.price - a.price);
  }

  return list;
}

function buildProductCard(product) {
  const selectedSize = StockStore.firstAvailable(product.id, product.sizes, state.selectedSizes[product.id] || 'M');
  const soldOutAll = StockStore.total(product.id, product.sizes) === 0;
  const sizeButtons = product.sizes
    .map(
      (size) => `
            <button
              type="button"
              class="size-btn ${size === selectedSize ? 'active' : ''} ${StockStore.get(product.id, size) <= 0 ? 'is-soldout' : ''}"
              ${StockStore.get(product.id, size) <= 0 ? 'disabled title="Agotado"' : ''}
              data-action="select-size"
              data-product-id="${product.id}"
              data-size="${size}"
              aria-pressed="${size === selectedSize}"
            >
              ${size}
            </button>
          `
    )
    .join('');

  const waMessage = `Hola GACELA, quiero consultar disponibilidad de "${product.name}" en talla ${selectedSize} (${formatMoney(product.price)}).`;

  return `
        <article class="product-card" data-product-id="${product.id}">
          <div class="product-media">
            <span class="product-tag">${product.tag}</span>
            <button
              type="button"
              class="quickview-trigger"
              data-action="quick-view"
              data-product-id="${product.id}"
            >
              Vista rápida
            </button>
            <img
              src="${product.image}"
              alt="${product.name} — ${product.fabric}"
              class="product-img${product.wideImage ? ' is-wide' : ''}${product.whiteStudio ? ' is-white-studio' : ''}"
              loading="lazy"
              data-action="quick-view"
              data-product-id="${product.id}"
              style="cursor: pointer;"
            />
          </div>

          <div class="product-body">
            <div class="product-meta-top">
              <span class="product-category">${product.category}</span>
              <span class="product-stock">${product.stock}</span>
            </div>

            <h3 class="product-title">${product.name}</h3>
            <p class="product-spec">${product.fabric}</p>

            <div class="product-price-row">
              <span class="product-price">${formatMoney(product.price)}</span>
              ${product.colors && product.colors.length > 1 ? `
                <span class="card-swatches" title="${product.colors.length} colores disponibles">
                  ${product.colors.map((c) => `<span class="card-swatch-dot" style="background:${c.hex}" aria-label="${c.name}"></span>`).join('')}
                </span>
              ` : ''}
            </div>

            <div class="size-row" role="group" aria-label="Tallas para ${product.name}">
              <span class="size-label">Talla:</span>
              ${sizeButtons}
            </div>

            <div class="product-actions">
              <button
                type="button"
                class="btn btn-primary btn-card-add"
                data-action="add-to-cart"
                data-product-id="${product.id}"
                ${soldOutAll ? 'disabled' : ''}
              >
                ${soldOutAll ? 'Agotado' : 'Agregar al Carrito'}
              </button>
              <a
                href="${buildWhatsAppUrl(waMessage)}"
                target="_blank"
                rel="noopener noreferrer"
                class="btn-card-wa"
                title="Consultar prenda por WhatsApp ${WHATSAPP_NUMBER}"
                aria-label="Consultar ${product.name} por WhatsApp"
              >
                ${waIconSvg()}
              </a>
            </div>
          </div>
        </article>
      `;
}

function renderAccessories() {
  const grid = document.getElementById('accGrid');
  if (!grid) return;
  const list = ACCESSORIES.filter((p) => state.accCategory === 'all' || p.category === state.accCategory);
  const count = document.getElementById('accResultCount');
  if (count) count.textContent = `Mostrando ${list.length} de ${ACCESSORIES.length} accesorios`;
  grid.innerHTML = list.map(buildProductCard).join('');
  document.querySelectorAll('.acc-pill').forEach((b) => {
    const on = b.dataset.acc === state.accCategory;
    b.classList.toggle('active', on);
    b.setAttribute('aria-selected', String(on));
  });
}

function renderCatalog() {
  renderAccessories();
  const grid = document.getElementById('productGrid');
  const emptyState = document.getElementById('emptyCatalogState');
  const countEl = document.getElementById('catalogResultCount');
  if (!grid || !emptyState || !countEl) return;

  const filtered = getFilteredProducts();
  countEl.textContent = `Mostrando ${filtered.length} de ${GARMENTS.length} prendas`;

  if (filtered.length === 0) {
    grid.innerHTML = '';
    emptyState.hidden = false;
    return;
  }

  emptyState.hidden = true;

  const cardsHtml = filtered.map(buildProductCard).join('');

  // Tarjeta editorial complementaria cuando se muestran todas las 5 prendas
  const editorialCardHtml =
    filtered.length === GARMENTS.length
      ? `
        <aside class="editorial-promo-card">
          <div>
            <span class="editorial-promo-code">SERVICIO PERSONALIZADO</span>
            <h3 class="editorial-promo-title">¿DUDAS CON TU TALLA O COMBINACIÓN?</h3>
            <p class="editorial-promo-text">
              Nuestro equipo te asesora en vivo sobre calce boxy fit, medidas reales y envíos
              inmediatos por WhatsApp.
            </p>
          </div>
          <div class="editorial-promo-actions">
            <a
              href="${buildWhatsAppUrl('Hola GACELA, necesito asesoría para elegir mi talla.')}"
              target="_blank"
              rel="noopener noreferrer"
              class="btn btn-primary btn-full"
            >
              ${waIconSvg()}
              <span>Asesoría WhatsApp · ${WHATSAPP_NUMBER}</span>
            </a>
            <button type="button" class="btn btn-outline btn-full" id="inlineSizeGuideBtn">
              Ver Tabla de Medidas
            </button>
          </div>
        </aside>
      `
      : '';

  grid.innerHTML = cardsHtml + editorialCardHtml;

  const inlineGuideBtn = document.getElementById('inlineSizeGuideBtn');
  if (inlineGuideBtn) {
    inlineGuideBtn.addEventListener('click', openSizeGuideModal);
  }
}

// ============================================================
// CARRITO DE COMPRAS
// ============================================================
function getColor(product, name) {
  return product.colors?.find((c) => c.name === name) || null;
}

function addToCart(productId, sizeOverride, colorOverride) {
  const product = PRODUCTS.find((p) => p.id === productId);
  if (!product) return;

  const size = sizeOverride || state.selectedSizes[productId] || 'M';
  const colorName = colorOverride || product.colors?.[0]?.name || '';
  const colorObj = getColor(product, colorName);
  // El stock es por talla: se suma lo que ya hay en el carrito en cualquier color
  const inCart = state.cart.filter((i) => i.id === productId && i.size === size).reduce((a, i) => a + i.quantity, 0);
  if (StockStore.get(productId, size) <= inCart) {
    showToast(`Sin stock suficiente en talla ${size}`);
    return;
  }
  const existing = state.cart.find((item) => item.id === productId && item.size === size && (item.color || '') === colorName);

  if (existing) {
    existing.quantity += 1;
  } else {
    state.cart.push({
      id: product.id,
      name: product.name,
      price: product.price,
      image: colorObj?.images?.length ? slideSrc(colorObj.images[0]) : product.image,
      size,
      color: colorName,
      swatch: colorObj?.hex || '',
      quantity: 1
    });
  }

  saveCartToStorage();
  renderCart();
  showToast(`Agregado: ${product.name} (${[colorName, size].filter(Boolean).join(' · ')})`);
  openCartDrawer();
}

function updateCartQuantity(index, delta) {
  const item = state.cart[index];
  if (!item) return;

  const sameSizeQty = state.cart.filter((i) => i.id === item.id && i.size === item.size).reduce((a, i) => a + i.quantity, 0);
  if (delta > 0 && sameSizeQty + delta > StockStore.get(item.id, item.size)) {
    showToast('No hay más unidades disponibles');
    return;
  }
  item.quantity += delta;
  if (item.quantity <= 0) {
    state.cart.splice(index, 1);
  }

  saveCartToStorage();
  renderCart();
}

function removeCartItem(index) {
  state.cart.splice(index, 1);
  saveCartToStorage();
  renderCart();
}

function calculateCartTotals() {
  const subtotal = state.cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const discount = state.promoApplied ? subtotal * PROMO_DISCOUNT_RATE : 0;
  const total = Math.max(0, subtotal - discount);
  const totalCount = state.cart.reduce((sum, item) => sum + item.quantity, 0);

  return { subtotal, discount, total, totalCount };
}

function renderCart() {
  const badge = document.getElementById('cartCountBadge');
  const drawerCount = document.getElementById('cartDrawerCount');
  const itemsContainer = document.getElementById('cartItemsContainer');
  const footer = document.getElementById('cartFooter');
  const shippingText = document.getElementById('shippingProgressText');
  const shippingBar = document.getElementById('shippingProgressBar');
  const subtotalEl = document.getElementById('cartSubtotalValue');
  const discountRow = document.getElementById('cartDiscountRow');
  const discountEl = document.getElementById('cartDiscountValue');
  const totalEl = document.getElementById('cartTotalValue');

  if (!itemsContainer || !footer) return;

  const { subtotal, discount, total, totalCount } = calculateCartTotals();

  if (badge) badge.textContent = String(totalCount);
  if (drawerCount) drawerCount.textContent = String(totalCount);

  // Barra de envío gratis
  const progressPct = Math.min(100, (subtotal / FREE_SHIPPING_THRESHOLD) * 100);
  if (shippingBar) shippingBar.style.width = `${progressPct}%`;
  if (shippingText) {
    if (subtotal === 0) {
      shippingText.textContent = `Agrega ${formatMoney(FREE_SHIPPING_THRESHOLD)} para obtener envío gratis`;
    } else if (subtotal < FREE_SHIPPING_THRESHOLD) {
      const remaining = FREE_SHIPPING_THRESHOLD - subtotal;
      shippingText.textContent = `Te faltan ${formatMoney(remaining)} para envío gratis`;
    } else {
      shippingText.textContent = '¡Envío gratis desbloqueado en tu pedido!';
    }
  }

  if (state.cart.length === 0) {
    itemsContainer.innerHTML = `
      <div class="cart-empty-state">
        <p>Tu carrito está vacío por ahora. Explora nuestras prendas disponibles.</p>
        <button type="button" class="btn btn-outline" id="emptyCartExploreBtn">
          Explorar Catálogo
        </button>
      </div>
    `;
    footer.hidden = true;

    const exploreBtn = document.getElementById('emptyCartExploreBtn');
    if (exploreBtn) {
      exploreBtn.addEventListener('click', () => {
        closeAllPanels();
        document.getElementById('catalogo')?.scrollIntoView({ behavior: 'smooth' });
      });
    }
    return;
  }

  footer.hidden = false;

  itemsContainer.innerHTML = state.cart
    .map(
      (item, index) => `
        <div class="cart-item">
          <img src="${item.image}" alt="${item.name}" class="cart-item-img" />
          <div class="cart-item-info">
            <div>
              <div class="cart-item-top">
                <span class="cart-item-title">${item.name}</span>
                <button
                  type="button"
                  class="cart-item-remove"
                  data-cart-action="remove"
                  data-index="${index}"
                >
                  Quitar
                </button>
              </div>
              <p class="cart-item-meta">Talla: <strong>${item.size}</strong>${item.color ? ` · Color: <span class="cart-swatch" style="background:${item.swatch || '#000'}"></span><strong>${item.color}</strong>` : ''}</p>
            </div>

            <div class="cart-item-bottom">
              <div class="qty-control">
                <button
                  type="button"
                  class="qty-btn"
                  data-cart-action="dec"
                  data-index="${index}"
                  aria-label="Disminuir cantidad"
                >
                  −
                </button>
                <span class="qty-value">${item.quantity}</span>
                <button
                  type="button"
                  class="qty-btn"
                  data-cart-action="inc"
                  data-index="${index}"
                  aria-label="Aumentar cantidad"
                >
                  +
                </button>
              </div>
              <span class="cart-item-price">${formatMoney(item.price * item.quantity)}</span>
            </div>
          </div>
        </div>
      `
    )
    .join('');

  if (subtotalEl) subtotalEl.textContent = formatMoney(subtotal);
  if (discountRow && discountEl) {
    discountRow.hidden = !state.promoApplied;
    discountEl.textContent = `-${formatMoney(discount)}`;
  }
  if (totalEl) totalEl.textContent = formatMoney(total);
}

// ============================================================
// DRAWERS Y MODALES
// ============================================================
function closeAllPanels() {
  const cartDrawer = document.getElementById('cartDrawer');
  const cartBackdrop = document.getElementById('cartBackdrop');
  const mobileDrawer = document.getElementById('mobileNavDrawer');
  const mobileBackdrop = document.getElementById('mobileNavBackdrop');
  const mobileToggle = document.getElementById('mobileMenuToggle');
  const modalBackdrop = document.getElementById('modalBackdrop');
  const quickViewModal = document.getElementById('quickViewModal');
  const infoModal = document.getElementById('infoModal');

  cartDrawer?.classList.remove('is-open');
  cartDrawer?.setAttribute('aria-hidden', 'true');
  if (cartBackdrop) cartBackdrop.hidden = true;

  mobileDrawer?.classList.remove('is-open');
  mobileDrawer?.setAttribute('aria-hidden', 'true');
  if (mobileBackdrop) mobileBackdrop.hidden = true;
  mobileToggle?.setAttribute('aria-expanded', 'false');

  if (modalBackdrop) modalBackdrop.hidden = true;
  if (quickViewModal) quickViewModal.hidden = true;
  if (infoModal) infoModal.hidden = true;

  // Si la vista de categoría sigue abierta, el fondo no debe volver a hacer scroll
  document.body.classList.toggle('no-scroll', !!state.catView.open);
}

function openCartDrawer() {
  closeAllPanels();
  const drawer = document.getElementById('cartDrawer');
  const backdrop = document.getElementById('cartBackdrop');
  if (!drawer || !backdrop) return;

  backdrop.hidden = false;
  drawer.classList.add('is-open');
  drawer.setAttribute('aria-hidden', 'false');
  document.body.classList.add('no-scroll');
}

function openMobileNav() {
  closeAllPanels();
  const drawer = document.getElementById('mobileNavDrawer');
  const backdrop = document.getElementById('mobileNavBackdrop');
  const toggle = document.getElementById('mobileMenuToggle');
  if (!drawer || !backdrop) return;

  backdrop.hidden = false;
  drawer.classList.add('is-open');
  drawer.setAttribute('aria-hidden', 'false');
  toggle?.setAttribute('aria-expanded', 'true');
  document.body.classList.add('no-scroll');
}

function initGallery(root, start, onChange) {
  const track = root.querySelector('.g-track');
  const dots = [...root.querySelectorAll('.g-dot')];
  if (!track) return;
  const go = (i) => track.scrollTo({ left: i * track.clientWidth, behavior: 'smooth' });
  const mark = () => {
    const i = Math.round(track.scrollLeft / (track.clientWidth || 1));
    dots.forEach((d, k) => d.classList.toggle('on', k === i));
    onChange?.(i);
  };
  track.scrollLeft = start * track.clientWidth;
  mark();
  track.addEventListener('scroll', mark, { passive: true });
  root.querySelector('.g-prev')?.addEventListener('click', () => go(Math.max(0, Math.round(track.scrollLeft / track.clientWidth) - 1)));
  root.querySelector('.g-next')?.addEventListener('click', () => go(Math.min(dots.length - 1, Math.round(track.scrollLeft / track.clientWidth) + 1)));
  dots.forEach((d, k) => d.addEventListener('click', () => go(k)));
  let x0 = null; // arrastre con mouse en escritorio
  track.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse') x0 = e.clientX; });
  window.addEventListener('pointerup', (e) => {
    if (x0 === null) return;
    const dx = e.clientX - x0; x0 = null;
    if (Math.abs(dx) > 40) go(Math.max(0, Math.min(dots.length - 1, Math.round(track.scrollLeft / track.clientWidth) + (dx < 0 ? 1 : -1))));
  });
}

function openQuickViewModal(productId) {
  const product = PRODUCTS.find((p) => p.id === productId);
  const modal = document.getElementById('quickViewModal');
  const backdrop = document.getElementById('modalBackdrop');
  const body = document.getElementById('quickViewBody');
  if (!product || !modal || !backdrop || !body) return;

  closeAllPanels();
  let activeSize = StockStore.firstAvailable(product.id, product.sizes, state.selectedSizes[product.id] || 'M');
  const colors = product.colors || [];
  let activeColorName = state.selectedColors[product.id] || colors[0]?.name || '';
  let slideIdx = 0;

  const renderQuickViewContent = () => {
    const colorObj = getColor(product, activeColorName);
    const slides = getColorSlides(product, colorObj);
    if (slideIdx >= slides.length) slideIdx = 0;

    const sizeBtns = product.sizes
      .map(
        (size) => `
          <button
            type="button"
            class="size-btn ${size === activeSize ? 'active' : ''} ${StockStore.get(product.id, size) <= 0 ? 'is-soldout' : ''}"
            ${StockStore.get(product.id, size) <= 0 ? 'disabled title="Agotado"' : ''}
            data-qv-size="${size}"
          >
            ${size}
          </button>
        `
      )
      .join('');

    const colorsHtml = colors.length ? `
      <div class="cv-colors" role="group" aria-label="Colores de ${product.name}">
        <span class="size-label">Color: <strong class="cv-color-name">${activeColorName}</strong></span>
        <div class="cv-swatches">
          ${colors.map((c) => `
            <button type="button" class="cv-swatch ${c.name === activeColorName ? 'active' : ''}" style="background:${c.hex}"
              data-qv-color="${c.name}" title="${c.name}" aria-label="Color ${c.name}" aria-pressed="${c.name === activeColorName}"></button>`).join('')}
        </div>
      </div>` : '';

    const stockNow = StockStore.get(product.id, activeSize);
    const waMsg = `Hola GACELA, me interesa "${product.name}"${activeColorName ? ` en color ${activeColorName}` : ''}, talla ${activeSize} (${formatMoney(product.price)}).`;

    body.innerHTML = `
      <div class="gallery">
        <div class="g-track">${slides.map((g) => `<div class="g-slide"><img src="${g.src}" alt="${product.name} — ${g.alt}" style="object-fit:${g.fit || 'cover'};object-position:${g.pos};transform:scale(${g.z})${g.bg ? `;background:${g.bg}` : ''}" draggable="false" />${g.tint ? `<span class="g-tint" style="background:${g.tint}" aria-hidden="true"></span>` : ''}</div>`).join('')}</div>
        ${slides.length > 1 ? `<button type="button" class="g-nav g-prev" aria-label="Imagen anterior">←</button><button type="button" class="g-nav g-next" aria-label="Imagen siguiente">→</button>` : ''}
        ${slides.length > 1 ? `<div class="g-dots">${slides.map((_, i) => `<button type="button" class="g-dot" data-dot="${i}" aria-label="Imagen ${i + 1}"></button>`).join('')}</div>` : ''}
      </div>
      <div>
        <span class="section-kicker">${product.category} · ${product.tag}</span>
        <h2 class="qv-title" id="qvTitle">${product.name}</h2>
        <p class="qv-price">${formatMoney(product.price)}</p>
        <p class="qv-desc">${product.description}</p>

        <div class="qv-specs">
          <div><strong>Material:</strong> ${product.fabric}</div>
          <div><strong>${product.group === 'accesorio' ? 'Detalle' : 'Calce'}:</strong> ${product.fit}</div>
          <div><strong>Disponibilidad:</strong> ${stockNow <= 0 ? 'Agotado en esta talla' : stockNow <= 3 ? `¡Quedan solo ${stockNow}!` : 'En stock'}</div>
        </div>

        ${colorsHtml}

        <div class="size-row">
          <span class="size-label">Talla:</span>
          ${sizeBtns}
        </div>

        <div class="qv-actions">
          <button type="button" class="btn btn-primary btn-full" id="qvAddToCartBtn" ${stockNow <= 0 ? 'disabled' : ''}>
            ${stockNow <= 0 ? 'Agotado' : `Agregar al Carrito — ${formatMoney(product.price)}`}
          </button>
          <button type="button" class="btn btn-outline btn-full" id="qvBuyNowBtn" ${stockNow <= 0 ? 'disabled' : ''}>Comprar ahora</button>
          <a
            href="${buildWhatsAppUrl(waMsg)}"
            target="_blank"
            rel="noopener noreferrer"
            class="btn btn-outline btn-full"
          >
            ${waIconSvg()}
            <span>Consultar por WhatsApp (${WHATSAPP_NUMBER})</span>
          </a>
        </div>
      </div>
    `;

    body.querySelectorAll('[data-qv-size]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeSize = btn.getAttribute('data-qv-size');
        state.selectedSizes[product.id] = activeSize;
        renderCatalog();
        renderQuickViewContent();
      });
    });

    body.querySelectorAll('[data-qv-color]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeColorName = btn.getAttribute('data-qv-color');
        state.selectedColors[product.id] = activeColorName;
        slideIdx = 0;
        renderQuickViewContent();
      });
    });

    document.getElementById('qvAddToCartBtn')?.addEventListener('click', () => {
      addToCart(product.id, activeSize, activeColorName);
    });
    document.getElementById('qvBuyNowBtn')?.addEventListener('click', () => {
      if (!state.cart.some((i) => i.id === product.id && i.size === activeSize && (i.color || '') === activeColorName)) {
        addToCart(product.id, activeSize, activeColorName);
      }
      GacelaPay.open();
    });
    initGallery(body, slideIdx, (i) => (slideIdx = i));
  };
  window.__qvRefresh = () => { if (!modal.hidden) renderQuickViewContent(); };

  renderQuickViewContent();
  backdrop.hidden = false;
  modal.hidden = false;
  document.body.classList.add('no-scroll');
}

function openInfoModal(title, htmlContent) {
  const modal = document.getElementById('infoModal');
  const backdrop = document.getElementById('modalBackdrop');
  const body = document.getElementById('infoModalBody');
  if (!modal || !backdrop || !body) return;

  closeAllPanels();

  body.innerHTML = `
    <span class="section-kicker">GACELA STORE</span>
    <h2 class="qv-title" id="infoModalTitle">${title}</h2>
    ${htmlContent}
  `;

  backdrop.hidden = false;
  modal.hidden = false;
  document.body.classList.add('no-scroll');
}

function openSizeGuideModal() {
  openInfoModal(
    'Guía de Tallas Boxy & Oversize',
    `
      <p class="qv-desc">
        Nuestras siluetas presentan caída amplia contemporánea. Medidas referenciales en centímetros (cm):
      </p>
      <table class="size-table">
        <thead>
          <tr>
            <th>Talla</th>
            <th>Pecho (cm)</th>
            <th>Largo Sup. (cm)</th>
            <th>Cintura Cargo (cm)</th>
          </tr>
        </thead>
        <tbody>
          <tr><td>S</td><td>56</td><td>68</td><td>74 – 78</td></tr>
          <tr><td>M</td><td>59</td><td>71</td><td>80 – 84</td></tr>
          <tr><td>L</td><td>62</td><td>74</td><td>86 – 90</td></tr>
          <tr><td>XL</td><td>65</td><td>77</td><td>92 – 96</td></tr>
        </tbody>
      </table>
      <a
        href="${buildWhatsAppUrl('Hola GACELA, quisiera ayuda para elegir mi talla exacta.')}"
        target="_blank"
        rel="noopener noreferrer"
        class="btn btn-primary btn-full"
      >
        ${waIconSvg()}
        <span>Consultar talla por WhatsApp · ${WHATSAPP_NUMBER}</span>
      </a>
    `
  );
}

// ============================================================
// CHECKOUT WHATSAPP Y DEMO
// ============================================================
function handleWhatsAppCheckout() {
  if (state.cart.length === 0) return;

  const { subtotal, discount, total } = calculateCartTotals();
  const lines = state.cart.map(
    (item, idx) =>
      `${idx + 1}. ${item.name} (Talla ${item.size}${item.color ? ', ' + item.color : ''}) x${item.quantity} — ${formatMoney(item.price * item.quantity)}`
  );

  const summaryParts = [
    'Hola GACELA! Quiero realizar el siguiente pedido desde su tienda web:',
    '',
    ...lines,
    '',
    `Subtotal: ${formatMoney(subtotal)}`
  ];

  if (state.promoApplied) {
    summaryParts.push(`Descuento (${PROMO_CODE}): -${formatMoney(discount)}`);
  }

  summaryParts.push(`Total estimado: ${formatMoney(total)}`);
  summaryParts.push('Por favor indíquenme los datos de pago y envío. Gracias.');

  window.open(buildWhatsAppUrl(summaryParts.join('\n')), '_blank', 'noopener,noreferrer');
}

function handleDemoCheckout() {
  if (state.cart.length === 0) return;
  GacelaPay.open();
}

// ============================================================
// CROQUIS INTERACTIVO (TARIJA Y BERMEJO)
// ============================================================
function setupCroquisInstance({ svgId, labelId, routeId, toggleBtnId, zoomInId, zoomOutId, resetId, defaultPinId, panelSel, defaultLabel }) {
  const svg = document.getElementById(svgId);
  const activeLabel = document.getElementById(labelId);
  const routePath = document.getElementById(routeId);
  const toggleRouteBtn = document.getElementById(toggleBtnId);
  const zoomInBtn = document.getElementById(zoomInId);
  const zoomOutBtn = document.getElementById(zoomOutId);
  const resetBtn = document.getElementById(resetId);
  const panel = document.querySelector(panelSel);

  if (!svg || !panel) return;

  let zoom = 1;
  let routeVisible = true;

  const pins = panel.querySelectorAll('.map-pin');
  const chips = panel.querySelectorAll('.legend-chip');

  function focusPin(pinId) {
    pins.forEach((p) => {
      const match = p.getAttribute('data-pin-id') === pinId;
      p.classList.toggle('active', match);
      if (match && activeLabel) {
        activeLabel.textContent = p.getAttribute('data-label') || defaultLabel;
      }
    });

    chips.forEach((chip) => {
      chip.classList.toggle('active', chip.getAttribute('data-focus-pin') === pinId);
    });
  }

  pins.forEach((pin) => {
    const id = pin.getAttribute('data-pin-id');
    pin.addEventListener('click', () => focusPin(id));
    pin.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        focusPin(id);
      }
    });
  });

  chips.forEach((chip) => {
    chip.addEventListener('click', () => {
      focusPin(chip.getAttribute('data-focus-pin'));
    });
  });

  function applyZoom() {
    svg.style.transform = `scale(${zoom})`;
  }

  zoomInBtn?.addEventListener('click', () => {
    zoom = Math.min(1.55, Number((zoom + 0.15).toFixed(2)));
    applyZoom();
  });

  zoomOutBtn?.addEventListener('click', () => {
    zoom = Math.max(1, Number((zoom - 0.15).toFixed(2)));
    applyZoom();
  });

  resetBtn?.addEventListener('click', () => {
    zoom = 1;
    applyZoom();
    focusPin(defaultPinId);
  });

  toggleRouteBtn?.addEventListener('click', () => {
    routeVisible = !routeVisible;
    routePath?.classList.toggle('is-hidden', !routeVisible);
    toggleRouteBtn.classList.toggle('active', routeVisible);
  });
}

function initCroquisMap() {
  // Sucursal Tarija
  setupCroquisInstance({
    svgId: 'croquisSvg',
    labelId: 'croquisActiveLabel',
    routeId: 'pedestrianRoute',
    toggleBtnId: 'toggleRouteBtn',
    zoomInId: 'zoomInMapBtn',
    zoomOutId: 'zoomOutMapBtn',
    resetId: 'resetMapBtn',
    defaultPinId: 'gacela',
    panelSel: '[data-panel="tarija"]',
    defaultLabel: 'Gacela vip — Calle Colón entre Ingavi y 15 de Abril, Tarija'
  });

  // Sucursal Bermejo
  setupCroquisInstance({
    svgId: 'croquisSvgBermejo',
    labelId: 'croquisActiveLabelBermejo',
    routeId: 'pedestrianRouteBermejo',
    toggleBtnId: 'toggleRouteBtnBermejo',
    zoomInId: 'zoomInMapBtnBermejo',
    zoomOutId: 'zoomOutMapBtnBermejo',
    resetId: 'resetMapBtnBermejo',
    defaultPinId: 'gacela-bermejo',
    panelSel: '[data-panel="bermejo"]',
    defaultLabel: 'Gacela — Av. Germán Busch e/ C. Gualberto Villarroel y Mariscal Santa Cruz, Bermejo'
  });
}


// ============================================================
// VISTA DE CATEGORÍA — todas las prendas de una categoría con
// slider por prenda, colores, tallas y acciones de compra
// ============================================================
function slideSrc(g) { return typeof g === 'string' ? g : g.src; }

function normalizeSlide(g, i) {
  return typeof g === 'string'
    ? { src: g, pos: '50% 50%', z: 1, alt: `Vista ${i + 1}` }
    : { pos: '50% 50%', z: 1, alt: `Vista ${i + 1}`, ...g };
}

// Fotos del slider según el color elegido
function getColorSlides(product, colorObj) {
  if (colorObj?.images?.length) return colorObj.images.map(normalizeSlide);
  const tint = colorObj?.tint && colorObj.tint !== '#000000' ? colorObj.tint : '';
  return product.gallery.map((g) => ({ ...g, tint }));
}

function getCategoryProducts(cat) {
  if (cat === 'Accesorios') return ACCESSORIES;
  return GARMENTS.filter((p) => p.category === cat);
}

function buildCategoryItem(product) {
  const sizes = product.sizes;
  const size = StockStore.firstAvailable(product.id, sizes, state.selectedSizes[product.id] || 'M');
  state.selectedSizes[product.id] = size;
  const colors = product.colors || [];
  const colorName = state.selectedColors[product.id] || colors[0]?.name || '';
  const colorObj = getColor(product, colorName);
  const slides = getColorSlides(product, colorObj);
  const slideIdx = Math.min(state.catView.slides[product.id] || 0, slides.length - 1);
  const stockNow = StockStore.get(product.id, size);
  const soldOutAll = StockStore.total(product.id, sizes) === 0;
  const availability = soldOutAll ? 'Agotado' : stockNow <= 0 ? 'Agotado en esta talla' : stockNow <= 3 ? `¡Quedan solo ${stockNow}!` : 'En stock';
  const waMsg = `Hola GACELA, quiero consultar por "${product.name}"${colorName ? ` en color ${colorName}` : ''}, talla ${size} (${formatMoney(product.price)}).`;

  const slidesHtml = slides.map((g) => `
    <div class="g-slide">
      <img src="${g.src}" alt="${product.name}${colorName ? ' — ' + colorName : ''} — ${g.alt}" style="object-fit:${g.fit || 'cover'};object-position:${g.pos};transform:scale(${g.z})${g.bg ? `;background:${g.bg}` : ''}" draggable="false" />
      ${g.tint ? `<span class="g-tint" style="background:${g.tint}" aria-hidden="true"></span>` : ''}
    </div>`).join('');

  const dotsHtml = slides.length > 1
    ? `<div class="cv-dots">${slides.map((_, i) => `<button type="button" class="cv-dot" data-dot="${i}" aria-label="Imagen ${i + 1}"></button>`).join('')}</div>`
    : '';

  const colorsHtml = colors.length ? `
    <div class="cv-colors" role="group" aria-label="Colores de ${product.name}">
      <span class="size-label">Color: <strong class="cv-color-name">${colorName}</strong></span>
      <div class="cv-swatches">
        ${colors.map((c) => `
          <button type="button" class="cv-swatch ${c.name === colorName ? 'active' : ''}" style="background:${c.hex}"
            data-cv-color="${c.name}" data-pid="${product.id}" title="${c.name}" aria-label="Color ${c.name}" aria-pressed="${c.name === colorName}"></button>`).join('')}
      </div>
    </div>` : '';

  const sizeBtns = sizes.map((sz) => `
    <button type="button" class="size-btn ${sz === size ? 'active' : ''} ${StockStore.get(product.id, sz) <= 0 ? 'is-soldout' : ''}"
      ${StockStore.get(product.id, sz) <= 0 ? 'disabled title="Agotado"' : ''}
      data-cv-size="${sz}" data-pid="${product.id}" aria-pressed="${sz === size}">${sz}</button>`).join('');

  return `
    <article class="cv-item" data-pid="${product.id}" data-slide="${slideIdx}">
      <div class="cv-gallery">
        <div class="cv-gwrap">
          <div class="g-track">${slidesHtml}</div>
          ${slides.length > 1 ? `<button type="button" class="g-nav g-prev" aria-label="Imagen anterior">←</button><button type="button" class="g-nav g-next" aria-label="Imagen siguiente">→</button>` : ''}
          ${dotsHtml}
        </div>
      </div>
      <div class="cv-info">
        <span class="section-kicker">${product.category} · ${product.tag}</span>
        <h3 class="cv-name">${product.name}</h3>
        <p class="cv-price">${formatMoney(product.price)}</p>
        <p class="cv-desc">${product.description}</p>
        <ul class="cv-specs">
          <li><strong>Material:</strong> ${product.fabric}</li>
          <li><strong>${product.group === 'accesorio' ? 'Detalle' : 'Calce'}:</strong> ${product.fit}</li>
          <li><strong>Disponibilidad:</strong> ${availability}</li>
        </ul>
        ${colorsHtml}
        <div class="size-row" role="group" aria-label="Tallas para ${product.name}">
          <span class="size-label">${product.group === 'accesorio' ? 'Medida' : 'Talla'}:</span>
          ${sizeBtns}
        </div>
        <div class="cv-actions">
          <a href="${buildWhatsAppUrl(waMsg)}" target="_blank" rel="noopener noreferrer" class="btn btn-outline">
            ${waIconSvg()}<span>Consultar por WhatsApp</span>
          </a>
          <button type="button" class="btn btn-outline" data-cv-add="${product.id}" ${soldOutAll || stockNow <= 0 ? 'disabled' : ''}>
            ${soldOutAll ? 'Agotado' : 'Agregar al carrito'}
          </button>
          <button type="button" class="btn btn-primary cv-buy" data-cv-buy="${product.id}" ${soldOutAll || stockNow <= 0 ? 'disabled' : ''}>
            Comprar ahora
          </button>
        </div>
      </div>
    </article>`;
}

// Slider/carrusel de una prenda (flechas, puntos, deslizar con dedo o arrastrar con mouse)
function initCategorySlider(item) {
  const track = item.querySelector('.g-track');
  if (!track) return;
  const pid = item.dataset.pid;
  const dots = [...item.querySelectorAll('.cv-dot')];
  const count = track.children.length;
  const current = () => Math.round(track.scrollLeft / (track.clientWidth || 1));
  const go = (i) => track.scrollTo({ left: ((i + count) % count) * track.clientWidth, behavior: 'smooth' });
  const mark = () => {
    const i = current();
    dots.forEach((d, k) => d.classList.toggle('on', k === i));
    state.catView.slides[pid] = i;
  };

  track.scrollLeft = (Number(item.dataset.slide) || 0) * track.clientWidth;
  mark();
  track.addEventListener('scroll', mark, { passive: true });
  item.querySelector('.g-prev')?.addEventListener('click', () => go(current() - 1));
  item.querySelector('.g-next')?.addEventListener('click', () => go(current() + 1));
  dots.forEach((d, k) => d.addEventListener('click', () => go(k)));

  let x0 = null;
  track.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'mouse') return;
    x0 = e.clientX;
    track.setPointerCapture(e.pointerId);
  });
  track.addEventListener('pointerup', (e) => {
    if (x0 === null) return;
    const dx = e.clientX - x0;
    x0 = null;
    if (Math.abs(dx) > 40) go(current() + (dx < 0 ? 1 : -1));
  });
  track.addEventListener('pointercancel', () => { x0 = null; });
}

function paintCategoryItem(productId, { fade = false, focusSel = '' } = {}) {
  const product = PRODUCTS.find((p) => p.id === productId);
  const old = document.querySelector(`.cv-item[data-pid="${productId}"]`);
  if (!product || !old) return;
  const tpl = document.createElement('template');
  tpl.innerHTML = buildCategoryItem(product).trim();
  const fresh = tpl.content.firstElementChild;
  if (fade) fresh.classList.add('is-fading');
  old.replaceWith(fresh);
  initCategorySlider(fresh);
  if (focusSel) fresh.querySelector(focusSel)?.focus({ preventScroll: true });
}

function renderCategoryView() {
  const list = document.getElementById('catViewList');
  const title = document.getElementById('catViewTitle');
  const meta = document.getElementById('catViewCount');
  if (!list) return;
  const cat = state.catView.category;
  const products = getCategoryProducts(cat);
  if (title) title.textContent = cat.toUpperCase();
  if (meta) meta.textContent = `${products.length} ${cat === 'Accesorios' ? (products.length === 1 ? 'accesorio' : 'accesorios') : (products.length === 1 ? 'prenda' : 'prendas')}`;

  if (!products.length) {
    list.innerHTML = `<div class="empty-catalog"><p>Por ahora no hay prendas en esta categoría.</p>
      <a class="btn btn-primary" target="_blank" rel="noopener noreferrer" href="${buildWhatsAppUrl(`Hola GACELA, quiero consultar por ${cat}.`)}">Consultar por WhatsApp</a></div>`;
    return;
  }
  list.innerHTML = products.map(buildCategoryItem).join('');
  list.querySelectorAll('.cv-item').forEach(initCategorySlider);
}

let catViewTrigger = null;

function openCategoryView(cat, trigger) {
  const view = document.getElementById('catView');
  if (!view) return;
  closeAllPanels();
  catViewTrigger = trigger || null;
  state.catView.open = true;
  state.catView.category = cat;
  state.catView.slides = {};
  view.hidden = false;
  view.scrollTop = 0;
  document.body.classList.add('no-scroll');
  renderCategoryView();
  document.getElementById('catViewClose')?.focus({ preventScroll: true });
}

function closeCategoryView() {
  const view = document.getElementById('catView');
  if (!view) return;
  state.catView.open = false;
  view.hidden = true;
  document.body.classList.remove('no-scroll');
  catViewTrigger?.focus?.({ preventScroll: true });
  catViewTrigger = null;
}

function initCategoryView() {
  document.getElementById('catViewClose')?.addEventListener('click', closeCategoryView);
  document.getElementById('catViewBack')?.addEventListener('click', closeCategoryView);

  document.getElementById('catViewList')?.addEventListener('click', (e) => {
    const colorBtn = e.target.closest('[data-cv-color]');
    const sizeBtn = e.target.closest('[data-cv-size]');
    const addBtn = e.target.closest('[data-cv-add]');
    const buyBtn = e.target.closest('[data-cv-buy]');

    if (colorBtn) {
      const pid = colorBtn.dataset.pid;
      state.selectedColors[pid] = colorBtn.dataset.cvColor;
      state.catView.slides[pid] = 0; // al cambiar de color, el slider vuelve a la primera foto
      paintCategoryItem(pid, { fade: true, focusSel: `[data-cv-color="${colorBtn.dataset.cvColor}"]` });
    } else if (sizeBtn) {
      const pid = sizeBtn.dataset.pid;
      state.selectedSizes[pid] = sizeBtn.dataset.cvSize;
      paintCategoryItem(pid, { focusSel: `[data-cv-size="${sizeBtn.dataset.cvSize}"]` });
      renderCatalog();
    } else if (addBtn) {
      const pid = addBtn.dataset.cvAdd;
      addToCart(pid, state.selectedSizes[pid], state.selectedColors[pid]);
    } else if (buyBtn) {
      const pid = buyBtn.dataset.cvBuy;
      const product = PRODUCTS.find((p) => p.id === pid);
      const size = state.selectedSizes[pid];
      const color = state.selectedColors[pid] || product?.colors?.[0]?.name || '';
      if (!state.cart.some((i) => i.id === pid && i.size === size && (i.color || '') === color)) addToCart(pid, size, color);
      GacelaPay.open();
    }
  });
}

// ============================================================
// INICIALIZACIÓN Y EVENTOS
// ============================================================
function initEvents() {
  // Delegación de eventos en el grid del catálogo
  const productGrid = document.getElementById('productGrid');
  [productGrid, document.getElementById('accGrid')].forEach((g) => g?.addEventListener('click', (event) => {
    const target = event.target.closest('[data-action]');
    if (!target) return;

    const action = target.getAttribute('data-action');
    const productId = target.getAttribute('data-product-id');

    if (action === 'select-size') {
      const size = target.getAttribute('data-size');
      if (productId && size) {
        state.selectedSizes[productId] = size;
        renderCatalog();
      }
    } else if (action === 'add-to-cart' && productId) {
      addToCart(productId);
    } else if (action === 'quick-view' && productId) {
      openQuickViewModal(productId);
    }
  }));

  // Tarjetas de categoría → abren la vista de categoría (todas las prendas de esa categoría)
  document.querySelectorAll('.cat-card[data-cat]').forEach((card) => {
    card.addEventListener('click', (e) => {
      e.preventDefault();
      openCategoryView(card.dataset.cat, card);
    });
  });
  initCategoryView();

  // Filtros de categoría
  document.querySelectorAll('.filter-pill').forEach((pill) => {
    pill.addEventListener('click', () => {
      document.querySelectorAll('.filter-pill').forEach((p) => {
        p.classList.remove('active');
        p.setAttribute('aria-selected', 'false');
      });
      pill.classList.add('active');
      pill.setAttribute('aria-selected', 'true');
      state.activeCategory = pill.getAttribute('data-category') || 'all';
      renderCatalog();
    });
  });

  // Filtros de accesorios
  document.querySelectorAll('.acc-pill').forEach((b) => {
    b.addEventListener('click', () => {
      state.accCategory = b.dataset.acc;
      renderAccessories();
    });
  });

  // Pestañas de ubicación (Tarija / Bermejo)
  const locTag = document.getElementById('locTag');
  document.querySelectorAll('.loc-tab').forEach((tab) => {
    tab.addEventListener('click', () => {
      const id = tab.dataset.loc;
      document.querySelectorAll('.loc-tab').forEach((t) => {
        t.classList.toggle('active', t === tab);
        t.setAttribute('aria-selected', String(t === tab));
      });
      document.querySelectorAll('.loc-panel').forEach((p) => (p.hidden = p.dataset.panel !== id));
      if (locTag) locTag.textContent = id === 'bermejo' ? 'Plus Code: 7M95+78J Bermejo · (22°43\'54.4"S 64°20\'30.2"W)' : 'Plus Code: F789+C66 · Gacela vip (Tarija)';
    });
  });

  // Ordenar catálogo
  document.getElementById('sortSelect')?.addEventListener('change', (e) => {
    state.sortOrder = e.target.value;
    renderCatalog();
  });

  // Búsqueda
  const searchBtn = document.getElementById('searchToggleBtn');
  const searchPanel = document.getElementById('searchBarPanel');
  const searchInput = document.getElementById('catalogSearchInput');
  const clearSearchBtn = document.getElementById('clearSearchBtn');

  searchBtn?.addEventListener('click', () => {
    if (!searchPanel) return;
    const isHidden = searchPanel.hidden;
    searchPanel.hidden = !isHidden;
    searchBtn.setAttribute('aria-expanded', String(isHidden));
    if (isHidden) {
      searchInput?.focus();
    }
  });

  searchInput?.addEventListener('input', (e) => {
    state.searchQuery = e.target.value;
    renderCatalog();
  });

  clearSearchBtn?.addEventListener('click', () => {
    state.searchQuery = '';
    if (searchInput) searchInput.value = '';
    renderCatalog();
  });

  document.getElementById('resetFiltersBtn')?.addEventListener('click', () => {
    state.activeCategory = 'all';
    state.searchQuery = '';
    if (searchInput) searchInput.value = '';
    document.querySelectorAll('.filter-pill').forEach((p) => {
      const isAll = p.getAttribute('data-category') === 'all';
      p.classList.toggle('active', isAll);
      p.setAttribute('aria-selected', String(isAll));
    });
    renderCatalog();
  });

  // Carrito Drawer
  document.getElementById('openCartBtn')?.addEventListener('click', openCartDrawer);
  document.getElementById('footerCartBtn')?.addEventListener('click', openCartDrawer);
  document.getElementById('closeCartBtn')?.addEventListener('click', closeAllPanels);
  document.getElementById('cartBackdrop')?.addEventListener('click', closeAllPanels);

  document.getElementById('cartItemsContainer')?.addEventListener('click', (event) => {
    const btn = event.target.closest('[data-cart-action]');
    if (!btn) return;

    const action = btn.getAttribute('data-cart-action');
    const index = Number(btn.getAttribute('data-index'));
    if (Number.isNaN(index)) return;

    if (action === 'inc') updateCartQuantity(index, 1);
    else if (action === 'dec') updateCartQuantity(index, -1);
    else if (action === 'remove') removeCartItem(index);
  });

  // Código promocional
  document.getElementById('promoCodeForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const input = document.getElementById('promoCodeInput');
    const feedback = document.getElementById('promoFeedback');
    if (!input || !feedback) return;

    const code = input.value.trim().toUpperCase();
    if (code === PROMO_CODE) {
      state.promoApplied = true;
      feedback.textContent = 'Código GACELA10 aplicado (10% de descuento).';
      renderCart();
    } else {
      state.promoApplied = false;
      feedback.textContent = 'Código inválido. Prueba con GACELA10.';
      renderCart();
    }
  });

  document.getElementById('checkoutWhatsAppBtn')?.addEventListener('click', handleWhatsAppCheckout);
  document.getElementById('checkoutDemoBtn')?.addEventListener('click', handleDemoCheckout);

  // Menú móvil
  document.getElementById('mobileMenuToggle')?.addEventListener('click', openMobileNav);
  document.getElementById('closeMobileNavBtn')?.addEventListener('click', closeAllPanels);
  document.getElementById('mobileNavBackdrop')?.addEventListener('click', closeAllPanels);
  document.querySelectorAll('.mobile-nav-link').forEach((link) => {
    link.addEventListener('click', closeAllPanels);
  });

  // Modales
  document.getElementById('modalBackdrop')?.addEventListener('click', closeAllPanels);
  document.getElementById('closeQuickViewBtn')?.addEventListener('click', closeAllPanels);
  document.getElementById('closeInfoModalBtn')?.addEventListener('click', closeAllPanels);
  document.getElementById('openSizeGuideBtn')?.addEventListener('click', openSizeGuideModal);
  document.getElementById('footerSizeGuideBtn')?.addEventListener('click', openSizeGuideModal);

  // Newsletter demo
  document.getElementById('newsletterForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const emailInput = document.getElementById('newsletterEmail');
    if (emailInput && emailInput.value.trim()) {
      showToast(`Suscripción confirmada para ${emailInput.value.trim()}`);
      emailInput.value = '';
    }
  });

  // Cerrar con Escape
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      const panelOpen = document.getElementById('cartDrawer')?.classList.contains('is-open')
        || document.getElementById('mobileNavDrawer')?.classList.contains('is-open')
        || !document.getElementById('quickViewModal')?.hidden
        || !document.getElementById('infoModal')?.hidden
        || document.querySelector('.pay-ov');
      if (!panelOpen && state.catView.open) closeCategoryView();
      else closeAllPanels();
    }
  });
}

// Arranque
document.addEventListener('DOMContentLoaded', () => {
  renderCatalog();
  renderCart();
  initCroquisMap();
  initEvents();
});

StockStore.subscribe(() => {
  renderCatalog();
  renderCart();
  window.__qvRefresh?.();
  if (state.catView.open) renderCategoryView();
});

/* ============================================================
   SECCIÓN: GACELAPAY — Simulador de pagos (tarjeta y QR)
   Origen: checkout.js
   ============================================================ */

const GacelaPay = (() => {
  const OKEY = 'gacela_orders_sim_v1', QR_SECONDS = 300;
  const P = { method: 'card', step: 'form', err: '', order: null };
  let ov, timer;
  const $ = (s) => ov.querySelector(s);
  const money = (n) => formatMoney(n);
  const luhn = (n) => { let s = 0, d = false; for (let i = n.length - 1; i >= 0; i--) { let x = +n[i]; if (d) { x *= 2; if (x > 9) x -= 9; } s += x; d = !d; } return n.length > 0 && s % 10 === 0; };
  const brand = (n) => (/^4/.test(n) ? 'Visa' : /^(5[1-5]|2[2-7])/.test(n) ? 'Mastercard' : /^3[47]/.test(n) ? 'Amex' : '');
  const orders = () => { try { return JSON.parse(localStorage.getItem(OKEY)) || []; } catch { return []; } };
  const saveOrder = (o) => { try { localStorage.setItem(OKEY, JSON.stringify([o, ...orders()].slice(0, 50))); } catch { } };

  function qrSvg(text) {
    const q = new GacelaQR.QRCode(-1, GacelaQR.ErrorLevel.M); q.addData(text); q.make();
    const n = q.getModuleCount(); let d = '';
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) d += `M${c + 3} ${r + 3}h1v1h-1z`;
    return `<svg viewBox="0 0 ${n + 6} ${n + 6}" class="pay-qr" shape-rendering="crispEdges" role="img" aria-label="Código QR de pago"><rect width="100%" height="100%" fill="#fff"/><path d="${d}" fill="#000"/></svg>`;
  }
  const stockIssues = () => {
    const need = {};
    state.cart.forEach((i) => { const k = i.id + '|' + i.size; need[k] = need[k] || { i, qty: 0 }; need[k].qty += i.quantity; });
    return Object.values(need).filter(({ i, qty }) => StockStore.get(i.id, i.size) < qty)
      .map(({ i }) => `${i.name} (talla ${i.size}): quedan ${StockStore.get(i.id, i.size)}`);
  };

  function open() {
    if (!state.cart.length) return;
    closeAllPanels();
    P.method = 'card'; P.step = 'form'; P.err = ''; P.order = { id: 'GCL-' + Math.floor(100000 + Math.random() * 900000) };
    ov = ov || Object.assign(document.createElement('div'), { className: 'pay-ov' });
    document.body.append(ov); document.body.classList.add('no-scroll'); draw();
  }
  function close() { clearInterval(timer); ov?.remove(); document.body.classList.toggle('no-scroll', !!state.catView.open); }

  function summary() {
    const { subtotal, discount, total } = calculateCartTotals();
    return `<div class="pay-sum">${state.cart.map((i) => `<div><span>${i.quantity}× ${i.name} · ${i.size}${i.color ? ' · ' + i.color : ''}</span><span>${money(i.price * i.quantity)}</span></div>`).join('')}
      ${discount ? `<div><span>Descuento ${PROMO_CODE}</span><span>-${money(discount)}</span></div>` : ''}<div class="pay-total"><span>Total</span><span>${money(total)}</span></div></div>`;
  }
  function draw() {
    clearInterval(timer);
    const head = `<div class="pay-h"><b>Pago seguro (simulación)</b><button type="button" data-pay="close" aria-label="Cerrar">✕</button></div>`;
    let body = '';
    if (P.step === 'form') {
      body = `${summary()}<div class="pay-tabs"><button type="button" class="${P.method === 'card' ? 'on' : ''}" data-pay="m-card">💳 Tarjeta</button><button type="button" class="${P.method === 'qr' ? 'on' : ''}" data-pay="m-qr">▦ Código QR</button></div>
        <div class="pay-f"><input id="pName" placeholder="Nombre completo" autocomplete="name" value="${P.name || ''}"><input id="pPhone" placeholder="Teléfono / WhatsApp" inputmode="tel" value="${P.phone || ''}"></div>
        ${P.method === 'card' ? `<div class="pay-f"><input id="pNum" placeholder="Número de tarjeta" inputmode="numeric" autocomplete="cc-number" maxlength="19"><span class="pay-brand" id="pBrand"></span>
          <input id="pHold" placeholder="Titular de la tarjeta" autocomplete="cc-name"><div class="pay-2"><input id="pExp" placeholder="MM/AA" inputmode="numeric" maxlength="5" autocomplete="cc-exp"><input id="pCvv" placeholder="CVV" inputmode="numeric" maxlength="4" type="password" autocomplete="off"></div></div>
          <p class="pay-hint">Tarjetas de prueba: <code>4242 4242 4242 4242</code> aprobada · <code>4000 0000 0000 0002</code> rechazada · <code>4000 0000 0000 9995</code> sin fondos. Cualquier fecha futura y CVV.</p>`
          : `<p class="pay-hint">Se generará un QR de pago con el monto del pedido. En esta demo confirmas el pago con un botón.</p>`}
        ${P.err ? `<p class="pay-err" role="alert">${P.err}</p>` : ''}
        <button type="button" class="btn btn-primary btn-full" data-pay="go">${P.method === 'card' ? 'Pagar ' : 'Generar QR de '}${money(calculateCartTotals().total)}</button>`;
    } else if (P.step === 'proc') {
      body = `<div class="pay-center"><div class="pay-spin"></div><p>${P.msg || 'Procesando pago…'}</p></div>`;
    } else if (P.step === 'qr') {
      const { total } = calculateCartTotals();
      body = `<div class="pay-center">${qrSvg(`GACELA|PAY|${P.order.id}|${total.toFixed(2)}|BOB`)}<p><b>${money(total)}</b> · Ref. ${P.order.id}</p><p class="pay-hint">Escanea con tu app bancaria. El QR vence en <b id="pTimer"></b>.</p>
        <button type="button" class="btn btn-primary btn-full" data-pay="qr-paid">Simular pago recibido</button><button type="button" class="btn btn-outline btn-full" data-pay="back">Cambiar método</button></div>`;
    } else if (P.step === 'ok') {
      const o = P.order;
      body = `<div class="pay-center"><div class="pay-ok">✓</div><h3>¡Pago aprobado!</h3><p>Pedido <b>#${o.id}</b> · ${o.method === 'qr' ? 'QR' : o.card.brand + ' ····' + o.card.last4} · <b>${money(o.total)}</b></p>
        <ul class="pay-list">${o.items.map((i) => `<li>${i.quantity}× ${i.name} (${[i.color, i.size].filter(Boolean).join(' · ')})</li>`).join('')}</ul><p class="pay-hint">Simulación: no se realizó ningún cargo real.</p>
        <a class="btn btn-outline btn-full" target="_blank" rel="noopener noreferrer" href="${buildWhatsAppUrl(`Hola GACELA, pagué el pedido #${o.id} por ${money(o.total)} (${o.method === 'qr' ? 'QR' : 'tarjeta'}). Nombre: ${o.name}.`)}">Enviar comprobante por WhatsApp</a>
        <button type="button" class="btn btn-primary btn-full" data-pay="close">Seguir explorando</button></div>`;
    } else {
      body = `<div class="pay-center"><div class="pay-ok bad">✕</div><h3>Pago no completado</h3><p>${P.err}</p><button type="button" class="btn btn-primary btn-full" data-pay="back">Intentar de nuevo</button></div>`;
    }
    ov.innerHTML = `<div class="pay-box" role="dialog" aria-modal="true">${head}${body}</div>`;
    if (P.step === 'qr') {
      let left = QR_SECONDS; const t = () => { const el = $('#pTimer'); if (el) el.textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`; };
      t(); timer = setInterval(() => { left--; if (left <= 0) { P.step = 'fail'; P.err = 'El código QR expiró.'; draw(); } else t(); }, 1000);
    }
  }
  function keep() { P.name = $('#pName')?.value.trim(); P.phone = $('#pPhone')?.value.trim(); }
  function complete(method, card) {
    const issues = stockIssues();
    if (issues.length) { P.step = 'fail'; P.err = 'Stock insuficiente: ' + issues.join('; '); return draw(); }
    const { total } = calculateCartTotals();
    const items = state.cart.map((i) => ({ id: i.id, name: i.name, size: i.size, color: i.color || '', quantity: i.quantity, price: i.price }));
    items.forEach((i) => StockStore.dec(i.id, i.size, i.quantity));
    P.order = { ...P.order, items, total, method, card, name: P.name, phone: P.phone, date: new Date().toISOString() };
    saveOrder(P.order);
    state.cart = []; state.promoApplied = false; saveCartToStorage(); renderCart(); window.GacelaSimRefresh?.();
    P.step = 'ok'; draw();
  }
  function submit() {
    keep();
    if (!P.name || (P.phone || '').replace(/\D/g, '').length < 7) { P.err = 'Completa tu nombre y un teléfono válido.'; return draw(); }
    const issues = stockIssues(); if (issues.length) { P.err = 'Sin stock suficiente: ' + issues.join('; '); return draw(); }
    if (P.method === 'qr') { P.err = ''; P.step = 'qr'; return draw(); }
    const num = $('#pNum').value.replace(/\D/g, ''), exp = $('#pExp').value, cvv = $('#pCvv').value, hold = $('#pHold').value.trim();
    const m = /^(\d{2})\/(\d{2})$/.exec(exp), now = new Date();
    if (!luhn(num) || num.length < 13) P.err = 'Número de tarjeta inválido.';
    else if (hold.length < 3) P.err = 'Ingresa el titular de la tarjeta.';
    else if (!m || +m[1] < 1 || +m[1] > 12 || new Date(2000 + +m[2], +m[1], 1) <= now) P.err = 'Fecha de vencimiento inválida o vencida.';
    else if (!/^\d{3,4}$/.test(cvv)) P.err = 'CVV inválido.';
    else P.err = '';
    if (P.err) return draw();
    P.step = 'proc'; P.msg = 'Procesando pago…'; draw();
    setTimeout(() => {
      if (num.endsWith('0002')) { P.step = 'fail'; P.err = 'La tarjeta fue rechazada por el banco emisor.'; return draw(); }
      if (num.endsWith('9995')) { P.step = 'fail'; P.err = 'Fondos insuficientes.'; return draw(); }
      complete('card', { brand: brand(num) || 'Tarjeta', last4: num.slice(-4) });
    }, 1800);
  }
  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-pay]'); if (!t || !ov?.isConnected) return;
    const a = t.dataset.pay;
    if (a === 'close') close();
    else if (a === 'm-card' || a === 'm-qr') { keep(); P.method = a === 'm-qr' ? 'qr' : 'card'; P.err = ''; draw(); }
    else if (a === 'go') submit();
    else if (a === 'back') { P.step = 'form'; P.err = ''; draw(); }
    else if (a === 'qr-paid') { P.step = 'proc'; P.msg = 'Verificando pago…'; draw(); setTimeout(() => complete('qr', null), 1500); }
  });
  document.addEventListener('input', (e) => {
    if (e.target.id === 'pNum') { const v = e.target.value.replace(/\D/g, '').slice(0, 16); e.target.value = v.replace(/(.{4})/g, '$1 ').trim(); const b = $('#pBrand'); if (b) b.textContent = brand(v); }
    if (e.target.id === 'pExp') { let v = e.target.value.replace(/\D/g, '').slice(0, 4); if (v.length > 2) v = v.slice(0, 2) + '/' + v.slice(2); e.target.value = v; }
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && ov?.isConnected && P.step !== 'proc') { close(); e.stopImmediatePropagation(); } });
  return { open };
})();
