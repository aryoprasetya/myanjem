# MyAnjem Apps

This folder contains the Apps subdomain frontend for `https://apps.myanjem.my.id`.

- `index.html` — Apps home and bottom-navigation tabs.
- `account.html` — unified rider/driver/listing login and profile.
- `myride.html`, `mycar.html` — ride ordering services.
- `mybakul.html`, `mybakul-listing.html`, `mybakul-admin.html` — marketplace and seller/admin tools.
- `driver.html`, `invoice.html`, `share-location.html` — driver, invoice and PWA share pages.
- `apps.css`, `myanjem-apps-api.js` — shared Apps presentation and API client.
- `assets/` — service logos and banner artwork.
- `manifest.webmanifest`, `robots.txt`, `sitemap.xml` — Apps-host metadata.

The Vercel project root must remain the parent directory of this folder. Root-level `/api`, shared scripts/styles, `logo.png.png`, icons and `/sw.js` are shared by the public site and the Apps subdomain. Do not set Vercel Root Directory to this `apps` folder.
