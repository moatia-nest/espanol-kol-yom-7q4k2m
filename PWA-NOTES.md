# Installable app (PWA) - notes

Added December 2026 so the app can live on a home screen instead of inside a
browser tab. Built after the user hit WhatsApp's in-app browser, where audio
play() is blocked and the app cannot work properly.

## Files
- `manifest.webmanifest` - name "إسباني كل يوم", short_name "إسباني", lang ar,
  dir rtl, start_url `./`, display standalone, orientation portrait, theme and
  background `#4a0722`. Icons: 192, 512, and a 512 maskable.
- `icons/` - maroon square with the cream ñ: icon-192, icon-512,
  icon-maskable-512 (glyph inside the safe circle), apple-touch-icon-180.
- `sw.js` - service worker. Navigation is network-first; assets are
  stale-while-revalidate. At install it caches index.html and then warms the
  exact `app.js?v=` and `app.css?v=` that index.html references, so a cold
  offline open is not blank.
- `index.html` - manifest link, apple-touch-icon, mobile-web-app-capable.

## Rules for future changes
- Bump `CACHE` in sw.js (`espanol-kol-yom-vN`) whenever the shell list changes.
- Bump the build number in two places in app.js: `window.__build="NN"` and the
  `children:"NN"` inside the encyclopedia header line (`النسخة NN`). That line
  is how the user reports which build he is on.
- Keep navigation network-first. It is what makes a new build reach an
  installed app without the user clearing anything.
- Do not reload the page from the service worker's `updatefound` event; it left
  a tab spinning in testing. The build check on `visibilitychange` (function
  `qN` in app.js) compares the served bundle hash with the running one and
  reloads once, guarded by sessionStorage.
- Icons are generated with ImageMagick, DejaVu Serif Bold ñ on `#4a0722`.

## Verification
Live: manifest 200 `application/manifest+json`, all icons 200 `image/png`,
sw.js 200, worker active and controlling, cache holds index.html + current
`app.js?v=` + `app.css?v=` + icons. Not tested: Chrome's install prompt and a
real offline open (needs a device).
