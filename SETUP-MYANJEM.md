# MyAnjem v6.11.2 — panduan aktivasi

Folder ini berisi source website, backend Apps Script, konfigurasi SEO/domain, dan PWA. Beberapa bagian memerlukan kredensial atau perubahan pada akun Cloudflare/Vercel milik pemilik domain; bagian tersebut sengaja tidak diisi dengan nilai tebakan.

## 1. Cloudflare Turnstile (wajib sebelum menerima pesanan/pendaftaran driver)

1. Masuk ke Cloudflare Dashboard → Turnstile → Add widget.
2. Pilih mode Managed.
3. Tambahkan hostname berikut pada widget:
   - `www.myanjem.my.id`
   - `myanjem.my.id`
4. Simpan, lalu salin **Site Key** dan **Secret Key**.
5. Buka `myanjem-config.js` dan ganti nilai `PASTE_CLOUDFLARE_TURNSTILE_SITE_KEY` dengan Site Key.
6. Buka Apps Script project yang dipakai MyAnjem → Project Settings → Script Properties. Tambahkan:
   - Property: `MYANJEM_TURNSTILE_SECRET`
   - Value: Secret Key dari Cloudflare.
7. Jalankan `authorizeMyAnjemServices()` satu kali dari editor Apps Script dan setujui izin Spreadsheet, Drive, Mail, serta UrlFetch.
8. Deploy Apps Script sebagai **New version**. Pertahankan deployment sebagai Web App dengan Execute as: Me dan akses sesuai konfigurasi API MyAnjem sebelumnya.

Pemeriksaan server memakai Cloudflare Siteverify, memvalidasi `success`, hostname, dan action. Jangan menaruh Secret Key di HTML, JavaScript frontend, Git repository publik, atau Script Property yang dapat dibaca client.

Catatan: token Turnstile memang hanya berlaku 5 menit dan sekali pakai. Masa berlaku ini berbeda dari kode OTP email MyAnjem yang sudah dinaikkan menjadi 10 menit.

## 2. Aktifkan pembatalan pesanan otomatis

1. Buka Apps Script editor.
2. Pilih fungsi `installMyAnjemAutomations`.
3. Klik Run dan setujui izin pembuatan trigger bila diminta.
4. Pastikan di Triggers terdapat handler `expireUnassignedOrders_` dengan jadwal setiap 1 menit.

Perilaku:
- Menit ke-15 sejak pesanan dibuat: halaman lacak menampilkan saran untuk mempertimbangkan pembatalan.
- Setelah 20 menit tanpa driver menerima: pesanan berstatus `CANCELLED` otomatis dan event sistem tercatat.
- Trigger memeriksa tiap 1 menit, sehingga pemrosesan background dapat terjadi hingga sekitar 1 menit setelah ambang 20 menit. Saat pengguna meminta status pesanan, backend juga memeriksa dan membatalkan pesanan kedaluwarsa pada saat itu.
- Penghitung dimulai dari waktu pesanan dibuat (`createdAt`), termasuk pesanan terjadwal, karena permintaan saat ini langsung dibroadcast kepada driver setelah dibuat.

Fungsi ini tidak menghapus histori pesanan. Pastikan trigger tampil aktif setelah dijalankan.

## 3. Domain www dan DNS Vercel

Konfigurasi source saat ini memakai domain kanonis `https://www.myanjem.my.id` dan mengarahkan domain apex `myanjem.my.id` ke versi `www`.

Di Vercel:
1. Buka Project MyAnjem → Settings → Domains.
2. Tambahkan `www.myanjem.my.id` dan `myanjem.my.id` ke project yang sama.
3. Jadikan `www.myanjem.my.id` domain utama; arahkan apex `myanjem.my.id` ke `www.myanjem.my.id`.
4. Di DNS provider yang mengelola domain, masukkan record A untuk apex dan CNAME untuk `www` persis sesuai nilai yang ditampilkan Vercel pada project tersebut. Jangan menebak nilai IP/CNAME dari project lain.
5. Jangan menghapus atau mengganti record MX, SPF, DKIM, DMARC, dan TXT verifikasi email yang sudah ada. Mengubah A/CNAME website saja tidak memerlukan pemindahan nameserver.
6. Setelah Vercel menyatakan domain valid, pastikan sertifikat HTTPS/SSL aktif dan uji kedua alamat.

