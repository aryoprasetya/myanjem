# MyAnjem Apps

Folder ini berisi frontend untuk `https://apps.myanjem.my.id`.

## Halaman aktif
- `index.html` — beranda Apps.
- `account.html` — akun dan profil terpadu.
- `riwayat.html` — riwayat dan pintasan pelacakan pesanan.
- `tanya.html` — halaman bantuan Tanya MyAnjem.
- `toko.html` — etalase publik toko MyBakul.
- `myride.html`, `mycar.html` — layanan perjalanan.
- `mybakul.html`, `mybakul-listing.html`, `mybakul-admin.html` — marketplace dan portal penjual/admin.
- `driver.html`, `invoice.html`, `share-location.html`, `lacak.html` — driver, invoice, berbagi lokasi, dan detail pelacakan.

## Aset bersama
- `apps.css` dan `myanjem-apps-api.js` — style serta klien API Apps.
- `assets/` — ilustrasi layanan dan banner.
- `manifest.webmanifest`, `robots.txt`, `sitemap.xml` — metadata khusus Apps.
- `myanjem-global.js`, `myanjem-consistency.css`, `myanjem-config.js`, `myanjem-turnstile.js`, dan `sw.js` berada di root repository dan dipakai bersama oleh website publik serta Apps.

**Penting:** root Vercel harus tetap folder induk yang memuat `apps/`, `api/`, konfigurasi, aset global, dan `sw.js`. Jangan mengubah Vercel Root Directory menjadi folder `apps`.
