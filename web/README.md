# SmartLaundry Web

Frontend awal SmartLaundry menggunakan React, TypeScript, dan Vite. Folder ini menjadi fondasi UI responsif untuk owner dan staf outlet.

## Menjalankan secara lokal

1. Pastikan Node.js 20.19+ atau 22.12+ tersedia.
2. Salin `.env.example` menjadi `.env.local` dan isi konfigurasi Firebase dari project `smartlaundry-verify`.
3. Jalankan `npm install`.
4. Jalankan `npm run dev`.

Project Firebase memiliki aplikasi web `SmartLaundry Web`. Firestore dan Authentication belum diaktifkan atau dikonfigurasi. Modul pesanan, pelanggan, layanan, dan laporan belum menyimpan data.

## Catatan lingkungan

Konfigurasi Firebase web adalah konfigurasi klien. `.env.local` tidak boleh dikomit. Keamanan data tetap harus ditegakkan melalui Firebase Security Rules, App Check, dan konfigurasi autentikasi sebelum data nyata dipakai.
# SmartLaundry

Web app untuk satu outlet laundry dengan autentikasi Firebase, peran owner dan karyawan, dan Firestore Standard.

## Firebase tanpa billing

- Project Firebase: `smartlaundry-verify`
- Firestore: Standard, database `(default)`, lokasi `asia-southeast2` (Jakarta)
- Login: Google Sign-In, dengan profil karyawan nonaktif sampai owner menyetujuinya
- SMS login, scheduled backup, Cloud Functions, dan layanan yang meminta upgrade billing tidak dipakai.
- `web/.env.production` berisi konfigurasi client Firebase untuk build GitHub Pages. Variabel `VITE_*` menjadi bagian bundle browser, jadi nilainya adalah konfigurasi publik Firebase Web App dan bukan tempat menyimpan kredensial privat.

## Profil dan kewenangan

Dokumen `users/{uid}` memakai field `displayName` (string), `email` (string), `role` (`owner` atau `employee`), `active` (boolean), dan `createdAt` (timestamp). Akun Google baru hanya dapat membuat profil employee nonaktif untuk dirinya sendiri. Owner mengakses Ringkasan, Pesanan, Pelanggan, Layanan, Laporan, dan Karyawan. Dari menu Karyawan, owner dapat menyetujui atau menonaktifkan profil. Karyawan mengakses Ringkasan, Pesanan, dan Pelanggan. Rules menolak perubahan role oleh pemilik akun sendiri.

Untuk menyiapkan owner pertama, masuk dengan akun Google pada situs aplikasi. Login pertama membuat dokumen `users/{UID}` berstatus employee nonaktif. Salin UID dari Firebase Authentication Console, lalu di Firestore Console ubah field `role` menjadi `owner` dan `active` menjadi `true`. Profil sudah memuat `displayName`, `email`, dan `createdAt`. Langkah ini hanya untuk bootstrap awal karena belum ada owner yang dapat menyetujui profil. Setelah itu, karyawan dapat masuk dengan Google, lalu owner menyetujui profilnya dari menu Karyawan. Karyawan harus masuk kembali setelah disetujui.

## Pengembangan dan deploy

```powershell
cd web
npm ci
npm run build
```

Rules ada di `../firestore.rules`. Deploy rules setelah memasang Firebase CLI dan memilih project `smartlaundry-verify` dengan akun yang punya izin Firebase:

```powershell
firebase deploy --only firestore:rules --project smartlaundry-verify
```

GitHub Pages membangun UI dari push ke branch `main`. Periksa hasil workflow setelah push.

## Cakupan saat ini

Login Google, alur pengajuan profil employee nonaktif, persetujuan owner, dan tampilan berdasarkan role tersedia. Modul order, pelanggan, layanan, dan laporan masih berupa layar tahap berikutnya. Angka dashboard masih tampilan awal dan belum dihitung dari Firestore.
