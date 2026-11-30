# TRIPIN

TRIPIN membantu pengguna menyusun perjalanan 1–3 hari di Indonesia. Pengguna menulis tujuan, kategori tempat, teman perjalanan, durasi, dan budget dari dashboard. Sistem hanya menanyakan informasi yang belum jelas, lalu membuat urutan kunjungan dengan estimasi waktu, biaya, jeda makan, peta, dan alasan pemilihan tempat. Untuk perjalanan menginap, hotel menjadi titik awal dan akhir rute, bukan destinasi wisata.

Alur tamu dapat dipakai tanpa akun dan tanpa layanan AI berbayar. Parser dan planner saat ini berbasis aturan serta constraint; **belum ada model AI yang dilatih**. Lihat [laporan progres tim](report.MD) untuk kronologi, bukti QA, dan backlog terbaru.

Versi `main` tersedia di [Tripin](https://tripin-itzfajri4-9425.vercel.app). Frontend dan API Vercel terakhir dibangun dari `main`; uji browser untuk pencarian Local Discovery, gulir HP, dan pencarian rencana tersimpan ada di [`qa/release/search-scroll-browser.json`](qa/release/search-scroll-browser.json). Uji HP fisik dan pemeriksaan data tempat tetap dilacak di backlog.

## Yang sudah tersedia

- Brief bahasa Indonesia di dashboard; parameter yang kurang dilengkapi lewat pertanyaan bertahap.
- Pilihan prioritas **Terdekat**, **Hemat**, dan **Seimbang**, serta tombol untuk menyusun alternatif ketika kandidat lain tersedia.
- Pencarian kota/daerah Indonesia dan hotel dengan koordinat; hasil hotel menampilkan asal data dan status tarif. Hotel yang dipilih menjadi anchor rute.
- Rundown harian dengan perkiraan berangkat/tiba, kunjungan, waktu makan, kembali ke hotel, ledger biaya, alasan rekomendasi, dan informasi yang belum terverifikasi.
- Simpan itinerary pada browser yang sama; edit, lock, laporkan keterlambatan/penutupan, lalu hitung dan simpan revisi.
- Peta Leaflet/OpenStreetMap dan tautan urutan rute ke Google Maps. Discovery menampilkan katalog planner dan sampel demo Jabodetabek secara terpisah.

## Menjalankan secara lokal

Persyaratan: Python 3.11+, Node.js dan npm. Perintah berikut memakai PowerShell dari root repo. Gunakan dua terminal.

**Terminal 1 — backend:**

```powershell
python -m venv backend/.venv
backend/.venv/Scripts/python -m pip install -r backend/requirements-dev.txt
cd backend
.venv/Scripts/python -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8011
```

**Terminal 2 — frontend:**

```powershell
cd frontend
npm ci
npm start
```

Buka `http://localhost:3000`. Kesehatan API ada di `http://127.0.0.1:8011/api/v1/health` dan skema interaktif di `http://127.0.0.1:8011/docs`. Proxy development frontend meneruskan `/api/v1` ke port 8011. Jika port backend diubah, sesuaikan konfigurasi API frontend dan CORS backend; jangan menghentikan proses lain yang memakai port tersebut.

### Demo satu origin dari build

Setelah dependensi terpasang, build frontend dan jalankan frontend serta API pada satu origin lokal:

```powershell
cd frontend
npm run build
cd ../backend
.venv/Scripts/python -m scripts.serve_demo --source local --port 8015
```

Buka `http://127.0.0.1:8015`. Opsi `--source local` memilih katalog canonical lokal secara eksplisit; `--source supabase` memakai katalog read-only Supabase yang sudah dikonfigurasi di `backend/.env`. Server demo ini **HTTP lokal**, bukan deployment HTTPS publik. Map tiles dan tautan Google Maps tetap memerlukan internet.

## Sumber data dan konfigurasi

- Katalog Yogyakarta v0.4 mempunyai 9 tempat canonical. Sumber lokal dan Supabase read-only pernah diuji memiliki checksum yang sama; pemeriksaan ulang tetap diperlukan sebelum demo/rilis.
- Snapshot OpenStreetMap nasional mencakup **13 area dan 1.432 kandidat** pada [audit 29 November](qa/release/national-snapshot-audit.json). Daerah lain dicari atas permintaan pengguna melalui provider eksternal; bila provider gagal, API memberi error tanpa mengganti hasil dengan tempat rekaan.
- Pada snapshot nasional, nama dan koordinat tersedia, tetapi **harga, jam buka, identitas, serta klasifikasi usaha lokal belum diverifikasi per tempat**. Harga yang tidak diketahui tidak dihitung sebagai nol atau dijanjikan murah. Hotel tidak mempunyai jaminan kamar atau tarif tanggal perjalanan.
- Katalog demo Jabodetabek adalah sampel Discovery, bukan sumber planner atau direktori lengkap. Endpoint ini membutuhkan URL dan read key Supabase walaupun planner menggunakan mode lokal; tanpa konfigurasi, bagian demo tersebut mengembalikan 503.
- Sumber planner dipilih lewat `TRPIN_PLACE_SOURCE=local` (default) atau `supabase`. Jika Supabase dipilih lalu gagal, backend tidak diam-diam beralih ke katalog lokal. Jangan commit `.env` atau key.

Dari direktori `backend`, periksa sumber yang aktif dan kualitas katalog:

```powershell
.venv/Scripts/python -m scripts.check_place_source --compare-local
.venv/Scripts/python -m scripts.check_catalog_quality
```

Lihat [panduan backend](backend/README.md) dan [sumber data](backend/app/data/README.md) untuk kontrak, variabel lingkungan, serta aturan kualitas data.

## Pengujian

```powershell
cd backend
.venv/Scripts/python -m pytest -q
.venv/Scripts/python -m ruff check app tests scripts
.venv/Scripts/python -m ruff format --check app tests scripts
```

```powershell
cd frontend
npm test -- --runInBand
npm run build
```

[GitHub Actions](.github/workflows/quality.yml) menjalankan tes/lint backend, HTTP smoke lokal, tes frontend, build, serta pemeriksaan kontrak dan seed pada push ke `dev`/`main`. Bukti browser dan HTTP yang lebih rinci ada di [`qa/release/`](qa/release/) dan [report.MD](report.MD). Tes lokal/CI tidak menggantikan uji Safari HP fisik, provider eksternal, atau verifikasi tempat pada tanggal perjalanan.

## Batas produk saat ini

- Waktu tempuh memakai jarak garis lurus dan heuristik berkendara; bukan rute jalan, lalu lintas langsung, atau jaminan urutan global terbaik.
- Jadwal makan dan kunjungan adalah saran. Jam operasional, hari libur, harga tiket, tarif hotel, dan ketersediaan kamar yang belum bersumber tetap ditampilkan sebagai belum diketahui atau estimasi pengguna.
- Trip tamu disimpan pada browser/perangkat tersebut, tanpa backup akun atau sinkronisasi cloud. Tabel prototipe Supabase untuk trip privat tidak dipakai sebagai penyimpanan tamu terbuka. Lihat [keputusan storage privat](docs/PRIVATE_TRIP_STORAGE_DECISION.md).
- Belum ada booking, pembayaran, navigasi turn-by-turn, jaminan cakupan seluruh tempat Indonesia, atau pengukuran dampak ekonomi aktual.

## Struktur dan kerja tim

| Lokasi | Isi |
| --- | --- |
| `frontend/` | React, halaman tamu, tampilan itinerary, peta, penyimpanan lokal. |
| `backend/` | FastAPI, parser, katalog, planner/replanner, validasi, tes. |
| `contracts/` | Schema API dan fixture canonical. |
| `supabase/` | Migration, seed, dan pemeriksaan data read-only. |
| `qa/release/` | Bukti HTTP, browser, data, dan regresi. |
| `docs/` dan `report.MD` | Riwayat keputusan, backlog, dan laporan untuk kelompok. |

Pekerjaan bersama berada di branch `dev`; `main` memuat versi yang dipublikasikan. Status dan penanggung jawab issue ada di [GitHub Project](https://github.com/users/muhfajri24/projects/1). Mulai dari [report.MD](report.MD) untuk ringkasan terbaru, lalu [panduan kerja tim](docs/MASTER_COMPLETION.md) untuk ownership dan gate rilis.
