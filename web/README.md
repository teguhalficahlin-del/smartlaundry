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
