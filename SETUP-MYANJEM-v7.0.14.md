# Panduan Deployment MyAnjem v7.0.14

Paket ini dibuat dari source ZIP yang sedang digunakan pengguna. Lakukan backup Spreadsheet dan project Apps Script sebelum mengganti kode.

## A. GitHub dan Vercel

1. Ekstrak ZIP.
2. Di repository GitHub, pastikan isi folder project berada pada root repository, atau atur Vercel **Settings → Build and Deployment → Root Directory** ke `myanjem-main` jika folder pembungkus itu ikut disimpan di repository.
3. Jangan arahkan Root Directory ke `apps`. `vercel.json`, `api/`, `code.gs`, `cloudflare-worker/`, file konfigurasi global, dan Service Worker berada di root project.
4. Push ke branch production dan deploy melalui Vercel.
5. Domain Apps tetap `apps.myanjem.my.id`; domain utama tetap `www.myanjem.my.id`.

Rute Apps yang dipertahankan:
- `/` dan `/apps` → beranda MyAnjem Apps.
- `/account` → akun terpadu.
- `/track` → riwayat pesanan Apps.
- `/myride`, `/mycar`, `/mybakul` → halaman layanan langsung.
- `/mybakul/listing`, `/mybakul/admin` → portal Listing dan moderasi.
- `/driver`, `/invoice`, `/share-location` → halaman terkait.

`/apps/index.html` merupakan file fisik internal. Pengunjung diarahkan ke URL pendek dan tidak perlu membuka halaman `index.html` secara manual.

## B. Cloudflare Worker (wajib deploy ulang)

1. Cloudflare Dashboard → **Workers & Pages** → `myanjem-api` → **Edit Code**.
2. Ganti kode Worker dengan `cloudflare-worker/worker.js` dari paket ini.
3. Klik **Deploy**.
4. Buka **Settings → Variables and Secrets**.
5. Pastikan Secret `MYANJEM_GAS_URL` tetap berisi URL Web App Apps Script yang valid, formatnya `https://script.google.com/macros/s/DEPLOYMENT_ID/exec`. Jangan memasukkan URL ini ke frontend.
6. `ALLOWED_ORIGINS` boleh tetap ada. Worker sekarang menggabungkan isinya dengan origin produksi default, sehingga setidaknya origin berikut tetap diizinkan:
   - `https://www.myanjem.my.id`
   - `https://myanjem.my.id`
   - `https://apps.myanjem.my.id`
7. Bila ingin menyimpan allowlist eksplisit di Dashboard, gunakan tipe **Text** dan nilai:

   `https://www.myanjem.my.id,https://myanjem.my.id,https://apps.myanjem.my.id`

8. Pastikan `MYANJEM_GAS_URL` bertipe **Secret**. Jangan menghapus atau mengganti nilainya kecuali deployment Apps Script benar-benar berubah.

Uji endpoint:

`https://myanjem-api.prasetyastudioservicehub.workers.dev/health`

Hasil yang diharapkan:
- `ok: true`
- `version: "1.0.5"`
- `upstreamConfigured: true`
- `upstreamValid: true`
- `allowedOriginCount` minimal `3`

Health hanya memeriksa format Secret dan konfigurasi gateway; health tidak membuktikan akses Spreadsheet, izin MailApp, atau transaksi produksi berhasil.

## C. Google Apps Script (wajib deploy ulang)

1. Buka project Apps Script yang terhubung ke Spreadsheet MyAnjem.
2. Ganti seluruh `Code.gs` dengan file `code.gs` dalam paket.
3. Simpan.
4. Buka **Deploy → Manage deployments → Edit** pada deployment Web App yang sedang dipakai, pilih **New version**, lalu Deploy. Mengedit deployment yang sama biasanya mempertahankan URL `/exec`.
5. Jika kamu membuat deployment baru dan URL `/exec` berubah, perbarui Secret `MYANJEM_GAS_URL` pada Worker dengan URL baru tersebut, lalu deploy Worker kembali.
6. Pastikan Script Properties berikut masih tersedia:
   - `MYANJEM_TURNSTILE_SECRET` — Secret Key Turnstile, bukan Site Key.
   - properti database/Spreadsheet yang sebelumnya digunakan project.
7. Jika izin layanan belum pernah diberikan atau Apps Script meminta otorisasi baru, jalankan `authorizeMyAnjemServices()` sekali dari editor dan setujui izin Spreadsheet, Drive, Mail, serta UrlFetch. Ini diperlukan untuk operasi database, upload foto/dokumen, pengiriman OTP/email, dan verifikasi Turnstile.
8. Jangan menjalankan fungsi diagnostik email ke alamat yang bukan milikmu. Jangan membagikan OTP, Secret, atau URL deployment rahasia.

## D. Cloudflare Turnstile

Pada widget Turnstile yang dipakai MyAnjem, pastikan Allowed Hostnames memuat:
- `www.myanjem.my.id`
- `myanjem.my.id`
- `apps.myanjem.my.id`

Site Key tetap pada konfigurasi frontend (`myanjem-config.js`). Secret Key hanya pada Script Properties `MYANJEM_TURNSTILE_SECRET`.

## E. Checklist uji setelah deployment

1. Buka Worker `/health` dan cek `upstreamValid: true` serta `allowedOriginCount >= 3`.
2. Buka `https://apps.myanjem.my.id/account`; uji login dan logout.
3. Uji OTP pendaftaran Penumpang. Pastikan email OTP diterima dan kode 6 digit dapat digunakan.
4. Uji pendaftaran Driver. Pastikan email OTP, Turnstile, foto profil, dan dokumen identitas lengkap. Pendaftaran driver menunggu persetujuan admin.
5. Uji pendaftaran Listing. Selesaikan Turnstile sebelum meminta OTP; kolom OTP berada tepat setelah email. Selesaikan Turnstile lagi sebelum submit jika widget direset sesudah mengirim OTP.
6. Uji MyRide dengan alamat yang dipilih dari saran peta dan Turnstile yang valid.
7. Uji MyCar hanya bila sudah ada driver Mobil berstatus APPROVED dan online. Tanpa mitra mobil terverifikasi/tersedia, server memang menolak order MyCar dengan pesan ketersediaan.
8. Login sebagai Penumpang, buka `/track`, pastikan riwayat muncul tiga nomor per halaman. Klik Lacak pada order dan pastikan halaman MyRide/MyCar membuka detail order yang dipilih.
9. Uji MyBakul dengan penjual aktif dan produk aktif.
10. Periksa bottom navigation: Tanya menonjol, Bantuan membuka `www.myanjem.my.id/about#help`, Akun membuka halaman akun.
11. Periksa tombol mengambang website utama pada halaman Apps.

## Catatan diagnosa

- HTTP 403 pada API: cek Origin dan allowlist Worker yang sudah di-deploy.
- HTTP 503 dari Worker: cek Secret `MYANJEM_GAS_URL` dan format `/exec`.
- HTTP 502 dari Worker: lihat **Workers → Logs** untuk error upstream/redirect Apps Script.
- Email OTP gagal: jalankan otorisasi layanan bila belum, cek kuota MailApp, alamat email, cooldown 60 detik, dan log Apps Script.
- Turnstile gagal: pastikan hostname Apps diizinkan dan Secret Key server benar.
- Bila halaman masih memakai file lama, tutup tab Apps, buka ulang, lalu hard refresh. Service Worker/cache dinaikkan ke v7.0.14.

Jangan menghapus record DNS utama, MX, SPF, DKIM, atau Secret lain yang sudah berjalan.