`vercel.json` sudah menyiapkan redirect apex → www serta URL bersih seperti `/home`, `/about`, `/order`, `/track`, `/account`, dan `/invoice`. File ini tidak dapat mendaftarkan domain ke akun Vercel atau mengubah DNS provider secara otomatis.

## 4. SEO

Sudah disiapkan pada source:
- title dan meta description per halaman;
- canonical URL berbasis `https://www.myanjem.my.id`;
- Open Graph dan Twitter metadata;
- Organization dan WebSite JSON-LD pada homepage;
- `robots.txt` dan `sitemap.xml`;
- redirect file lama seperti `/home.html`, `/index.html`, dan `/invoice.html` ke URL bersih;
- halaman utilitas/pribadi memakai `noindex`.

Setelah domain www live:
1. Buka Google Search Console dan verifikasi property `https://www.myanjem.my.id`.
2. Submit sitemap `https://www.myanjem.my.id/sitemap.xml`.
3. Gunakan URL Inspection untuk homepage dan halaman publik About/Sehat Jiwa.
4. Halaman Akun, Admin, Driver, Invoice, dan Lacak sengaja `noindex`; halaman tersebut bukan target halaman hasil pencarian publik.

SEO tidak menjamin peringkat atau waktu indeks tertentu. Hasil bergantung pada crawl, kualitas konten, reputasi domain, dan evaluasi mesin pencari.

## 5. Install MyAnjem di Chrome Android

PWA manifest, ikon 192×192/512×512, maskable icon, service worker, halaman offline, dan tombol instalasi footer sudah disiapkan.

Setelah domain live dengan HTTPS:
1. Buka `https://www.myanjem.my.id` menggunakan Chrome Android.
2. Gunakan menu Chrome (⋮) → **Install app** atau **Tambahkan ke layar utama**. Tombol petunjuk di footer menjelaskan langkah pemasangan.
3. Bila prompt belum muncul, buka menu Chrome `⋮` → **Install app** atau **Tambahkan ke layar utama**.

Ketersediaan prompt diputuskan browser/perangkat. Tombol footer memberi instruksi fallback jika Chrome belum menyediakan prompt instalasi.

## 6. Penghapusan Ads

Kode backend, route API, tabel schema Ads, integrasi Duitku Ads, dan UI Ads sudah dilepas dari source. Tab Ads lama yang mungkin sudah ada di Google Spreadsheet tidak dihapus otomatis, agar histori/data lama tidak hilang. Tab tersebut tidak dipakai oleh aplikasi pada versi ini.

## 7. Pemeriksaan konfigurasi admin

Pada `code.gs`, `ADMIN_PASSWORD` masih berupa nilai placeholder `CHANGE_THIS_BEFORE_DEPLOYMENT`. Ganti dengan sandi admin unik dan kuat sebelum deployment produksi. Jangan menggunakan kata sandi contoh atau membagikannya.

## 8. Urutan rilis yang disarankan

1. Isi Site Key pada `myanjem-config.js`.
2. Isi Script Property `MYANJEM_TURNSTILE_SECRET`.
3. Ganti `ADMIN_PASSWORD` placeholder.
4. Jalankan `authorizeMyAnjemServices()`.
5. Jalankan `installMyAnjemAutomations()`.
6. Deploy Apps Script sebagai versi baru.
7. Deploy folder website ini ke Vercel.
8. Daftarkan apex + www pada Vercel dan verifikasi DNS/HTTPS.
9. Uji Turnstile pesanan, Turnstile pendaftaran driver, OTP email 10 menit, warning menit ke-15, auto-cancel, navigasi Invoice, dan install PWA di Chrome Android.

Pemeriksaan source statis tidak menggantikan pengujian langsung di Apps Script, Cloudflare, Vercel, DNS, atau perangkat pengguna.
