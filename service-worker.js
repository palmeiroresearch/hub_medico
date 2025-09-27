// Versión del cache
const CACHE_VERSION = 'hub-medico-v1.0.0';
const CACHE_NAME = `hub-medico-${CACHE_VERSION}`;

// Archivos principales del hub
const STATIC_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './modules.json',
  './icon-192.png',
  './icon-512.png'
];

// Rutas de módulos (se cachean bajo demanda)
const MODULE_PATHS = [
  './modulos/laboratorio/',
  './modulos/dosis-pediatricas/',
  './modulos/imc-pediatrico/',
  './modulos/escala-glasgow/',
  './modulos/apgar/',
  './modulos/reanimacion-pediatrica/'
];

// Instalar Service Worker
self.addEventListener('install', event => {
  console.log('⚙️ Instalando Hub Médico Service Worker...');
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => {
        console.log('📦 Cacheando archivos principales...');
        return cache.addAll(STATIC_ASSETS);
      })
      .then(() => console.log('✅ Hub principal cacheado'))
      .catch(err => console.error('❌ Error al cachear:', err))
  );
});

// Activar y limpiar cachés antiguas
self.addEventListener('activate', event => {
  console.log('🔄 Activando Service Worker...');
  event.waitUntil(
    caches.keys()
      .then(keys => {
        console.log('🗑️ Limpiando cachés antiguas...');
        return Promise.all(
          keys
            .filter(key => key !== CACHE_NAME)
            .map(key => {
              console.log(`Eliminando cache: ${key}`);
              return caches.delete(key);
            })
        );
      })
      .then(() => self.clients.claim())
      .then(() => console.log('✅ Service Worker activado'))
  );
});

// Estrategia de fetch
self.addEventListener('fetch', event => {
  const url = event.request.url;

  // Network-first para archivos principales y JSON
  if (event.request.mode === 'navigate' || 
      url.endsWith('.json') || 
      url.includes('modules.json') ||
      url.includes('medications.json') ||
      url.includes('lab_values.json')) {
    
    event.respondWith(
      fetch(event.request, { cache: 'no-store' })
        .then(response => {
          const clone = response.clone();
          caches.open(CACHE_NAME)
            .then(cache => cache.put(event.request, clone));
          return response;
        })
        .catch(() => {
          console.log('📡 Sin conexión, usando cache:', url);
          return caches.match(event.request)
            .then(cachedResponse => {
              if (cachedResponse) {
                return cachedResponse;
              }
              return new Response('Sin conexión', {
                status: 503,
                statusText: 'Service Unavailable'
              });
            });
        })
    );
    return;
  }

  // Cache-first para módulos y recursos estáticos
  event.respondWith(
    caches.match(event.request)
      .then(response => {
        if (response) {
          return response;
        }
        
        // Si no está en cache, hacer fetch y cachear
        return fetch(event.request)
          .then(fetchResponse => {
            // Solo cachear respuestas exitosas
            if (fetchResponse.ok) {
              const clone = fetchResponse.clone();
              caches.open(CACHE_NAME)
                .then(cache => cache.put(event.request, clone));
            }
            return fetchResponse;
          })
          .catch(() => {
            // Si falla, intentar devolver página offline
            return new Response('Contenido no disponible offline', {
              status: 404,
              statusText: 'Not Found'
            });
          });
      })
  );
});