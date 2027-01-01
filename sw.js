/* =========================================================
   Свой в Далате — service worker: сайт и карта открываются без интернета.
   После изменения файлов сайта увеличьте номер версии в VERSION.
   CRM (/crm/) живёт отдельно, у неё свой service worker — здесь она не обрабатывается.
   ========================================================= */
const VERSION = 'svoy-dalat-v90';
const SHELL = `${VERSION}-shell`;
const TILES = 'svoy-dalat-tiles'; // без версии: при обновлении сайта плитки карты не стираются
const NETWORK_TIMEOUT_MS = 3000; // дольше ждать сеть не стоим: на слабом интернете открываем сохранённую копию
const MAX_TILES = 400; // тайлы OpenStreetMap: храним только то, что человек сам открывал, без массовой загрузки
const TRIM_DELAY_MS = 5000; // лишние плитки чистим не на каждую новую, а раз в несколько секунд

// Всё, без чего страницы не откроются
const PRECACHE = [
  './', 'index.html', 'map.html', 'oferta.html', 'privacy.html', 'soglasie.html', 'realty.html', 'zhilyo.html', 'offline.html',
  'style.css', 'tw.css', 'map.css', 'guard.css', 'zhilyo.css', 'fonts.css', 'theme-dark.css', 'theme.js',
  'script.js', 'places.js', 'routes.js', 'map.js', 'zhilyo.js', 'guard.js', 'pwa.js', 'admin.js', 'admin.css', 'analytics.js',
  'manifest.webmanifest',
  'vendor/leaflet/leaflet.js', 'vendor/leaflet/leaflet.css',
  'vendor/leaflet/images/layers.png', 'vendor/leaflet/images/layers-2x.png',
  'vendor/leaflet/images/marker-icon.png', 'vendor/leaflet/images/marker-icon-2x.png', 'vendor/leaflet/images/marker-shadow.png',
  'vendor/markercluster/leaflet.markercluster.js',
  'fonts/onest-cyrillic.woff2', 'fonts/onest-latin.woff2',
  'fonts/cormorant-garamond-cyrillic.woff2', 'fonts/cormorant-garamond-cyrillic-i.woff2',
  'fonts/cormorant-garamond-latin.woff2', 'fonts/cormorant-garamond-latin-i.woff2',
  'fonts/cormorant-garamond-vietnamese.woff2', 'fonts/caveat-cyrillic.woff2', 'fonts/caveat-latin.woff2',
  'img/hero-xuan-huong.webp', 'img/hero-xuan-huong-640.webp', 'img/splash.webp',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png', 'icons/apple-touch-icon.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(SHELL)
      // addAll падает целиком, если один файл не скачался, — поэтому по одному: сайт ставится и с частью файлов.
      // cache: 'reload' — берём файлы с сервера, а не из HTTP-кэша браузера, чтобы не сохранить устаревшие
      .then((cache) => Promise.all(PRECACHE.map((url) => cache.add(new Request(url, { cache: 'reload' })).catch(() => {}))))
    // skipWaiting здесь нет: новая версия ждёт, пока человек нажмёт «Обновить» (pwa.js присылает SKIP_WAITING)
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});

// Плитки, сохранённые до v71 «непрозрачными» (без CORS): браузер считает каждую за ~7 МБ квоты,
// а ответ с ошибкой в них не отличить от картинки. Удаляем их и лишнее сверх MAX_TILES.
const cleanTiles = async () => {
  const cache = await caches.open(TILES);
  const keys = await cache.keys();
  await Promise.all(keys.map(async (key) => {
    const res = await cache.match(key);
    if (!res || !res.ok) await cache.delete(key);
  }));
  await trimCache(TILES, MAX_TILES);
};

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('svoy-dalat-') && k !== TILES && !k.startsWith(`${VERSION}-`)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
  cleanTiles().catch(() => {}); // не в waitUntil: страницы не ждут, пока перебираются плитки
});

// Удаляет самые старые записи (порядок ключей — порядок сохранения)
const trimCache = async (name, max) => {
  const cache = await caches.open(name);
  const keys = await cache.keys();
  if (keys.length > max) await Promise.all(keys.slice(0, keys.length - max).map((k) => cache.delete(k)));
};
const trimTimers = {};
const scheduleTrim = (name, max) => {
  if (trimTimers[name]) return;
  trimTimers[name] = setTimeout(() => { trimTimers[name] = 0; trimCache(name, max).catch(() => {}); }, TRIM_DELAY_MS);
};

