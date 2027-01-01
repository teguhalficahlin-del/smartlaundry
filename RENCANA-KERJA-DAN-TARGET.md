# Rencana Teknis SmartLaundry

Rencana ini menetapkan urutan engineering dan syarat rilis. Pekerjaan bergerak dari fondasi lokal ke GitHub, GitHub Pages, lalu integrasi Firebase dan fitur operasional.

## 1. Status dan asumsi saat ini

- Folder lokal memiliki kerangka React, TypeScript, dan Vite di `web/` serta dashboard awal.
- Build TypeScript dan Vite berhasil memakai paket yang saat ini tersedia secara lokal.
- Repo GitHub `teguhalficahlin-del/smartlaundry` masih kosong. Git metadata lokal sudah diinisialisasi, tetapi remote belum berhasil dipasang.
- Project Firebase bernama **SmartLaundry** (`smartlaundry-verify`) dan aplikasi web **SmartLaundry Web** sudah dibuat. Authentication dan Firestore belum dikonfigurasi.
- Kegagalan akses npm dan izin tulis `.git/config` masih perlu dibereskan sebelum push dan clean install dapat diverifikasi.
- Target platform adalah web responsif/PWA untuk owner dan staf. Satu bisnis dan satu outlet menjadi batas pilot.
- Static frontend akan diterbitkan lewat GitHub Pages. Firebase menjadi backend. Firebase Hosting tidak dipakai dalam rencana ini.
- Estimasi delapan minggu mengasumsikan satu pengembang utama, akses npm/GitHub tersedia, dan umpan balik pemilik datang paling lambat dua hari kerja setelah demo.

## 2. Urutan kerja wajib

### Tahap A — Fondasi lokal

1. Tetapkan struktur proyek dan stack di folder kerja.
2. Lengkapi konfigurasi build, lint, typecheck, test, `.gitignore`, `.env.example`, dan README.
3. Pastikan file konfigurasi lokal Firebase di `.env.local` tidak masuk commit.
4. Jalankan clean install, typecheck, test, dan production build di komputer lokal.
5. Inisialisasi Git, tautkan remote repo, buat commit fondasi, lalu push ke branch `main`.

**Gerbang A** lulus ketika `npm install` atau `npm ci` berjalan dari kondisi bersih, build lokal berhasil, `git status` bersih setelah commit, remote benar, dan commit terlihat di GitHub.

### Tahap B — GitHub Pages

1. Tambahkan GitHub Actions workflow untuk build dan deploy static site.
2. Atur Vite base path sesuai nama repo `smartlaundry`.
3. Aktifkan GitHub Pages dengan GitHub Actions sebagai sumber deploy.
4. Push workflow dan verifikasi URL Pages, refresh route, aset, dan tampilan mobile.

**Gerbang B** lulus ketika workflow berstatus sukses, URL Pages bisa dibuka publik, aset tidak 404, dan preview hanya menampilkan UI tanpa data pelanggan nyata.

### Tahap C — Integrasi Firebase

1. Setelah preview Pages berfungsi, kunci region Firestore bersama pemilik sebelum membuat database karena lokasi database sulit diubah.
2. Aktifkan provider Firebase Authentication yang dipilih.
3. Daftarkan domain GitHub Pages sebagai authorized domain untuk Auth.
4. Aktifkan Firestore di project Firebase, siapkan emulator lokal, Security Rules deny-by-default, indeks, serta struktur koleksi.
5. Simpan Firebase web config sebagai konfigurasi klien publik yang terversi atau sebagai GitHub Actions variables dan `.env.local`. Jangan memasukkan service account atau secret server ke frontend.
6. Uji login dan isolasi data per business/outlet sebelum memasukkan data nyata.

**Gerbang C** lulus ketika Auth berfungsi pada localhost dan Pages, uji rules positif/negatif lulus di emulator, dan akun lintas bisnis tidak dapat membaca atau menulis data.

### Tahap D — Fitur laundry

1. Master data outlet, layanan/tarif/durasi, pelanggan, dan pengguna.
2. Kasir, kalkulasi harga, order, snapshot harga, nomor nota, dan detail order.
3. Status antrean/proses/siap diambil/selesai, pembayaran, dan pengeluaran.
4. Ringkasan serta laporan dengan filter periode dan rekonsiliasi nilai.
5. Cetak nota dari browser dan penyesuaian aksesibilitas/mobile.

### Tahap E — Launch

1. Selesaikan security review, QA, backup/restore drill, UAT pilot, dan dokumentasi.
2. Deploy release candidate lewat GitHub Actions ke Pages.
3. Jalankan smoke test production dan pastikan Firebase rules, domain, kuota, serta alert sesuai.
4. Rilis hanya setelah semua butir wajib di checklist launch lulus dan pemilik menyetujui.

