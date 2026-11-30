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

## Alur demo untuk tim (sekitar 8–12 menit)

Gunakan [web produksi dari `main`](https://tripin-itzfajri4-9425.vercel.app). Alur ini dapat dibuka di HP maupun laptop; pembicara tidak perlu menjalankan Docker. Contoh brief lengkap dan parsial di bawah lulus [uji browser HP pada deployment](qa/release/dashboard-brief-browser.json). Periksa ulang tepat sebelum tampil karena katalog, provider eksternal, jaringan, dan jam tempat dapat berubah.

Jika slot hanya **5 menit**, lakukan persiapan singkat, bagian **A**, lalu tunjukkan satu alasan tempat, rincian biaya, dan satu catatan ketidakpastian. Bagian **B–C** adalah perluasan bila waktu dan jaringan memungkinkan.

### Persiapan sebelum giliran tampil

1. Buka web dan periksa `/api/v1/health` pada [alamat kesehatan API](https://tripin-api-itzfajri4-9425.vercel.app/api/v1/health). Keduanya harus dapat dimuat. Pakai browser dan jaringan yang akan digunakan saat demo; siapkan hotspot cadangan.
2. Buka beranda, **Local Discovery**, dan **My Itineraries** di perangkat demo. Uji tombol search dan satu swipe/scroll. Muat ulang halaman bila perangkat masih menampilkan versi cache lama.
3. Tentukan kota, tanggal, dan rencana contoh. Tanggal mulai harus di masa depan; jika berangkat hari ini, pilih jam setidaknya 30 menit dari sekarang. Aplikasi dapat menyarankan esok hari setelah pukul 07.00 WIB. Periksa hari tutup dan tarif yang akan disebut melalui tautan sumber pada hasil, terutama jika hari/tanggal berubah.
4. Siapkan satu pembicara untuk input, satu orang untuk memeriksa fakta tempat/biaya, dan satu orang untuk menangani gangguan jaringan. Jalankan alur sampai hasil di perangkat yang benar sebelum presentasi; jangan memakai itinerary contoh statis sebagai hasil live.

### A. Brief lengkap dari beranda (sekitar 3 menit)

1. Pada kotak **“Mau liburan ke mana?”**, ketik: **`Saya mau ke Semarang 1 hari bersama pasangan, kuliner dan budaya, budget Rp800.000 total`**. Tekan **Susun Perjalanan**.
2. Brief ini menyebut tujuan, durasi, rombongan, kategori, nominal, dan basis budget. Tripin dapat langsung menyusun rencana; tidak perlu mengisi pertanyaan ulang. Periksa ringkasan yang tampil sebelum menjelaskan hasil. Untuk satu hari, hotel tidak diwajibkan.
3. Pada hasil, tunjukkan urutan kunjungan, jam berangkat/tiba, jeda makan, perkiraan kembali, biaya yang diketahui, dan peta. Buka **“Mengapa tempat ini dipilih?”** pada satu tempat; sebut kategori, perkiraan jarak, biaya yang diketahui, serta tautan sumber jika ada. Buka **Catatan perjalanan** untuk menunjukkan informasi yang masih berupa perkiraan atau belum terverifikasi.
4. Tekan **Susun alternatif** sekali. Jelaskan bahwa Tripin mencoba kandidat lain sambil mempertahankan preferensi; hasil berbeda hanya jika kandidat yang cocok masih tersedia. Jangan menjanjikan setiap klik selalu menghasilkan tempat baru.

### B. Brief belum lengkap dan rute dari hotel (sekitar 3–4 menit)

1. Kembali ke beranda atau pilih **Mulai lagi**. Ketik **`Saya mau ke Semarang 3 hari`**, lalu tekan **Susun Perjalanan**. Sistem harus menanyakan kategori, teman perjalanan, dan budget yang belum disebut, bukan meminta seluruh brief diulang.
2. Contoh pilihan: **Budaya & Sejarah** dan **Kuliner**; **Pasangan**; budget **Rp1.500.000** dengan basis **Total rombongan**. Tunjukkan bahwa **Per orang** mengalikan nominal dengan jumlah orang, sedangkan **Total rombongan** adalah satu batas untuk seluruh grup. Pilih tanggal/jam berangkat yang masih akan datang.
3. Pada **“Mau diprioritaskan yang mana?”**, pilih salah satu mode pada tabel di bawah. Karena perjalanan lebih dari satu hari, ketik sedikitnya tiga huruf pada **Cari nama hotel**, tunggu kandidat, lalu **tekan nama hotel di daftar** sampai muncul **“Hotel dipilih”**. Mengetik nama saja belum menentukan titik rute. Hotel menjadi titik awal dan akhir, bukan tempat wisata atau reservasi kamar.
4. Buka **Lengkapi perkiraan harga lainnya** bila ingin memasukkan estimasi makan, kamar per malam, atau kendaraan. Angka ini berasal dari pengguna dan ditandai sebagai estimasi, bukan tarif resmi. Tekan **Susun sekarang**. Jika rencana tidak dapat disusun karena kandidat/constraint, jelaskan konflik yang tampil dan gunakan rute satu hari pada bagian A sebagai cadangan yang sudah diuji.

| Pilihan | Yang diprioritaskan | Cara menjelaskannya |
| --- | --- | --- |
| **Terdekat** | Mengurangi perkiraan waktu tempuh antar tempat. | Cocok saat waktu terbatas; waktu tempuh masih heuristik, bukan lalu lintas langsung. |
| **Hemat** | Mengutamakan biaya yang **diketahui** lebih rendah. | Tempat lebih jauh masih mungkin dipilih; harga yang tidak diketahui tidak dianggap gratis atau pasti murah. |
| **Seimbang** | Memadukan kategori pilihan dan waktu perjalanan. | Hasil tetap bergantung pada kandidat dan data yang tersedia. |

Kalimat seperti **“yang terdekat”**, **“hemat”**, atau **“seimbang”** pada brief juga dapat dikenali parser. Jika ingin menunjukkan tombol ketiga mode secara langsung, gunakan alur B sebelum menekan **Susun sekarang**. Durasi yang didukung adalah **1–3 hari**.

### C. Setelah hasil muncul (sekitar 2 menit)

1. Untuk 2–3 hari, pindah tab **Hari 1/2/3**. Klik kartu jadwal untuk fokus peta, lalu buka **Buka di Google Maps** bila jaringan tersedia. Tautan itu meneruskan urutan titik; Tripin bukan navigasi langsung.
2. Tekan **Simpan**. Buka **My Itineraries** pada browser yang sama, cari kota atau nama rencana dengan tombol kaca pembesar, lalu buka rencana. Penyimpanan berlaku di browser/perangkat tersebut; tidak ada akun atau sinkronisasi cloud.
3. Jika waktu cukup, buka **Ubah jadwal**. Tunjukkan satu perubahan, misalnya melaporkan keterlambatan, tempat tutup, atau mengunci kunjungan, kemudian hitung ulang. Bandingkan perubahan yang tampil. Jika constraint tidak bisa dipenuhi, baca konflik yang ditampilkan; jangan mengatakan Tripin selalu dapat memaksakan rute.
4. Buka **Local Discovery**: search dapat diklik, halaman bisa di-scroll di HP, dan filter memisahkan **katalog perencana** dari **sampel demo Jabodetabek**. Sampel demo bukan seluruh destinasi Jabodetabek dan belum otomatis bisa dimasukkan ke planner.

### Jika kondisi demo berbeda

| Kondisi | Langkah pembicara |
| --- | --- |
| Hanya sebagian brief diisi | Lanjutkan pertanyaan yang muncul: tujuan, kategori, rombongan, durasi, budget/basis, dan hotel bila menginap. Tanggal/jam ditinjau sebelum menyusun rencana. |
| Kota tidak dikenali dari kalimat | Isi **Cari daerah** dengan nama kota/daerah saja; tunggu hasil lookup. Jika provider gagal, gunakan Semarang atau Yogyakarta yang sudah diuji, tanpa menyebut kota lain pasti tercakup penuh. |
| Hotel ada di dunia nyata tetapi tidak muncul | Coba nama lebih pendek/ejaan lain, tunggu hasil pencarian, lalu pilih kandidat yang memiliki koordinat. Jika tetap tidak ada, gunakan rute satu hari tanpa hotel; jangan mengklaim titik hotel yang belum terpilih. |
| Tombol **Susun sekarang** belum aktif | Periksa tujuan sudah ditemukan, budget dan basis terisi, tanggal/jam valid, serta hotel dari daftar sudah dipilih untuk perjalanan lebih dari satu hari. |
| Budget atau jadwal menimbulkan konflik | Perlihatkan pesan konflik; ubah nominal, basis budget, durasi, tanggal, atau pilihan tempat. Jangan menyembunyikan komponen biaya yang tidak diketahui. |
| Jam buka, harga, atau ketersediaan kamar tidak diketahui | Buka catatan/sumber; sebut **belum terverifikasi**. Pilih contoh lain jika fakta itu penting untuk narasi. Jangan menyebut hotel sudah dipesan. |
| Alternatif serupa atau kandidat habis | Jelaskan keterbatasan katalog/kategori; ubah kategori atau kota. Jangan mengulang tombol sambil menjanjikan variasi tanpa data. |
| Peta/Google Maps tidak termuat | Lanjutkan narasi dari rundown dan daftar tempat. Tautan peta dan tile perlu internet; waktu tempuh dalam rundown tetap perkiraan. |
| API/provider mengembalikan error atau jaringan putus | Cek kesehatan API, coba muat ulang sekali, lalu pindah ke jaringan cadangan. Bila masih gagal, tampilkan bukti hasil uji tersimpan di `qa/release/` dan jelaskan bahwa live generation sedang tidak tersedia; jangan menyajikan contoh statis sebagai hasil permintaan baru. |
| Rencana tersimpan tidak terlihat di perangkat lain | Buka browser/perangkat asal. Trip tamu disimpan lokal; mode privat atau penghapusan data browser dapat menghilangkannya. |

### Kalimat penutup yang akurat

“Tripin membantu menyusun rundown 1–3 hari dari tujuan, minat, rombongan, budget, dan hotel pilihan. Sistem memberi alasan rekomendasi serta menandai data yang belum pasti. Waktu tempuh, tarif yang belum bersumber, dan ketersediaan tempat tetap perlu dicek sebelum berangkat.”

Parser dan pemeringkatan saat ini berbasis aturan/constraint, **bukan model AI yang telah dilatih**. Katalog nasional berisi kandidat tempat, tetapi tidak menjamin seluruh tempat Indonesia, tarif live, atau jam buka terverifikasi. Jangan mengklaim penghematan atau dampak ekonomi lokal yang belum diukur. Sebelum menutup demo, catat hasil uji HP fisik, pengecekan data untuk tanggal perjalanan, dan dua rehearsal tim pada [GitHub Project](https://github.com/users/muhfajri24/projects/1).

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
