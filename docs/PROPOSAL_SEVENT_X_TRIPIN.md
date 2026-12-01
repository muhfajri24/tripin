# PROPOSAL PENGEMBANGAN PERANGKAT LUNAK

## TRIPIN: Intelligent & Transparent Constraint-Based Itinerary Planner untuk Pariwisata Berkelanjutan Indonesia

<p align="center">
  <img src="C:/Users/Lenovo/.gemini/antigravity/brain/8c2ffbb2-9277-4948-8199-9de549e44515/.user_uploaded/media_1796051937941_3aa9f030.jpg" alt="Logo Tim / Kompetisi" width="220" />
</p>

**Nama Tim:** Tim TRIPIN  

**NAMA ANGGOTA:**
1. **Ketua:** Muhammad Fajri — Fullstack & Project Lead `[NIM: ...]`
2. **Anggota 1:** Shakira Bilqis — Frontend & UI/UX Engineer `[NIM: ...]`
3. **Anggota 2:** Tianisa Sianipar — Data & Database Engineer `[NIM: ...]`
4. **Anggota 3:** `[Nama Anggota Opsional / NIM]`
5. **Anggota 4:** `[Nama Anggota Opsional / NIM]`

**NAMA INSTITUSI:** `[Nama Universitas / Perguruan Tinggi]`  
**KOTA:** `[Kota Institusi]`  
**2026**

---

## DAFTAR ISI

