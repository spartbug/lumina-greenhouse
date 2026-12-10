const CACHE_NAME = 'lumina-greenhouse-v1';

const CORE_ASSETS = [
  './',
  './index.html',
  './styles.css',
  './app.js',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png',
  './icons/favicon.png',
  './assets/bg_day.webp',
  './assets/bg_night.webp',
  './assets/cat_back.webp',
  './assets/cat_pet.webp',
  './assets/cat_sit.webp',
  './assets/cat_sleep_0.webp',
  './assets/cat_sleep_1.webp',
  './assets/cat_stretch.webp',
  './assets/cloche_day.webp',
  './assets/cloche_night.webp',
  './assets/deco_clover.webp',
  './assets/deco_cosmos.webp',
  './assets/deco_crystal_blue.webp',
  './assets/deco_crystal_pink.webp',
  './assets/deco_daisy.webp',
  './assets/deco_fern.webp',
  './assets/deco_lavender.webp',
  './assets/deco_lily.webp',
  './assets/deco_moss.webp',
  './assets/deco_mushroom.webp',
  './assets/deco_pebbles.webp',
  './assets/deco_stump.webp',
  './assets/flower_5.webp',
  './assets/ico_glimmer.webp',
  './assets/ico_heart.webp',
  './assets/ico_paw.webp',
  './assets/ico_sprout.webp',
  './assets/ico_water.webp',
  './assets/orb_0.webp',
  './assets/orb_1.webp',
  './assets/orb_2.webp',
  './assets/orb_3.webp',
  './assets/orb_4.webp',
  './assets/orb_5.webp',
  './assets/orb_6.webp',
  './assets/orb_7.webp',
  './assets/plant_0.webp',
  './assets/plant_1.webp',
  './assets/plant_2.webp',
  './assets/plant_3.webp',
  './assets/plant_4.webp',
  './assets/plant_5.webp',
  './assets/soil_grass.webp',
  './assets/wood_base.webp'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE_ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    caches.match(event.request).then((cached) => {
      if (cached) return cached;
      return fetch(event.request)
        .then((resp) => {
          if (resp && resp.status === 200 && resp.type === 'basic') {
            const copy = resp.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
          }
          return resp;
        })
        .catch(() => caches.match('./index.html'));
    })
  );
});
