const CACHE = 'mikiconnect-v7';
const APP_SHELL = '/';

self.addEventListener('install', event => {
    event.waitUntil(
        caches.open(CACHE)
            .then(async cache => {
                try {
                    const response = await fetch(APP_SHELL, { cache: 'reload' });
                    if (response.ok) {
                        await cache.put(APP_SHELL, response);
                    }
                } catch (error) {
                    console.warn('MikiConnect app shell will be cached when online.');
                }
            })
            .then(() => self.skipWaiting())
    );
});

self.addEventListener('activate', event => {
    event.waitUntil(
        caches.keys()
            .then(keys => Promise.all(
                keys
                    .filter(key => key.startsWith('mikiconnect-') && key !== CACHE)
                    .map(key => caches.delete(key))
            ))
            .then(() => self.clients.claim())
    );
});

self.addEventListener('fetch', event => {
    const request = event.request;
    if (request.method !== 'GET') return;

    const url = new URL(request.url);
    if (url.origin !== self.location.origin) return;

    // Never cache private API or Socket.IO requests.
    if (url.pathname.startsWith('/api/') ||
        url.pathname.startsWith('/socket.io/')) return;

    // For dashboard navigation, try the network first.
    if (request.mode === 'navigate') {
        event.respondWith(
            fetch(request)
                .then(async response => {
                    if (response.ok) {
                        const copy = response.clone();
                        const cache = await caches.open(CACHE);
                        await cache.put(APP_SHELL, copy);
                    }
                    return response;
                })
                .catch(async () => {
                    const cache = await caches.open(CACHE);
                    return await cache.match(APP_SHELL) ||
                        new Response("You're offline. Connect to the internet.", {
                            status: 503,
                            headers: { 'Content-Type': 'text/plain; charset=utf-8' }
                        });
                })
        );
    }
});
