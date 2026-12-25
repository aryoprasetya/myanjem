# MyAnjem v6.11.5 — Location and PWA reliability fixes

## Perubahan
- Search, reverse geocoding, nearby places, and Share Target now call the same-origin `/api/geocode` Vercel Function. The browser no longer contacts the public Photon host directly.
- The proxy validates modes and coordinates, only contacts `https://photon.komoot.io`, retries transient provider errors once, applies short in-memory response caching, and returns upstream status information without exposing internal URLs or accepting arbitrary proxy targets.
- The Service Worker now clones each response at most once, checks `bodyUsed`, and performs cache writes through `event.waitUntil()` with a caught failure path. Caching errors cannot interrupt the page response.
- Manifest Share Target explicitly defines `enctype: application/x-www-form-urlencoded` for the GET share flow. For GET, this value is ignored by browsers according to the Web Share Target manifest rules.
- The app no longer intercepts `beforeinstallprompt`; Chrome's native installation UI/menu stays available. The footer button gives installation instructions instead of suppressing the browser prompt.

## Deployment
1. Upload the complete `myanjem-main` folder to the existing Vercel project.
2. Ensure `api/geocode.js` is deployed as a Vercel Function. Vercel builds files under the root `api/` directory as functions.
3. Deploy. No Apps Script, database, Cloudflare Turnstile, DNS, or Script Properties changes are required for this patch.
4. Open Chrome at `https://www.myanjem.my.id/order`, clear only the installed PWA cache if necessary (the worker cache is versioned `myanjem-shell-v6.11.5`), then test search, reverse coordinates, and share-target.
5. Check `/api/geocode?mode=health` to see whether the Vercel Function can reach the Photon provider. A success response means the proxy can reach Photon; a 502 response includes a diagnostic provider status.

## Troubleshooting
- `HTTP 429`: the public Photon instance is rate-limiting requests. Cached repeats help, but sustained use needs a self-hosted Photon instance or a commercial provider with an SLA.
- `HTTP 5xx` or timeout: the public Photon provider is temporarily unavailable; retry after a short interval.
- Vercel `404` on `/api/geocode`: the deployment root or API folder placement is incorrect. `api/geocode.js` must be under the root `myanjem-main/api/` directory.
- The `beforeinstallprompt` console message is removed by allowing Chrome's native prompt flow. Users can still install via Chrome menu > Install app / Add to Home screen.
