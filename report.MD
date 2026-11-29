# Laporan progres TRIPIN

**Periode:** 24–29 November 2026  
**Checkpoint terakhir:** branch `dev`, commit [`a7ccd4c`](https://github.com/muhfajri24/tripin/commit/a7ccd4c53b8327a466b6c7537db93b7710515432), [CI berhasil](https://github.com/muhfajri24/tripin/actions/runs/46249177403).  
**Sumber status aktif:** [GitHub Project TRIPIN](https://github.com/users/muhfajri24/projects/1) dan [Issues](https://github.com/muhfajri24/tripin/issues). Angka status di bawah adalah snapshot 29 November, bukan status otomatis untuk hari berikutnya.

## Ringkasan untuk kelompok

TRIPIN sudah memiliki alur perencanaan perjalanan tamu yang tersambung ke API backend: pengguna menulis rencana dari dashboard, sistem mengambil parameter yang jelas dari kalimat, hanya menanyakan parameter yang belum ada, lalu menyusun itinerary dengan kategori, budget, rombongan, durasi, prioritas rute, dan hotel sebagai titik awal/akhir. Hasil menampilkan jadwal kunjungan, jeda makan, estimasi biaya, alasan pemilihan tempat, ketidakpastian data, peta, dan tautan rute Google Maps. Pengguna dapat menyimpan rencana pada browser, meminta alternatif, serta menghitung ulang setelah perubahan atau penutupan tempat.

**Status Project:** 23 Done, 9 In Progress, 5 Review, 8 Blocked (45 item). Kode terbaru sudah di-push ke `dev` dan CI hijau. **Rilis `main` dan kesiapan demo nasional penuh belum selesai.** Katalog nasional mempunyai banyak nama/lokasi, tetapi harga, jam buka, identitas, dan status bisnis lokal pada snapshot OSM belum tervalidasi. Server HTTPS tetap, uji HP fisik, konfirmasi data pada tanggal demo, dan review manusia masih menjadi gate terpisah.

## Kronologi pekerjaan

| Waktu | Progres dan keputusan | Contoh bukti |
| --- | --- | --- |
| **24 Nov — fondasi** | Audit produk, kontrak canonical API, FastAPI, fixture, repository tempat lokal, planner berbasis constraint, edit/replan, penyimpanan browser, dan QA dasar dibuat. Navigasi tamu tanpa login dipertahankan. | Commit [`f00b2f6`](https://github.com/muhfajri24/tripin/commit/f00b2f6), [`20f7752`](https://github.com/muhfajri24/tripin/commit/20f7752), [`25e72c4`](https://github.com/muhfajri24/tripin/commit/25e72c4); [validasi awal](docs/RELEASE_VALIDATION.md). |
| **24–25 Nov — integrasi desain dan API** | Redesign FE sempat mengaktifkan data mock pada alur utama. Alur aktif kemudian disambungkan kembali ke parser, planner, katalog, itinerary, dan storage canonical; error API tidak lagi menghasilkan itinerary fiktif. Replan menolak snapshot katalog yang isinya berubah. | Commit [`854ecd3`](https://github.com/muhfajri24/tripin/commit/854ecd3), [`2ce36ba`](https://github.com/muhfajri24/tripin/commit/2ce36ba); [integration recheck](docs/INTEGRATION_RECHECK.md). |
| **26–27 Nov — data dan keamanan** | Katalog Yogyakarta v0.4 diaktifkan sebagai versi baru dengan 9 baris dan parity lokal/Supabase. Empat tabel prototipe guest yang sebelumnya terlalu terbuka ditutup untuk `anon`/`authenticated`; trip guest tetap disimpan di browser. Katalog demo Jabodetabek dibuat terpisah dari katalog planner. | Commit [`507c2f4`](https://github.com/muhfajri24/tripin/commit/507c2f4), [`16dfd6d`](https://github.com/muhfajri24/tripin/commit/16dfd6d), [`95fecb3`](https://github.com/muhfajri24/tripin/commit/95fecb3); [keputusan storage privat](docs/PRIVATE_TRIP_STORAGE_DECISION.md). |
| **27 Nov — cakupan Indonesia** | Lookup daerah Indonesia dan snapshot OSM untuk sejumlah area ditambahkan. Hotel dipakai sebagai anchor rute, bukan destinasi wisata. Nama hotel yang tidak ada dalam daftar awal dapat dicari dan dipilih dari kandidat yang memiliki lokasi. | Commit [`0774245`](https://github.com/muhfajri24/tripin/commit/0774245), [`9f23b8c`](https://github.com/muhfajri24/tripin/commit/9f23b8c). |
| **28 Nov — alur sesuai evaluasi pengguna** | Dashboard menjadi pintu masuk brief. Kalimat lengkap langsung diproses; brief parsial membuka pertanyaan yang kurang saja. Mode Terdekat, Hemat, dan Seimbang diperjelas; alternatif menghindari tempat yang baru ditampilkan bila kandidat memungkinkan. Waktu makan, saran keberangkatan, dan alasan tempat diperjelas. | Commit [`647570b`](https://github.com/muhfajri24/tripin/commit/647570b), [`f9654b6`](https://github.com/muhfajri24/tripin/commit/f9654b6). |
| **29 Nov — perbaikan HP dan keandalan** | Pencarian hotel yang jauh dari pusat area diperbaiki, gulir sentuh pada panel HP diperbaiki, Discovery memakai katalog backend tanpa fallback fakta rekaan, timeout/retry lookup ditambahkan, dan kandidat hotel menampilkan asal data serta biaya yang belum diketahui. Kandidat editor dibatasi pada area trip. | Commit [`ce6d98a`](https://github.com/muhfajri24/tripin/commit/ce6d98a), [`35e6daf`](https://github.com/muhfajri24/tripin/commit/35e6daf), [`0281954`](https://github.com/muhfajri24/tripin/commit/0281954), [`c3f2a47`](https://github.com/muhfajri24/tripin/commit/c3f2a47), [`45ab806`](https://github.com/muhfajri24/tripin/commit/45ab806). |
| **29 Nov — audit terbaru** | Versi snapshot nasional kini mengikuti isi area, bukan label tanggal tetap. Mode Hemat menjelaskan batasnya ketika harga tidak diketahui. Browser QA dashboard, peta/editor, simpan/reload, dan replan diuji ulang. #14 dan #29 naik dari Blocked/In Progress ke Review; keduanya belum Done. | Commit [`ef7ec3c`](https://github.com/muhfajri24/tripin/commit/ef7ec3c), [`a7ccd4c`](https://github.com/muhfajri24/tripin/commit/a7ccd4c). |

## Cara kerja produk pada checkpoint ini

1. **Dashboard dan brief:** pengguna menulis tujuan, durasi, kategori, bersama siapa, dan budget. Parser bahasa Indonesia mengisi parameter yang dapat dikenali dan hanya membuka pertanyaan yang kurang. Input pengguna tetap dapat dikoreksi.
2. **Hotel:** untuk perjalanan menginap, pengguna memilih hotel dari kandidat yang memiliki koordinat. Hotel menjadi titik keberangkatan dan kembali. Tarif kamar yang tidak diketahui tetap ditandai tidak diketahui; estimasi pengguna dicatat sebagai asumsi pengguna.
3. **Rekomendasi:** planner memilih tempat yang cocok dengan kategori dan constraint waktu/budget. Terdekat menekankan waktu tempuh perkiraan; Hemat membandingkan biaya yang diketahui atau estimasi pengguna; Seimbang menggabungkan relevansi, waktu, dan biaya. Kandidat alternatif dapat berbeda jika katalog mempunyai cukup tempat.
4. **Rundown:** hasil memuat urutan harian, estimasi berangkat dan tiba, durasi kunjungan, makan, kembali ke hotel, ledger biaya, peta, dan alasan tiap tempat. Perjalanan dihitung dari jarak garis lurus dengan heuristik berkendara, bukan lalu lintas langsung.
5. **Perubahan rencana:** pengguna dapat mengedit, mengunci, melaporkan keterlambatan/penutupan, membandingkan sebelum–sesudah, dan menyimpan revisi. Constraint yang tidak dapat dipenuhi menghasilkan konflik yang terlihat.
6. **Discovery:** katalog perencana dan sampel demo Jabodetabek dipisahkan. Kartu demo menyebut sumber/tanggal cek bila tersedia dan tidak mengklaim sampel sebagai seluruh tempat Indonesia.

“Kecerdasan” saat ini berupa parser, aturan pemeringkatan, penjadwalan berbasis constraint, pemeriksaan ulang, dan tes skenario. **Belum ada pelatihan model AI atau agent runtime.** Mutu rekomendasi nasional terutama dibatasi kelengkapan dan keakuratan data tempat, jam, harga, serta rute jalan. Menambah model tanpa data rujukan yang benar tidak akan membuktikan rekomendasi lebih akurat.

## Data, biaya, dan batas klaim

| Sumber | Kondisi terverifikasi | Batas penggunaan |
| --- | --- | --- |
| **Yogyakarta v0.4** | 9 baris canonical; checksum lokal/live cocok; API baca, rencana 1/2/3 hari, dan replan teruji. | Jam/tarif/pengecualian pada tanggal demo masih harus dicek per tempat. Tarif yang tidak ada tidak dijadikan nol. |
| **Snapshot nasional OSM** | [Audit](qa/release/national-snapshot-audit.json): 13 area, 1.432 tempat (497 attraction, 522 food, 413 lodging), semuanya memiliki koordinat. | Tidak ada harga atau jam buka yang terverifikasi dalam snapshot ini; identitas dan status usaha lokal juga belum dicek per baris. Area di luar snapshot perlu provider lookup yang dapat gagal. |
| **Katalog demo Jabodetabek** | API read-only, filter/pagination, dan tampilan Discovery tersedia. | 15 sampel awal dan inventaris 14 wilayah masih memerlukan audit cakupan #48. Bukan direktori lengkap. |
| **Budget dan hotel** | Budget per orang/rombongan dinormalisasi; biaya diketahui, biaya asumsi pengguna, dan item unknown dipisahkan. | Tidak ada booking, kepastian kamar, tarif tanggal perjalanan, atau total akhir jika masih ada komponen unknown. |

Contoh keterbatasan nyata: uji Banten pernah berhasil memilih Royal Krakatau Hotel dan menyusun rencana, tetapi uji berikutnya menemukan lookup provider nasional HTTP 503. Aplikasi kini memiliki batas tunggu, pesan kegagalan, dan retry; lokasi tanpa snapshot tetap bergantung pada provider eksternal. Rincian ada di [backlog katalog](docs/NATIONAL_CATALOG_BACKLOG.md).

## Keamanan dan penyimpanan

- Trip guest tersimpan pada **browser/perangkat yang sama**. Belum ada sinkronisasi akun, backup cloud, atau pemulihan antarperangkat.
- Empat tabel prototipe `itineraries`, `itinerary_items`, `saved_places`, dan `app_settings` tetap ada, tetapi akses publiknya ditutup. Katalog tempat publik berada di jalur read-only terpisah.
- Cloud save baru boleh diaktifkan setelah desain identitas, ownership per pengguna, RLS, import/recovery, tes lintas akun, dan review manusia. Lihat [keputusan storage privat](docs/PRIVATE_TRIP_STORAGE_DECISION.md).
- FE aktif tidak menaruh Google Places key di browser dan tidak membuat rating, review, jam, harga, atau status UMKM dari fallback rekaan.

## Pengujian terbaru

| Pemeriksaan | Hasil | Bukti |
| --- | --- | --- |
| Backend pytest | **171 lulus**, 1 warning deprecation Starlette/httpx | Commit `ef7ec3c`; CI pada commit tersebut lulus. |
| Ruff lint dan format | Lulus | Commit `ef7ec3c`; CI. |
| Supabase live preflight | `liveRead=true`, 9 baris, validasi canonical dan parity lokal/live lulus | [HTTP recheck](qa/release/live-http-recheck-2026-11-29.json), [CI](https://github.com/muhfajri24/tripin/actions/runs/46248219962). |
| HTTP live | List/filter/detail, plan 1/2/3 hari, closure replan lulus | [HTTP recheck](qa/release/live-http-recheck-2026-11-29.json). |
| Browser dashboard HP 390×844 | 4 langkah lulus: brief lengkap, alternatif, pertanyaan yang kurang, pilihan hotel | [Hasil browser](qa/release/dashboard-brief-browser.json). |
| Browser peta/editor HP 390×844 | 3 langkah lulus: marker/rute, tile outage yang benar-benar disuntikkan, navigasi editor | [Hasil browser](qa/release/map-editor-browser.json). |
| Browser desktop 1440×960 | 4 langkah lulus: plan canonical, simpan/reload, closure/revisi, delay; tanpa page error | [Hasil browser](qa/release/desktop-current-browser.json). |
| CI commit terakhir | Backend quality/HTTP dan frontend tests/build berhasil | [GitHub Actions `a7ccd4c`](https://github.com/muhfajri24/tripin/actions/runs/46249177403). |

Tes browser di atas memakai Chrome lokal/emulasi. Hasil tersebut **belum** membuktikan Safari pada HP fisik, render rute penuh Google Maps eksternal, atau performa jaringan tempat demo. Skenario gangguan provider juga diuji; gagal ketika provider tidak tersedia adalah keadaan produk yang harus diberi pesan jelas, bukan data pengganti yang dibuat-buat.

## Status backlog dan kebutuhan tiap peran

| Status | Issue | Catatan untuk kelompok |
| --- | --- | --- |
| **Done — 23** | #4, #5, #7, #8, #9, #11, #12, #13, #15, #16, #17, #21, #24, #25, #26, #28, #31, #40, #41, #43, #45, #46, #49 | Status Project telah Done; tetap lakukan regresi jika data, FE, atau release SHA berubah. |
| **Review — 5** | #6, #14, #29, #33, #44 | #14 parity/live API dan #29 QA desktop punya bukti terbaru. #6 perlu sign-off payload FE/DE; #33 perlu audit sumber data; #44 perlu review manusia atas dampak migration. Tidak ditutup hanya karena CI hijau. |
| **In Progress — 9** | #18, #19, #20, #22, #23, #32, #39, #42, #48 | FE candidate/ledger/editor/Maps/Explore/UX/integrasi; evaluasi routing P2; audit cakupan Jabodetabek. Pemeriksaan QA membantu tetapi tidak otomatis menuntaskan acceptance tiap owner. |
| **Blocked — 8** | #10, #27, #30, #34, #35, #36, #37, #38 | Sumber dua attraction, target HTTPS tetap, HP fisik, freeze scope, konfirmasi data demo, acceptance rilis, rehearsal tim, dan PR `dev`→`main` ber-review. |

**Shakira (FE):** lanjutkan #18, #19, #20, #22, #23, #32, dan #42 sesuai issue/slot file; tinjau contoh payload #6 dan hasil peta serta alasan rekomendasi pada HP.  
**Tianisa (Data):** selesaikan sumber dua attraction #10, audit #33 dan #48, lalu cek jam/hari tutup/tarif sesuai tanggal demo pada #35; unknown tetap unknown.  
**Fajri (BE/QA/PM):** koordinasikan review #6/#14/#29/#44, target HTTPS #27, HP fisik #30, keputusan scope #34, acceptance #36, rehearsal #37, dan PR rilis #38 setelah gate lulus. Evaluasi routing #39 tetap tidak mengubah klaim rute saat ini.

## Urutan menuju rilis yang dapat dipertanggungjawabkan

1. Tetapkan kota, tanggal, hotel, dan dua hari demo; Tianisa cocokkan identitas, koordinat, jam, hari tutup, harga/applicability, serta sumber per stop. Jika belum ada bukti, tampilkan unknown dan pilih skenario demo yang sesuai.
2. Shakira selesaikan acceptance FE terbuka dan ulang uji browser pada build terbaru, terutama Safari HP, scroll, hotel, alasan tempat, ledger, serta peta.
3. Fajri pastikan target HTTPS/API satu origin yang tetap, jalankan preflight sumber aktif, tes backend/frontend/build/HTTP/browser pada SHA yang dibekukan, serta catat batas kuota/provider.
4. Tim lakukan dua rehearsal dari brief yang sama sampai replan, cek setiap angka pada response dan catat pembicara/backup. Jangan memakai angka penghematan atau dampak ekonomi yang tidak diukur.
5. Baru setelah acceptance dan review Shakira/Tianisa, buka/promosikan PR `dev` ke `main`. `dev` yang sudah hijau **bukan** bukti `main` sudah dirilis.

## Rujukan utama

- [Panduan kerja tim dan ownership](docs/MASTER_COMPLETION.md)
- [Backlog dan audit katalog nasional](docs/NATIONAL_CATALOG_BACKLOG.md)
- [Arsitektur dan integrasi yang pernah diuji](docs/INTEGRATION_RECHECK.md)
- [Keputusan pasca-MVP: routing, katalog, UX](docs/POST_MVP_DECISIONS.md)
- [GitHub Project](https://github.com/users/muhfajri24/projects/1)

**Kesimpulan checkpoint:** alur guest lokal dan sebagian integrasi data live sudah bekerja serta diuji. TRIPIN belum layak disebut rilis nasional lengkap atau produksi siap pakai sampai kualitas data tempat, uji perangkat, hosting, dan gate manusia di atas selesai.
