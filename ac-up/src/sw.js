import { precacheAndRoute } from "workbox-precaching";

// Precache standard generato da vite-plugin-pwa (necessario per il funzionamento offline)
precacheAndRoute(self.__WB_MANIFEST);

// Ricezione di una notifica push, anche ad app completamente chiusa
self.addEventListener("push", (event) => {
  let payload = { title: "AC Home", body: "Hai una scadenza in arrivo." };
  try {
    if (event.data) payload = event.data.json();
  } catch (e) {
    // se il payload non e' JSON valido, usiamo il messaggio di default sopra
  }

  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      icon: "/icons/icon-192.png",
      badge: "/icons/icon-192.png",
      data: { url: payload.url || "/ac-home" },
    })
  );
});

// Tap sulla notifica: apre (o porta in primo piano) l'app su AC Home
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = event.notification.data?.url || "/ac-home";
  event.waitUntil(
    self.clients.matchAll({ type: "window" }).then((clientsArr) => {
      const client = clientsArr.find((c) => c.url.includes(url));
      if (client) return client.focus();
      return self.clients.openWindow(url);
    })
  );
});

// Ricezione della condivisione Android. Il contenuto rimane nel browser:
// il POST non viene inoltrato in rete, e il frammento non entra nei log HTTP.
self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "POST" || url.origin !== self.location.origin || url.pathname !== "/ricette/condividi") return;
  event.respondWith((async () => {
    const target = new URL("/ricette/importa", self.location.origin);
    try {
      const form = await request.formData();
      const params = new URLSearchParams();
      for (const [key, limit] of [["title", 200], ["url", 2000], ["text", 8000]]) {
        const value = form.get(key);
        if (typeof value === "string") params.set(key, value.slice(0, limit));
      }
      target.hash = params.toString();
    } catch { target.hash = "errore=1"; }
    return Response.redirect(target.href, 303);
  })());
});
