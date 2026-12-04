// Offline support. The network is asked first, so a new release shows up on the next load
// with nothing to refresh by hand. The saved copy answers only when the network fails or stalls.

const CACHE = 'textmaster';
const CORE = ['./', 'styles.css', 'ops.js', 'app.js']; // what the page cannot run without
const EXTRAS = ['static/site.webmanifest', 'static/icon.svg', 'static/favicon-32x32.png', 'static/favicon-16x16.png'];
const PATIENCE = 3000; // how long a stalled connection is given before the saved copy is used
let stalledAt = 0; // when a request last ran out of patience

self.addEventListener('install', event => {
	event.waitUntil(caches.open(CACHE).then(async cache => {
		await cache.addAll(CORE);
		// The extras are saved one by one, so a missing icon cannot stop the page itself being saved.
		await Promise.all(EXTRAS.map(url => cache.add(url).catch(() => { })));
	}));
	self.skipWaiting();
});

self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));

self.addEventListener('fetch', event => {
	const { request } = event;
	if (request.method !== 'GET' || new URL(request.url).origin !== location.origin) return;
	event.respondWith(answer(event));
});

async function answer(event) {
	const { request } = event;
	const cache = await caches.open(CACHE);
	const fresh = fetch(request).then(response => {
		// A redirected answer may not be replayed for a page load, so it is not kept.
		if (response.ok && !response.redirected) event.waitUntil(cache.put(request, response.clone()));
		return response;
	});
	event.waitUntil(fresh.catch(() => { })); // a slow answer still gets to finish and be saved

	// A page address that was never saved, such as .../index.html, is answered with the saved page.
	const saved = await cache.match(request, { ignoreVary: true }) || (request.mode === 'navigate' ? await cache.match('./') : undefined);
	if (!saved) return fresh;
	// One stalled request means the rest of that page load would stall as well, so for the
	// next ten seconds the others get the saved copy without waiting. They still refresh it.
	const patience = Date.now() - stalledAt < 10000 ? 0 : PATIENCE;
	const timeout = new Promise(resolve => setTimeout(resolve, patience));
	return Promise.race([fresh, timeout]).then(response => {
		if (response) return response;
		if (patience) stalledAt = Date.now();
		return saved;
	}, () => saved);
}
