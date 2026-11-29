# Singgah Lah: situs statis (GitHub Pages)

Salinan statis dari versi Laravel: HTML, CSS, dan JavaScript biasa, tanpa server dan tanpa langkah build saat dijalankan.
Semua halaman ada di root, semua tautan relatif.

## Isi

- `index.html`, `medan.html`, `lawang.html`, `karo.html`, `toba.html`, `nias.html`, `kredit.html`, `akun.html`, `admin.html`, `galat.html`, `404.html`
- `css/`, `js/`, `img/`, `favicon.ico`, `robots.txt`, `docs/daftar-foto.md`, `.nojekyll`
- `tools/build-static.mjs` (pembangun ulang) dan `tools/static-api.js` (pengganti `api.js` Laravel)

## Cara menerbitkan

1. Buat repositori GitHub baru.
2. Unggah seluruh isi folder ini ke root repositori (termasuk `.nojekyll`).
3. Buka Settings, lalu Pages, pilih Deploy from a branch, cabang `main`, folder `/ (root)`, Save.
4. Situs terbit di `https://<pengguna>.github.io/<nama-repo>/`.

## Membangun ulang setelah Laravel berubah

Perlu Node 18 atau lebih baru (tanpa dependensi).

1. Salin folder `resources/views` dan `public` dari proyek Laravel ke folder `laravel/` di repositori ini
   (jadi `laravel/resources/views/...` dan `laravel/public/...`).
2. Jalankan `node tools/build-static.mjs`.
   Pilihan: `--src <folder-laravel>` dan `--out <folder-keluaran>`.
3. Skrip berhenti dengan pesan `berkas:baris` bila menemukan Blade yang belum dikenal (misalnya `@if`, `@foreach`, `@include`);
   tangani kasus itu di skrip, jangan dibiarkan lolos.
4. Skrip menimpa `js/api.js` dengan `tools/static-api.js`, menambal `js/ui.js` (nama halaman tanpa `.html` dan satu kalimat pemberitahuan),
   mengubah `/img/...` menjadi `img/...`, lalu memindai keluaran. Jangan menyunting berkas keluaran langsung; ubah sumbernya.
5. Folder `laravel/` tidak perlu ikut diunggah ke GitHub Pages (boleh dimasukkan ke `.gitignore`).

## Akun, ulasan, dan admin lokal

Tidak ada server. Akun dan ulasan disimpan di `localStorage` peramban pengunjung, jadi tidak dibagikan antar perangkat
dan tidak ada keamanan sungguhan (kata sandi hanya di-hash SHA-256 dengan garam di sisi klien). Foto ulasan diperkecil
(sisi terpanjang sekitar 1000 px, JPEG) lalu disimpan sebagai data URL; bila penyimpanan penuh, muncul pesan dwibahasa.

Untuk mencoba halaman moderasi, buka situs di peramban, buka konsol (F12), lalu jalankan:

```js
SLAPP.makeAdmin('admin@contoh.id', 'kata-sandi-kamu')
```

Setelah itu masuk lewat tombol Masuk dengan email dan kata sandi tadi, lalu buka `admin.html` (atau tautan Moderasi di header).
Tidak ada kredensial admin di berkas mana pun. Admin hanya ada di peramban tempat perintah itu dijalankan.

Kalimat "Di situs statis ini, akun dan ulasan hanya tersimpan di peramban kamu." ada di satu tempat:
konstanta `STATIC_NOTE` di `js/ui.js` (ditambahkan oleh `patchUi` di skrip build). Untuk membuangnya, hapus tambalan itu di skrip lalu bangun ulang.

## Beda dengan versi Laravel (disengaja)

- Akun, ulasan, dan admin hidup di peramban pengunjung (tanpa server, tanpa data bersama, tanpa keamanan sungguhan).
- Tidak ada pembatasan laju (throttle) dari server.
- Halaman galat lewat `404.html` dan `galat.html?kode=403|404|419|429`.
- URL berupa `medan.html`, bukan `/etape/medan`.

## Yang masih perlu dikerjakan

- Ganti foto placeholder ("FOTO MENYUSUL") dengan foto asli sesuai `docs/daftar-foto.md` (nama berkas harus sama persis, huruf kecil/besar dihitung).
- Isi tautan kredit yang masih `[ISI]`.
- Watermark pada gambar peta Toba (`img/toba-danau.png`).