## 3. Arsitektur

### Frontend dan deploy

- React, TypeScript, Vite, dan UI responsif.
- Source berada di repo GitHub. Pull/push ke `main` menjalankan GitHub Actions.
- GitHub Pages menyajikan hasil build Vite. Awal deploy memakai URL project Pages, dengan base path `/smartlaundry/`.
- Firebase Hosting tidak diaktifkan untuk jalur deploy ini.
- Firebase web config adalah konfigurasi browser. Keamanan data harus ditegakkan di Security Rules, Auth, dan App Check, bukan dengan menyembunyikan nilai konfigurasi.

### Firebase

- Firebase Authentication untuk akun staf.
- Cloud Firestore untuk bisnis, outlet, membership, pelanggan, layanan, order, pembayaran, pengeluaran, dan audit log.
- Firebase App Check untuk mengurangi permintaan dari klien yang tidak sah.
- Cloud Functions hanya untuk operasi yang memerlukan otoritas server, misalnya penomoran nota atomik atau integrasi pihak ketiga.
- Project SmartLaundry saat ini menjadi target development awal. Pemisahan staging/production menjadi keputusan sebelum data pilot dimasukkan.

### Model dan aturan data

- Dokumen tenant menyimpan `businessId`. Dokumen operasional juga menyimpan `outletId`.
- Koleksi awal `businesses`, `outlets`, `memberships`, `customers`, `services`, `orders`, `payments`, `expenses`, dan `auditLogs`.
- Order menyimpan snapshot nama layanan, harga, satuan, durasi, diskon, dan total saat dibuat. Perubahan tarif tidak mengubah order lama.
- Uang disimpan sebagai integer rupiah. Waktu disimpan sebagai timestamp dengan zona waktu outlet untuk tampilan.
- Status order `queued`, `processing`, `ready`, `completed`, dan `cancelled`. Setiap transisi mencatat waktu serta aktor.
- Pembayaran terpisah dari status order dan dapat mendukung pembayaran sebagian bila disetujui di Tahap A.
- Firestore Rules deny-by-default dan memeriksa membership, business, outlet, serta izin peran.
- Query utama dan laporan memiliki indeks Firestore terdokumentasi.

## 4. Proyeksi delapan minggu

| Minggu | Fokus | Deliverable | Gerbang selesai |
|---|---|---|---|
| 1 | Fondasi lokal, struktur folder, keputusan platform/aturan bisnis, clean install, lint/typecheck/test/build | Kerangka lokal, README, `.env.example`, build lokal | Build dari kondisi bersih berhasil dan tidak ada config lokal di git status |
| 2 | Git init, remote, commit/push awal, GitHub Actions, GitHub Pages | Repo berisi kerangka, preview Pages otomatis | Commit terlihat di remote, workflow sukses, URL Pages dan base path berfungsi |
| 3 | Firebase Auth, model tenant/outlet, Firestore emulator, Security Rules, domain Pages | Login dan fondasi data aman | Auth di localhost dan Pages, uji aturan tenant lulus |
| 4 | CRUD layanan, tarif, pelanggan, outlet, membership dan role | Master data operasional | Tambah/edit/cari/arsip lulus test dan izin diuji |
| 5 | Kasir dan order | Pembuatan order, kalkulasi, detail, snapshot tarif | Kalkulasi konsisten, submit ulang tidak membuat duplikat |
| 6 | Status cucian, pembayaran, pengeluaran | Siklus order sampai selesai | Semua transisi dan pembayaran tercatat serta dapat direkonsiliasi |
| 7 | Laporan, nota cetak, responsive QA, rules/index/backup review | Kandidat release | Tidak ada defect P0/P1, backup/restore teruji, report cocok dengan transaksi |
| 8 | UAT, perbaikan, dokumentasi, deployment dan smoke test | MVP launch | Checklist wajib lulus dan owner menyetujui go-live |

## 5. Target kualitas dan pilot

### Engineering

- Jalur end-to-end berhasil: login → outlet → pelanggan → order → status → pembayaran → selesai → laporan.
- Minimal 30 kasus uji otomatis untuk kalkulasi, validasi, izin, status, dan agregasi laporan, ditambah smoke test halaman inti.
- Semua acceptance criteria kritis punya test atau prosedur verifikasi.
- Tidak ada order duplikat dalam uji double-click, retry, dan refresh sesudah submit.
- p95 navigasi/list order di staging di bawah 2,5 detik pada dataset dan koneksi uji yang disepakati.
- Tidak ada defect P0/P1 terbuka saat launch.