// Ключ в кэше — адрес без ?параметров: map.html?place=… и index.html?daypart=… — одна и та же страница,
// без этого каждая ссылка с меткой сохранялась бы отдельной копией
const cacheKey = (request) => {
  const url = new URL(request.url);
  url.search = '';
  url.hash = '';
  return url.href;
};

// Сначала сеть, но не дольше 3 секунд: потом — сохранённая копия (она же без интернета)
const networkFirst = async (request, fallbackUrl) => {
  const cache = await caches.open(SHELL);
  const key = cacheKey(request);
  const navigate = request.mode === 'navigate';
  // no-cache: сверяемся с сервером (по ETag), иначе браузер до 10 минут отдаёт старый файл из своего HTTP-кэша
  // Запрос навигации нельзя пересобрать с параметрами — для страниц берём её адрес
  const network = fetch(navigate ? request.url : request, { cache: 'no-cache' }).then((response) => {
    // Сервер переадресовал (/tg-map → /tg-map/): страницу с такой пометкой браузер не открывает — передаём переадресацию ему
    if (navigate && response.redirected) return Response.redirect(response.url, 302);
    if (response.ok) cache.put(key, response.clone()).catch(() => {});
    return response;
  });
  network.catch(() => {}); // если сеть ответит с ошибкой после таймера, это уже никому не нужно
  const timer = new Promise((resolve) => setTimeout(() => resolve(null), NETWORK_TIMEOUT_MS));
  let response = null;
  try { response = await Promise.race([network, timer]); } catch (err) { /* сети нет — берём копию */ }
  if (response) {
    if (response.status < 400) return response;
    // Сервер ответил ошибкой (5xx, 404): есть сохранённая копия — она, нет — честная страница ошибки сервера, а не «Нет связи»
    return (await cache.match(key)) || response;
  }
  const saved = await cache.match(key);
  if (saved) return saved;
  // Копии нет: ждём сеть дальше (медленный интернет — не повод показывать «Нет связи»), без сети — offline.html
  try { return await network; } catch (err) {
    return (fallbackUrl && await cache.match(fallbackUrl)) || Response.error();
  }
};

// Сразу из кэша, в фоне обновляем: следующий заход уже со свежей версией
const staleWhileRevalidate = async (request, cacheName) => {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request);
  const network = fetch(request).then((response) => {
    if (response.ok && response.status === 200) cache.put(request, response.clone()).catch(() => {});
    return response;
  });
  if (cached) { network.catch(() => {}); return cached; }
  return network.catch(() => Response.error());
};

// Плитки: из кэша, иначе из сети. Запрос с CORS (OpenStreetMap его разрешает) — виден настоящий статус,
// поэтому в кэш попадают только удачные ответы, а не заглушки ошибок «навсегда»
const cacheFirstTile = async (request) => {
  const cache = await caches.open(TILES);
  const cached = await cache.match(request.url);
  if (cached) return cached;
  let response;
  try {
    response = await fetch(new Request(request, { mode: 'cors', credentials: 'omit' }));
  } catch (err) {
    return fetch(request); // CORS не прошёл (или нет сети) — как обычно, без сохранения
  }
  if (response.ok) cache.put(request.url, response.clone()).then(() => scheduleTrim(TILES, MAX_TILES)).catch(() => {});
  return response;
};

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return; // заявки (POST) всегда идут напрямую

  const url = new URL(request.url);

  // Плитки карты OpenStreetMap
  if (url.hostname === 'tile.openstreetmap.org' || url.hostname === 'server.arcgisonline.com') {
    event.respondWith(cacheFirstTile(request).catch(() => Response.error()));
    return;
  }
  if (url.origin !== self.location.origin) return; // погода, курсы валют и прочее — как обычно, через сеть
  if (url.pathname.includes('/crm/')) return;       // у CRM свой service worker

  // Страницы: свежие при наличии интернета, без него — сохранённые
  if (request.mode === 'navigate') {
    event.respondWith(networkFirst(request, 'offline.html'));
    return;
  }
  // Стили и скрипты — сеть первой, иначе после обновления новая страница откроется со старым оформлением
  // и список жилья (zhilyo-*.json): вчерашний никому не нужен
  if (/\.(css|js)$/.test(url.pathname) || /\/zhilyo-\w+\.json$/.test(url.pathname) || url.pathname.endsWith('.webmanifest')) {
    event.respondWith(networkFirst(request));
    return;
  }
  // Шрифты, картинки сайта: сразу из кэша, в фоне обновляем
  event.respondWith(staleWhileRevalidate(request, SHELL));
});
