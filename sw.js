const CACHE = 'tasks-v1';
const FILES = ['./index.html', './style.css', './app.js', './manifest.json', './icon.svg'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)));
});

self.addEventListener('fetch', e => {
  // Don't cache Supabase API calls
  if (e.request.url.includes('supabase.co') || e.request.url.includes('jsdelivr')) return;
  e.respondWith(
    caches.match(e.request).then(r => r || fetch(e.request))
  );
});