- [DAFTAR ISI](#daftar-isi)
- [BAB I PENDAHULUAN](#bab-i-pendahuluan)
  - [1.1 Judul/Nama Perangkat Lunak](#11-judulnama-perangkat-lunak)
  - [1.2 Latar Belakang Ide Perangkat Lunak](#12-latar-belakang-ide-perangkat-lunak)
  - [1.3 Rumusan Masalah](#13-rumusan-masalah)
  - [1.4 Tujuan Pengembangan](#14-tujuan-pengembangan)
  - [1.5 Manfaat Pengembangan](#15-manfaat-pengembangan)
  - [1.6 Batasan Aplikasi/Software](#16-batasan-aplikasisoftware)
- [BAB II METODOLOGI PENGEMBANGAN](#bab-ii-metodologi-pengembangan)
  - [2.1 Model Pengembangan Sistem](#21-model-pengembangan-sistem)
  - [2.2 Teknologi yang Digunakan](#22-teknologi-yang-digunakan)
  - [2.3 Tahap Pengembangan](#23-tahap-pengembangan)
- [BAB III ANALISIS DESAIN SOFTWARE](#bab-iii-analisis-desain-software)
  - [3.1 Analisis Kebutuhan Sistem](#31-analisis-kebutuhan-sistem)
  - [3.2 Perancangan Kebutuhan Sistem](#32-perancangan-kebutuhan-sistem)
  - [3.3 Desain Antarmuka (UI/UX)](#33-desain-antarmuka-uiux)
  - [3.4 Fitur dan Alur Kerja Sistem](#34-fitur-dan-alur-kerja-sistem)
- [BAB IV KESIMPULAN](#bab-iv-kesimpulan)
  - [4.1 Kesimpulan](#41-kesimpulan)
- [BAB V DAFTAR PUSTAKA](#bab-v-daftar-pustaka)
- [LAMPIRAN-LAMPIRAN](#lampiran-lampiran)

---

## BAB I PENDAHULUAN

### 1.1 Judul/Nama Perangkat Lunak
Perangkat lunak yang dikembangkan bernama **TRIPIN** (*Travel Planner Indonesia*). TRIPIN merupakan platform perencana perjalanan wisata cerdas berbasis web yang mengotomatisasi penyusunan jadwal perjalanan harian (*itinerary*) secara realistis, efisien, dan transparan. 

Berbeda dengan platform perjalanan konvensional yang bersifat direktori statis atau generator teks berbasis *Large Language Model* (LLM) murni yang rentan halusinasi, TRIPIN dibangun dengan mesin perencana berbasis aturan dan batasan (*constraint-based scheduling engine*). Sistem ini mengintegrasikan batasan jam operasional nyata, jeda waktu makan, estimasi jarak tempuh antar-titik, batas anggaran rombongan, serta penginapan (*hotel*) sebagai jangkar rute keberangkatan dan kepulangan. Sasaran pengguna utama TRIPIN adalah wisatawan mandiri (*independent travelers*), keluarga, dan kelompok wisatawan domestik maupun mancanegara yang menginginkan kemudahan menyusun perjalanan di Indonesia tanpa biaya perantara dan tanpa keharusan membuat akun (*guest-first approach*).

### 1.2 Latar Belakang Ide Perangkat Lunak
Pariwisata merupakan salah satu pilar penggerak ekonomi nasional yang berpotensi besar memberdayakan masyarakat lokal dan pelaku usaha mikro, kecil, dan menengah (UMKM). Selaras dengan tema kompetisi *"Developing Sustainable Tech Solutions for Society"* dan **Tujuan Pembangunan Berkelanjutan (SDGs)**, khususnya **SDG 8: Pekerjaan Layak dan Pertumbuhan Ekonomi** (Target 8.9: Mengembangkan dan menerapkan kebijakan untuk mempromosikan pariwisata berkelanjutan yang menciptakan lapangan kerja dan mempromosikan produk lokal) serta **SDG 12: Konsumsi dan Produksi yang Bertanggung Jawab**, sektor perjalanan membutuhkan intervensi teknologi yang adil dan transparan.

Di lapangan, wisatawan kerap menghadapi kendala mendasar saat merencanakan perjalanan mandiri:
1. **Ketidaksinkronan Jadwal Nyata:** Banyak wisatawan mendapati destinasi wisata yang mereka tuju tutup pada hari tertentu (contohnya, museum budaya di Yogyakarta umumnya tutup pada hari Senin), rute yang memicu pemborosan waktu tempuh akibat bolak-balik, atau kelelahan karena absennya jadwal waktu makan yang logis.
2. **Halusinasi dan Ketidakakuratan AI Generatif:** Kemunculan AI generatif sering dimanfaatkan sebagai asisten perjalanan, namun kerap mengarang harga tiket, mengasumsikan tempat selalu buka, atau merekomendasikan tempat yang sudah tutup permanen.
3. **Ketertutupan Potensi Lokal dan Overtourism:** Sistem komersial sering memprioritaskan destinasi berbayar iklan besar, sementara destinasi sejarah, budaya, dan kuliner autentik UMKM lokal terpinggirkan.
4. **Hambatan Privasi dan Registrasi Kompleks:** Banyak aplikasi mewajibkan pembuatan akun dan pengisian formulir berbelit-belit hanya untuk menyusun rencana perjalanan sederhana.

Berdasarkan permasalahan tersebut, tim menginisiasi **TRIPIN** sebagai solusi teknologi tepat guna yang berkelanjutan. TRIPIN menawarkan perencana perjalanan yang tidak hanya otomatis, tetapi juga berbasis data faktual (*evidence-based provenance*), transparan terhadap komponen biaya yang belum diketahui (*transparent uncertainty ledger*), ramah pengguna di ponsel pintar, dan mampu mengarahkan wisatawan ke kuliner serta warisan budaya lokal secara proporsional.

### 1.3 Rumusan Masalah
Berdasarkan latar belakang di atas, rumusan masalah dalam proyek ini adalah:
1. Bagaimana merancang mesin perencana rute perjalanan (*itinerary planner*) yang mampu mengurai bahasa alami pengguna (*natural language parsing*) dan menyusun jadwal harian yang realistis berbasis batasan jam buka, durasi, jarak, dan anggaran?
2. Bagaimana membedakan secara transparan antara biaya yang telah terverifikasi resmi, estimasi anggaran pengguna, dan komponen harga yang belum diketahui (*unknown*) agar tidak merugikan wisatawan?
3. Bagaimana mengintegrasikan hotel/penginapan sebagai titik jangkar (*anchor*) keberangkatan dan kepulangan harian serta menyediakan mekanisme penyesuaian adaptif (*adaptive replanning*) apabila terjadi penutupan tempat wisata di tengah perjalanan?
4. Bagaimana menghadirkan sistem perencana perjalanan yang aman, menjaga privasi tanpa keharusan login (*guest-first*), responsif di perangkat mobile, dan beroperasi dengan biaya infrastruktur Rp0?

### 1.4 Tujuan Pengembangan
Tujuan yang ingin dicapai dari pengembangan perangkat lunak TRIPIN meliputi:
1. Mengembangkan sistem perencana perjalanan berbasis web yang mampu memproses input kalimat kebutuhan pengguna secara otomatis dan menghasilkan jadwal harian multi-hari yang optimal.
2. Menerapkan algoritma penjadwalan berbasis batasan (*constraint satisfaction*) yang memperhitungkan jam operasional nyata destinasi, waktu tempuh, waktu makan siang/malam, dan kuota anggaran rombongan.
3. Membangun transparansi informasi melalui *Uncertainty Ledger* yang membedakan data terbukti dari asumsi pengguna, serta menyediakan integrasi peta navigasi Google Maps.
4. Menyediakan fitur *Adaptive Replanning* untuk menghitung ulang rute secara instan jika terjadi perubahan status destinasi wisata.
5. Menyajikan antarmuka modern, inklusif, dan responsif dengan penyimpanan lokal browser (*LocalStorage*) berkinerja tinggi.

### 1.5 Manfaat Pengembangan
Pengembangan TRIPIN memberikan dampak positif multi-dimensi:

* **Aspek Masyarakat (Society):**
  * Mempermudah masyarakat merencanakan liburan berkualitas tanpa kebingungan jadwal dan rute.
  * Membuka visibilitas yang merata bagi sentra kuliner lokal dan objek wisata sejarah/budaya daerah, sehingga belanja wisatawan tersebar langsung ke pengusaha lokal dan UMKM.
  * Menghilangkan friksi aksesibilitas dengan alur *guest-mode* tanpa kewajiban pendaftaran akun berbayar.
* **Aspek Keberlanjutan (Sustainability / SDGs):**
  * **Mendukung SDG 8.9:** Memajukan ekonomi pariwisata berkelanjutan yang mengangkat identitas budaya lokal dan menyerap tenaga kerja setempat.
  * **Mendukung SDG 12:** Mengurangi emisi karbon perjalanan melalui optimasi urutan rute yang meminimalkan jarak bolak-balik dan kemacetan, serta mengedukasi wisatawan mengenai kesiapan biaya riil.
* **Aspek Teknologi:**
  * Menghadirkan alternatif nyata terhadap ketergantungan AI generatif yang rentan halusinasi dengan pendekatan *Deterministic Constraint Engine* yang terukur, dapat diverifikasi, dan bebas biaya lisensi API pihak ketiga berbayar.
  * Menerapkan arsitektur serverless modern berkinerja tinggi dengan prinsip *fail-closed* dan enkapsulasi kontrak data yang ketat.

### 1.6 Batasan Aplikasi/Software
Agar fokus pengembangan tetap terarah, terukur, dan sesuai alokasi kompetisi, batasan perangkat lunak ditetapkan sebagai berikut:
1. **Fokus Wilayah & Data Awal:** Pilot data terverifikasi primer difokuskan pada Daerah Istimewa Yogyakarta (versi canonical v0.4), dengan dukungan pencarian katalog destinasi nasional berbasis snapshot OpenStreetMap (OSM) dan Nominatim bounded lookup.
2. **Karakteristik Pengguna:** Berfokus pada wisatawan perseorangan (*guest*) dan rombongan keluarga/teman; tidak mencakup transaksi pemesanan langsung (*direct booking/payment gateway*), tiket pesawat, atau reservasi hotel instan.
3. **Penyimpanan Data:** Seluruh data rencana perjalanan pengguna disimpan secara lokal pada peramban (*LocalStorage/SessionStorage*) demi menjaga privasi penuh tanpa sinkronisasi cloud multi-akun.
4. **Estimasi Rute & Waktu:** Jarak antar-lokasi dihitung menggunakan pendekatan jarak *Haversine* yang dikalibrasi dengan faktor detur (*detour multiplier*) dan kecepatan jelajah rata-rata wilayah; integrasi rute jalan detail diserahkan langsung ke aplikasi navigasi Google Maps melalui URL handoff yang aman.
5. **Kebijakan Harga:** Biaya yang belum terverifikasi secara resmi dicatat sebagai *unknown* dan tidak diubah secara semena-mena menjadi Rp0, menjaga integritas estimasi anggaran wisatawan.

---

## BAB II METODOLOGI PENGEMBANGAN

### 2.1 Model Pengembangan Sistem
Pengembangan TRIPIN menerapkan metodologi **Agile Software Development** dengan kerangka kerja **Scrum**. Metodologi ini dipilih karena sifatnya yang adaptif, memungkinkan iterasi cepat, kolaborasi intensif lintas peran (Frontend, Backend, dan Data Engineering), serta verifikasi berkelanjutan berbasis bukti (*evidence-based delivery*).

Siklus pengembangan dibagi ke dalam fase mingguan (*sprint*) yang terbagi ke dalam lima *Milestone* terukur:
1. **M1 — Baseline, Contracts, & Setup:** Penetapan kontrak API, skema canonical data, dan infrastruktur pengujian.
2. **M2 — Data Readiness & Source Integration:** Validasi kurasi katalog tempat wisata, jam buka resmi, dan integritas basis data.
3. **M3 — Guest Workflow & Adaptive Planner:** Penyusunan antarmuka penulisan rencana (*brief parsing*), pemilihan hotel, dan algoritma replanning.
4. **M4 — Integration, Security, & Deployment Checks:** Audit keamanan data, penutupan akses publik tabel tak terproteksi, uji regresi multi-perangkat, dan deployment HTTPS.
5. **M5 — Competition Acceptance & Final Release:** Pengujian menyeluruh (*end-to-end*), penguncian kode (*code freeze*), dan verifikasi performa produksi.

```mermaid
flowchart LR
    A["1. Sprint Planning & Kontrak API"] --> B["2. Implementasi Berkelanjutan (FE / BE / Data)"]
    B --> C["3. Continuous Testing (Pytest & RTL)"]
    C --> D["4. Verifikasi & Deployment (Vercel Production)"]
    D --> E["5. Review & Rehearsal"]
    E -->|Iterasi Evaluasi| A
```

### 2.2 Teknologi yang Digunakan
TRIPIN dibangun dengan tumpukan teknologi modern berstandar industri dengan prinsip *Zero Cost Infrastructure*:

* **Perangkat Lunak Utama & Bahasa Pemrograman:**
  * **Frontend Framework:** React.js 18 (Single Page Application dengan React Router v6).
  * **Styling & Motion:** Tailwind CSS (utility-first styling responsif) dan Framer Motion (micro-interaction & animasi aksesibel).
  * **Komponen Visual & Iconography:** Lucide React dan Leaflet / React-Leaflet (pemetaan interaktif ringan).
  * **Backend Framework:** Python 3.13 dan FastAPI (asynchronous RESTful API berkinerja tinggi).
  * **Data Validation & Modeling:** Pydantic v2 (skema kontrak data otomatis dan validasi tipe ketat).
  * **Database & Katalog:** PostgreSQL 15 melalui platform Supabase (read-only place catalog terproteksi Row-Level Security) dan snapshot lokal OpenStreetMap (OSM) ODbL.
* **Perangkat Pengujian & Quality Assurance:**
  * **Unit & Integration Test Frontend:** Jest dan React Testing Library (RTL).
  * **Unit & Integration Test Backend:** Pytest, HTTPX TestClient, dan Ruff (linter & code formatter).
* **Infrastruktur & Deployment:**
  * **Hosting Frontend & Serverless API:** Vercel Hobby Free Tier dengan sertifikat HTTPS SSL otomatis dan konfigurasi proxy routing.
  * **Version Control:** Git dan GitHub dengan manajemen branch ganda (`main` untuk produksi stabil, `dev` untuk integrasi aktif).

### 2.3 Tahap Pengembangan
Tahapan pengembangan TRIPIN dijalankan secara runtut dan sistematis:
1. **Tahap Analisis Kebutuhan & Desain Kontrak (Days 1–2):** Melakukan analisis permasalahan pariwisata berkelanjutan, menyusun spesifikasi kebutuhan pengguna (*user stories*), dan membekukan kontrak skema API (`TravelRequest`, `Place`, `Itinerary`, `ReplanResult`) guna mencegah miskomunikasi antara Frontend dan Backend.
2. **Tahap Kurasi Data & Provenance (Days 2–3):** Melakukan kurasi data pilot Yogyakarta, mencocokkan koordinat geografis, memeriksa jam operasional dan hari tutup resmi langsung ke pengelola objek wisata (misal: situs web resmi pengelola Benteng Vredeburg dan Museum Sonobudoyo), serta mengisolasi data OSM nasional.
3. **Tahap Implementasi Inti (Days 3–5):**
   * *Backend:* Membangun parser brief teks berbahasa Indonesia, algoritma seleksi destinasi berdasarkan kategori minat (budaya, alam, belanja, kuliner), mesin penjadwalan harian berbasis batas waktu & anggaran, serta fungsi replanning saat tempat tutup.
   * *Frontend:* Membangun antarmuka modern berbasis interaksi alami (*natural prompt*), pemilihan preferensi selera, pemilihan hotel penjangkar rute, canvas visualisasi status penyusunan, dan tampilan rute harian interaktif.
4. **Tahap Pengujian & Keamanan (Days 5–6):**
   * Menjalankan pengujian regresi menyeluruh (46 uji unit frontend lulus 100%, 171 uji backend lulus).
   * Menerapkan audit keamanan basis data (*security hardening*): mencabut seluruh hak akses publik dari tabel prototipe lama dengan *Row Level Security* (RLS) deny-all dan memastikan tidak ada kredensial bocor ke bundle client.
5. **Tahap Deployment & Dokumentasi (Day 7):** Merilis aplikasi ke Vercel production HTTPS, memvalidasi deep-link SPA tanpa galat 404, menyusun dossier pengujian, dan menyiapkan dokumen proposal rilis.

---

## BAB III ANALISIS DESAIN SOFTWARE

### 3.1 Analisis Kebutuhan Sistem

#### Kebutuhan Fungsional (Functional Requirements)
1. **Brief Intake & Natural Language Parsing:** Sistem harus mampu mengekstraksi informasi tujuan, durasi hari, jumlah orang, dan anggaran dari kalimat bebas bahasa Indonesia pengguna, serta hanya menanyakan parameter yang belum lengkap.
2. **Preference & Taste Profiling:** Sistem menyediakan pemilihan kategori minat wisata (Budaya & Sejarah, Alam, Kuliner, Belanja, Rekreasi) dan tipe rombongan (Sendiri, Pasangan, Keluarga, Teman).
3. **Lodging Anchor Selection:** Sistem mewajibkan dan memfasilitasi pemilihan hotel/penginapan yang memiliki koordinat valid sebagai titik awal dan titik akhir perjalanan setiap harinya untuk perjalanan lebih dari 1 hari.
4. **Constraint-Based Itinerary Generation:** Sistem mampu menyusun jadwal perjalanan harian lengkap dengan waktu mulai, durasi kunjungan, jeda makan siang (12:00–13:30), jeda makan malam (18:30–20:00), dan waktu kepulangan ke hotel, dengan memastikan tempat yang dikunjungi sedang buka pada hari tersebut.
5. **Transparent Uncertainty Ledger:** Sistem wajib menyajikan rincian biaya yang transparan, membedakan biaya pasti yang tercatat, estimasi pengguna, serta komponen yang belum diketahui (*unknown*) tanpa mengasumsikannya sebagai Rp0.
6. **Adaptive Replanning & Lock:** Pengguna dapat mengunci tempat yang disukai, melaporkan penutupan tempat mendadak (*closure disruption*), dan meminta sistem menghitung ulang alternatif rute baru secara instan.
7. **Offline-Safe Local Storage:** Sistem menyimpan riwayat rencana aktif pada penyimpanan lokal peramban (*LocalStorage*) sehingga rencana tidak hilang saat halaman dimuat ulang.
8. **Navigation Handoff:** Sistem menyediakan tautan terurut ke Google Maps eksternal yang dioptimalkan sesuai urutan kunjungan harian.

#### Kebutuhan Non-Fungsional (Non-Functional Requirements)
1. **Performa:** Waktu kalkulasi dan pembentukan rencana perjalanan dari API tidak melebihi 3 detik untuk perjalanan 1–3 hari.
2. **Keamanan & Privasi:** Sistem beroperasi tanpa menyimpan data pribadi pengguna di basis data publik cloud (*zero PII tracking*). Akses publik ke tabel internal ditutup dengan status HTTP 401/deny-all.
3. **Aksesibilitas & Responsivitas:** Antarmuka responsif penuh dari layar ponsel beresolusi 390×844 piksel hingga monitor desktop 1440×960 piksel, dengan target sentuh tombol minimal tinggi $48\text{px}$ (*WCAG mobile friendly*).
4. **Keandalan & Fail-Closed:** Jika terjadi gangguan jaringan atau ketiadaan data yang cocok di katalog destinasi, sistem menampilkan pesan kegagalan yang ramah dan opsi ubah rencana tanpa menghasilkan data fiktif (*fail-closed*).
5. **Ketersediaan & Biaya:** Beroperasi 24/7 di atas infrastruktur cloud serverless gratis (*Rp0 operational cost*).

### 3.2 Perancangan Kebutuhan Sistem

#### Use Case Diagram
Diagram Use Case memetakan fungsionalitas utama yang dapat diakses oleh Wisatawan (*Guest Traveler*):

```mermaid
flowchart TD
    User(["Wisatawan (Guest)"])

    subgraph TRIPIN_System ["Sistem Perencana TRIPIN"]
        UC1["Tulis Kalimat Rencana (Brief Prompt)"]
        UC2["Pilih Kategori Minat & Profil Rombongan"]
        UC3["Tentukan Hotel / Penginapan Anchor"]
        UC4["Generate Itinerary Berbasis Batasan"]
        UC5["Lihat Jadwal Harian & Peta Interaktif"]
        UC6["Periksa Transparansi Biaya (Uncertainty Ledger)"]
        UC7["Lakukan Replan / Atasi Penutupan Tempat"]
        UC8["Buka Rute Terurut di Google Maps"]
        UC9["Simpan Rencana ke Penyimpanan Lokal"]
    end

    User --> UC1
    User --> UC2
    User --> UC3
    User --> UC4
    User --> UC5
    User --> UC6
    User --> UC7
    User --> UC8
    User --> UC9
```

#### Activity Diagram
Diagram Aktivitas menggambarkan alur proses dari input brief pengguna hingga tersusunnya rencana perjalanan:

```mermaid
stateDiagram-v2
    [*] --> InputBrief: Pengguna memasukkan kalimat rencana di dashboard
    InputBrief --> ParseBrief: Sistem mengekstraksi tujuan, durasi, budget, orang
    
    state ParameterLengkap <<choice>>
    ParseBrief --> ParameterLengkap
    ParameterLengkap --> ClarificationPrompt: Parameter ada yang kurang
    ClarificationPrompt --> InputBrief: Pengguna melengkapi data
    ParameterLengkap --> SelectHotel: Parameter lengkap

    SelectHotel --> ValidateConstraints: Pilih hotel & kirim TravelRequest
    
    state CekKatalog <<choice>>
    ValidateConstraints --> CekKatalog
    CekKatalog --> ShowEmptyState: Tidak ada tempat sesuai batasan
    ShowEmptyState --> InputBrief: Ubah kriteria / preferensi
    
    CekKatalog --> BuildSchedule: Kandidat tempat ditemukan
    
    state BuildSchedule {
        [*] --> CekJamOperasional: Saring tempat yang buka pada hari trip
        CekJamOperasional --> UrutkanJarak: Urutkan rute dari hotel anchor
        UrutkanJarak --> SisipkanWaktuMakan: Masukkan jadwal makan siang & malam
        SisipkanWaktuMakan --> HitungLedger: Hitung biaya pasti & tandai unknown
    }

    BuildSchedule --> DisplayResult: Tampilkan Itinerary, Peta, & Ringkasan Biaya
    
    state AksiHasil <<choice>>
    DisplayResult --> AksiHasil
    AksiHasil --> SimpanLocal: Klik Simpan (LocalStorage)
    AksiHasil --> GoogleMaps: Klik Buka Rute Google Maps
    AksiHasil --> LaporTutup: Laporkan Tempat Tutup (Replan)
    
    LaporTutup --> BuildSchedule: Susun alternatif tempat baru
    SimpanLocal --> [*]
    GoogleMaps --> [*]
```

### 3.3 Desain Antarmuka (UI/UX)
Antarmuka TRIPIN dirancang dengan filosofi **"Archipelago Modernism"** yang memadukan keindahan visual nusantara dengan kesederhanaan aksesibilitas digital:
* **Palet Warna Tematik:**
  * *Deep Oceanic Teal* (`#0B3B45` dan `#0A2F37`): Melambangkan laut nusantara dan memberikan kenyamanan visual (mengurangi kelelahan mata).
  * *Soft Warm Cream* (`#FBF5E9`): Memberikan kontras tinggi yang nyaman untuk teks dan kartu informasi, menjamin keterbacaan (*readability*).
  * *Sunset Amber* (`#F4A261`): Digunakan sebagai aksen interaksi utama (*Call-to-Action*), tombol, dan penanda rute aktif.
  * *Island Emerald* (`#2EC4B6`): Penanda status sukses, rute terpilih, dan ketersediaan data.
* **Tipografi & Ruang Sentuh:** Menggunakan font sans-serif modern berbobot jelas dengan ukuran hirarki kontras (judul ekstra tebal dan body teks proporsional). Setiap tombol dan bidang input pada perangkat sentuh dirancang dengan tinggi minimum $48\text{px}$ untuk memenuhi standar aksesibilitas internasional.
* **Layout Responsif & Bebas Hambatan:** Menggunakan sistem kartu modular (*adaptive card deck*). Saat rute disusun, animasi garis rute dan pulau nusantara muncul pada canvas status tanpa memicu pergeseran tata letak (*layout shift*).

```
+-----------------------------------------------------------------------+
|  TRIPIN                   [Pilih Kota]    [Rencana Saya]    [Tentang] |
+-----------------------------------------------------------------------+
|                                                                       |
|   "Rencanakan perjalanan nusantara yang nyata, realistis, dan adil"  |
|                                                                       |
|   +---------------------------------------------------------------+   |
|   | Contoh: Mau ke Yogyakarta 2 hari berdua budget 1 juta...      |   |
|   +---------------------------------------------------------------+   |
|   |  [Budaya & Sejarah]  [Alam]  [Kuliner]  [Belanja]     [Susun ->]  |   |
|   +---------------------------------------------------------------+   |
|                                                                       |
|   --- RUNDOWN HARIAN (HARI 1: SENIN) ------------------------------   |
|   +---------------------------------------------------------------+   |
|   | 08:30  Berangkat dari Hotel Ibis Styles Malioboro             |   |
|   | 09:00  Sentra Kerajinan & Kawasan Malioboro (Budaya)          |   |
|   | 12:00  Makan Siang: Bebek Goreng Cak Koting (Kuliner Lokal)   |   |
|   | 14:00  Museum Benteng Vredeburg (Ditandai: Buka Selasa)       |   |
|   |        -> Dialihkan otomatis: Pameran Seni Sonobudoyo         |   |
|   | 18:30  Makan Malam & Kembali ke Penginapan                    |   |
|   +---------------------------------------------------------------+   |
|   | Total Biaya Terverifikasi: Rp 470.000  | 2 Item Unknown Biaya |   |
|   | [Buka Rute di Google Maps]  [Laporkan Tutup]  [Simpan Trip]   |   |
|   +---------------------------------------------------------------+   |
+-----------------------------------------------------------------------+
```

### 3.4 Fitur dan Alur Kerja Sistem
TRIPIN dilengkapi empat pilar fitur utama:
1. **Smart Natural-Brief Intake:** Mengizinkan wisatawan menuliskan apa saja yang diinginkannya dalam satu kolom kalimat bebas. Mesin secara otomatis mendeteksi destinasi, durasi, jumlah orang, dan anggaran, kemudian langsung menyajikan pertanyaan klarifikasi interaktif jika terdapat komponen penting yang belum ditentukan.
2. **Realistic Constraint Scheduler:** Mengkalkulasi urutan kunjungan dengan mempertimbangkan hari libur tempat wisata, jam buka harian, estimasi waktu kunjungan yang proporsional, serta waktu istirahat makan siang dan makan malam.
3. **Transparent Uncertainty Ledger:** Memberikan laporan biaya yang jujur kepada wisatawan. Jika harga tiket sebuah tempat wisata bervariasi atau belum memiliki data resmi terkini, sistem menandainya sebagai *unknown* alih-alih menampilkan angka Rp0 palsu yang menyesatkan.
4. **One-Click Adaptive Replanning:** Jika di tengah perjalanan sebuah tempat wisata tutup atau pengguna mengalami keterlambatan jadwal, pengguna dapat menekan tombol *Laporkan Tutup*. Sistem akan langsung mencari kandidat tempat alternatif terdekat yang relevan dan menyusun ulang jadwal perjalanan secara instan tanpa menghapus tempat yang sudah dikunjungi.

---

## BAB IV KESIMPULAN

### 4.1 Kesimpulan
Perangkat lunak **TRIPIN** telah berhasil dirancang, diimplementasikan, dan diuji sebagai solusi teknologi pariwisata yang berkelanjutan, realistis, dan berpihak kepada masyarakat (*Developing Sustainable Tech Solutions for Society*). 

Melalui integrasi mesin perencana berbasis batasan (*constraint-based scheduling engine*), TRIPIN berhasil menjawab kelemahan sistem perencana konvensional dan halusinasi AI generatif. TRIPIN mampu menghasilkan rencana perjalanan wisata yang sinkron dengan jam operasional nyata, menghargai waktu istirahat dan makan wisatawan, meminimalisir jarak tempuh bolak-balik, serta menyajikan transparansi anggaran tanpa klaim fiktif.

Dari perspektif keberlanjutan, TRIPIN secara langsung berkontribusi pada pencapaian **SDG 8 (Pekerjaan Layak dan Pertumbuhan Ekonomi)** melalui pemerataan rute ke sentra budaya dan kuliner lokal/UMKM, serta **SDG 12 (Konsumsi dan Produksi yang Bertanggung Jawab)** melalui optimasi mobilitas yang menekan emisi dan konsumsi energi perjalanan. Didukung arsitektur tanpa biaya infrastruktur (*Rp0 budget*), perlindungan privasi tanpa kewajiban login (*guest-mode*), serta keberhasilan lolos 100% pada pengujian fungsional dan keamanan, TRIPIN siap menjadi platform perencana perjalanan nusantara yang inklusif, handal, dan berdaya guna tinggi bagi masyarakat luas.

---

## BAB V DAFTAR PUSTAKA

1. Badan Pusat Statistik. (2025). *Statistik Wisatawan Nusantara 2024*. Jakarta: BPS RI.
2. Kementerian Pariwisata dan Ekonomi Kreatif Republik Indonesia. (2024). *Panduan Pengembangan Pariwisata Berkelanjutan Berbasis Komunitas dan Budaya Lokal*. Jakarta: Kemenparekraf.
3. OpenStreetMap Foundation. (2026). *OpenStreetMap Open Database License (ODbL) and Geocoding Usage Policies*. Tersedia di: https://www.openstreetmap.org/copyright
4. Pressman, R. S., & Maxim, B. R. (2020). *Software Engineering: A Practitioner's Approach* (9th ed.). New York: McGraw-Hill Education.
5. Russell, S., & Norvig, P. (2021). *Artificial Intelligence: A Modern Approach* (4th ed.) - Chapter 6: Constraint Satisfaction Problems. London: Pearson.
6. United Nations. (2015). *Transforming Our World: The 2030 Agenda for Sustainable Development (Goal 8 & Goal 12)*. New York: UN Publishing.
7. World Tourism Organization (UNWTO). (2023). *Tourism in the 2030 Agenda: Promoting Sustainable Tourism for Local Economic Development*. Madrid: UNWTO.

---

## LAMPIRAN-LAMPIRAN

### Lampiran 1: Ringkasan Hasil Pengujian Mutu Perangkat Lunak (QA Test Suites)
* **Frontend React Suites:** 9 test suites passed, 46 tests passed (100% lulus, 0 defect terbuka).
* **Backend Pytest Suites:** 171 tests passed (100% lulus validasi kontrak dan perencana).
* **Build Status:** Kompilasi produksi `react-scripts build` berhasil tanpa galat (`bundle main 287 kB gzip`).
* **Deployment Live URL:**
  * Production Web Frontend: https://tripin-itzfajri4-9425.vercel.app
  * Production REST API: https://tripin-api-itzfajri4-9425.vercel.app

### Lampiran 2: Matriks Keterlibatan Anggota Tim
* **Muhammad Fajri (Ketua / Fullstack & PM):** Arsitektur sistem, backend FastAPI, algoritma constraint planner, integrasi database, CI/CD, dan audit QA.
* **Shakira Bilqis (Anggota 1 / Frontend Lead):** Desain antarmuka UI/UX visual, responsive design mobile, integrasi API client, dan pengujian komponen React.
* **Tianisa Sianipar (Anggota 2 / Data Engineer):** Kurasi data canonical, verifikasi jam operasional dan sumber primer tempat wisata, serta tata kelola skema Supabase.
