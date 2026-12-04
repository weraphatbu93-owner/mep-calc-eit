// Service worker: เก็บไฟล์แอพไว้ใช้ออฟไลน์ (เปลี่ยน VERSION ทุกครั้งที่อัปเดตไฟล์)
const VERSION = 'mep-calc-v1.3.0';
const FILES = ['./', 'index.html', 'css/app.css', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png',
  'js/app.js', 'js/ui.js', 'js/calc.js', 'js/data.js', 'js/refs.js', 'js/sld.js', 'js/xlsx.js', 'js/panels.js', 'js/loadview.js',
  'js/tools/electrical.js', 'js/tools/plumbing.js', 'js/tools/hvac.js', 'js/tools/fire.js', 'js/tools/site.js'];
self.addEventListener('install', e => { e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(caches.match(e.request).then(hit => hit || fetch(e.request).then(res => {
    if (res.ok && (e.request.url.startsWith(self.location.origin) || e.request.url.includes('fonts.g'))) {
      const copy = res.clone(); caches.open(VERSION).then(c => c.put(e.request, copy));
    }
    return res;
  }).catch(() => caches.match('index.html'))));
});
