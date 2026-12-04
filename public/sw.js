// PhylumQuest service worker: แคชไฟล์ทั้งหมดที่เคยโหลด → เปิดเกมได้แม้เน็ตหลุด
const CACHE = 'pq-v1';
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(['./', './index.html', './manifest.webmanifest', './icon.svg']))); self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))); self.clients.claim(); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return; // ไม่แคชคำขอไป Google Apps Script
  const save = r => { if (r.ok) { const c = r.clone(); caches.open(CACHE).then(cc => cc.put(e.request, c)); } return r; };
  // หน้า HTML: เอาจากเน็ตก่อน (ได้เวอร์ชันใหม่ทันทีที่ครูอัปเดต) ถ้าเน็ตหลุดค่อยใช้แคช
  if (e.request.mode === 'navigate') { e.respondWith(fetch(e.request).then(save).catch(() => caches.match(e.request).then(h => h || caches.match('./index.html')))); return; }
  // ไฟล์อื่น (ชื่อมี hash): ใช้แคชก่อน เร็วและเล่นออฟไลน์ได้
  e.respondWith(caches.match(e.request).then(hit => {
    return hit || fetch(e.request).then(save);
  }));
});