### Keamanan dan data

- Tes Security Rules positif dan negatif lulus untuk tenant, outlet, dan role.
- Firebase Emulator Suite dipakai sebelum perubahan rules atau data model masuk production.
- Tidak ada data pelanggan nyata di fixture, log, screenshot, atau test.
- Backup aktif dan satu simulasi pemulihan selesai sebelum pilot.
- Prosedur retensi, koreksi, ekspor, dan penghapusan data tersedia.

### Pilot 30 hari

- Satu outlet aktif dan setiap staf operasional memiliki akun sendiri.
- Sekurangnya 95% order outlet tercatat di aplikasi pada akhir minggu kedua.
- Minimal 100 order pilot untuk mengukur alur, performa, dan akurasi laporan.
- Tidak ada insiden kehilangan data atau akses lintas bisnis.
- Penanggung jawab support merespons masalah kritis pada hari kerja yang sama.

## 6. Checklist launch, semua butir wajib lulus

### Fondasi lokal dan GitHub

- [ ] Struktur source dan dokumentasi berada di folder proyek lokal.
- [ ] `.env.local`, credential, dan data pelanggan tidak masuk Git.
- [ ] Clean install berhasil dan lockfile dependency tercatat di repo.
- [ ] Typecheck, lint, test, dan build production lulus lokal dan CI.
- [ ] Remote GitHub menunjuk ke repo yang benar dan branch `main` berisi commit release.
- [ ] GitHub Actions workflow deploy Pages sukses dari commit release.
- [ ] URL Pages dapat dibuka, refresh halaman tidak rusak, base path benar, dan tidak ada aset 404.
- [ ] Preview publik tidak memuat fixture atau data pribadi.

### Produk dan operasi

- [ ] Alur order, pembatalan, pembayaran sebagian/pelunasan, dan penutupan kas diputuskan serta diuji.
- [ ] Owner menyetujui layanan, tarif, satuan, durasi, format nota, dan timezone outlet.
- [ ] Hak akses tiap role ditinjau dengan akun uji terpisah.
- [ ] Nota menampilkan outlet, rincian order, total, pembayaran, sisa tagihan, serta estimasi selesai.
- [ ] Prosedur gangguan internet/Firebase tersedia.
- [ ] Pengguna pilot menyelesaikan UAT jalur kasir utama.

### Firebase dan keamanan

- [ ] Region Firestore dipilih pemilik dan dicatat sebelum database dibuat.
- [ ] Provider Authentication, authorized domain Pages, dan redirect diuji.
- [ ] Firestore Security Rules deny-by-default dan semua uji rules lulus.
- [ ] App Check disiapkan untuk production.
- [ ] Indeks Firestore terdeploy.
- [ ] Batas kuota, billing, alert biaya, dan pemilik project diketahui.
- [ ] Backup aktif dan simulasi pemulihan berhasil.
- [ ] Service account/secret tidak berada di frontend, Git, atau output build.

### Privasi dan dukungan

- [ ] Kebijakan privasi dan syarat penggunaan mencerminkan data yang dikumpulkan.
- [ ] Log tidak memuat password, token, atau nomor telepon penuh.
- [ ] Prosedur koreksi, ekspor, dan penghapusan data pelanggan tersedia.
- [ ] Kontak dukungan dan prosedur menonaktifkan akun staf tersedia.

### Rilis dan rollback

- [ ] Versi, commit SHA, dan catatan rilis dicatat.
- [ ] Production bebas dari fixture dan migrasi diuji lebih dahulu.
- [ ] Smoke test Pages dan alur Firebase lulus setelah deploy.
- [ ] Rencana rollback frontend dan pemulihan data diketahui.
- [ ] Pemantauan error serta kuota diperiksa setelah deploy.
- [ ] Owner memberi persetujuan go-live.

## 7. Keputusan go/no-go

**GO** hanya jika fondasi lokal, GitHub, Pages, Firebase, UAT, dan semua checklist wajib lulus secara berurutan. Tidak boleh melewati gerbang jika build, hak akses data, kalkulasi uang, backup, atau smoke test masih gagal.

**NO-GO** jika ada risiko akses lintas bisnis, kehilangan atau duplikasi order, laporan uang salah, secret terekspos, pemulihan belum terbukti, atau pemilik tidak dapat memulihkan akses.

## 8. Di luar launch pertama

Aplikasi pelanggan, live tracking antar-jemput, WhatsApp otomatis, QRIS otomatis, integrasi Bluetooth native, offline transaksi penuh, payroll, loyalty, dan akuntansi lengkap. Prioritasnya ditetapkan setelah hasil pilot.
