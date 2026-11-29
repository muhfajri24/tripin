# TRIPIN

TRIPIN membantu pengguna menyusun rencana perjalanan dengan tujuan, minat, durasi, rombongan, dan budget. Itinerary menampilkan urutan tempat, estimasi waktu serta biaya, peta, dan pilihan untuk mengubah rencana.

> **Status branch:** `main` masih berisi baseline pilot Yogyakarta. Fitur terbaru dan katalog nasional sedang dikerjakan di [`dev`](https://github.com/muhfajri24/tripin/tree/dev); keberadaannya di `dev` bukan berarti sudah dirilis di `main`.

## Progres terbaru

Versi `dev` menerima brief dari dashboard, menanyakan parameter yang belum lengkap, mencari kota dan hotel di Indonesia, lalu menyusun rundown dengan pilihan Terdekat, Hemat, atau Seimbang. Hotel dipakai sebagai titik awal dan akhir rute. Hasil dapat disimpan pada browser, dibuatkan alternatif, dan dihitung ulang setelah perubahan atau penutupan tempat. Harga, jam, dan cakupan tempat nasional yang belum terverifikasi tetap ditandai sebagai keterbatasan.

- [README versi terbaru di `dev`](https://github.com/muhfajri24/tripin/blob/dev/README.md) — fitur aktif, cara menjalankan, sumber data, dan batas produk.
- [Laporan progres kelompok](https://github.com/muhfajri24/tripin/blob/dev/report.MD) — kronologi 24–29 November 2026, hasil QA, status backlog, dan tugas tiap peran.
- [GitHub Project](https://github.com/users/muhfajri24/projects/1) — sumber status issue terkini.

## Baseline yang tersedia di `main`

Branch ini menyediakan planner tamu untuk pilot Yogyakarta, 1–3 hari, dengan moda berkendara. Alurnya: brief bahasa Indonesia → review yang dapat dikoreksi → kandidat tempat → penjadwalan dan ledger biaya → peta → edit atau replan keterlambatan/penutupan → simpan pada browser yang sama. Tautan Google Maps membuka urutan rute; TRIPIN tidak memberikan navigasi langsung. Tidak diperlukan akun, booking, atau layanan AI berbayar.

### Menjalankan secara lokal

Persyaratan: Python 3.11+, Node.js, dan npm. Jalankan dari root repo dalam dua terminal PowerShell.

**Terminal backend:**

```powershell
python -m venv backend/.venv
backend/.venv/Scripts/python -m pip install -r backend/requirements-dev.txt
cd backend
.venv/Scripts/python -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8011
```

**Terminal frontend:**

```powershell
cd frontend
npm ci
npm start
```

Buka `http://localhost:3000`. API health ada di `http://127.0.0.1:8011/api/v1/health`, dan dokumentasi API di `http://127.0.0.1:8011/docs`. Proxy development frontend meneruskan `/api/v1` ke port 8011.

### Pengujian baseline

```powershell
cd backend
.venv/Scripts/python -m pytest -q
.venv/Scripts/python -m scripts.export_schemas
```

```powershell
cd frontend
npm test -- --runInBand
npm run build
```

## Batas baseline `main`

- Katalog pilot berisi sembilan kandidat; tidak semuanya memiliki koordinat, jam, atau harga yang lengkap. Data yang tidak diketahui tidak dianggap nol atau selalu buka.
- Waktu perjalanan memakai jarak garis lurus dan heuristik, bukan rute jalan atau lalu lintas langsung. Hasil pencarian terbatas tidak menjamin urutan global terbaik.
- Estimasi pengguna bukan kutipan tarif. Biaya makan hanya meliputi food stop yang dipilih; hotel tidak mencakup jaminan kamar atau booking.
- Penyimpanan trip berlaku pada browser yang sama, tanpa akun atau backup cloud.
- Integrasi Supabase read-only dan katalog nasional yang diuji kemudian ada di `dev`, belum pada baseline `main` ini.

Rincian kode baseline: [backend](backend/README.md), [kontrak dan data](backend/app/data/README.md), serta [catatan implementasi](docs/MVP_IMPLEMENTATION.md).

## Struktur repo dan rilis

| Direktori | Isi |
| --- | --- |
| `frontend/` | React, halaman tamu, peta, dan penyimpanan browser. |
| `backend/` | FastAPI, parser, repository tempat, planner/replanner, dan tes. |
| `contracts/` | Schema API dan fixture canonical. |
| `docs/` | Audit produk, arsitektur, dan catatan implementasi. |

Tim mengintegrasikan pekerjaan di `dev`. Promosi aplikasi ke `main` memerlukan QA dan review PR; pembaruan README ini tidak mempromosikan kode aplikasi dari `dev`.
