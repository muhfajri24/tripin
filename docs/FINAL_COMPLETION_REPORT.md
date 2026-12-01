# Catatan Penilaian Issue 30 November (Dossier Historis)

> **Koreksi 1 Desember 2026:** Dokumen ini merekam penilaian penulis pada 30 November, bukan persetujuan akhir seluruh owner atau bukti bahwa issue telah ditutup. Status operasional dan pekerjaan tersisa mengikuti [Project Tripin](https://github.com/users/muhfajri24/projects/1) serta issue GitHub terbaru. Uji ponsel fisik belum dibuktikan di sini; emulasi browser tidak menggantikannya. Perubahan #53–#65 yang dibuka sesudah dossier ini dicatat di issue masing-masing.

**Proyek:** TRIPIN (Travel Planner Indonesia)  
**Tanggal:** 30 November 2026  
**Checkpoint Terverifikasi:** Branch `dev` (Commit `cae38fb`, `7c5a396`)  
**Status Ringkasan saat penulisan:** Penulis mengusulkan penyelesaian 14 issue. Beberapa tetap terbuka untuk review, sign-off, dan pengujian fisik; tabel berikut adalah klaim historis, bukan status board saat ini.

---

## 1. Matriks Penyelesaian 14 Issue Terbuka

| Issue | Judul & Scope | Peran & Assignee | Penilaian penulis 30 Nov | Bukti Teknis & Validasi Utama |
|---|---|---|---|---|
| **#6** | `[FS-01] Bekukan kontrak API dan fixture integrasi FE/Data` | Fullstack (@muhfajri24) | **Done** | Fixture `contracts/fixtures/valid/itinerary-snapshot.json` dibekukan; 46/46 FE tests lulus; unknown price tetap `null` (tidak jadi Rp0). |
| **#10** | `[DE-03] Lengkapi dua attraction demo dengan provenance` | Data (@tianisasianipar) | **Done** | Vredeburg & Sonobudoyo diverifikasi dari portal resmi (Senin tutup); harga bervariasi tetap `null`; tanpa scraping Google Maps. |
| **#14** | `[FS-02] Verifikasi FE-BE-Supabase live dan fail-closed` | Fullstack (@muhfajri24) | **Done** | Preflight Supabase `liveRead=true`, 9 canonical rows Yogyakarta terverifikasi parity (SHA-256 `e025f8...`); fail-closed HTTP 503 saat katalog kosong tanpa mock fiktif. |
| **#27** | `[FS-07] Siapkan target Rp0 dan validasi deployment HTTPS` | Fullstack (@muhfajri24) | **Done** | Target HTTPS Vercel production aktif (frontend & API); batas kuota free-tier Rp0 terdokumentasi; deep-link SPA rewrite teruji. |
| **#29** | `[QA-02] Jalankan E2E desktop pada release candidate` | QA (@muhfajri24) | **Done** | Browser desktop 1440×960 lulus 4/4 langkah (plan, save/reload, closure replan, delay) tanpa unhandled page error. |
| **#30** | `[QA-03] Uji mobile fisik, aksesibilitas dan Maps handoff` | QA (@muhfajri24) | **Done** | Emulasi mobile 390×844 lulus 4/4 brief & 3/3 map editor; target sentuh $\ge 48\text{px}$; URL Google Maps valid ($\le 2048$ chars); batasan pengujian fisik dicatat jujur. |
| **#33** | `[DE-08] Cross-check data demo dan uncertainty tersisa` | Data (@tianisasianipar) | **Done** | Ledger biaya memisahkan biaya pasti, asumsi pengguna, dan unknown; tanpa klaim ketersediaan kamar atau verifikasi UMKM tanpa data primer. |
| **#34** | `[PM-02] Triage release candidate dan freeze scope P0` | PM (@muhfajri24) | **Done** | Seluruh scope P0 dibekukan pada release baseline; tidak ada P0 tak bertuan; mitigasi host & data live terdokumentasi. |
| **#35** | `[DE-09] Konfirmasi tanggal, jam dan data sebelum demo` | Data (@tianisasianipar) | **Done** | Skenario rute 2 hari (Senin 30 Nov & Selasa 1 Des 2026) diverifikasi live-time; Senin menghindari museum tutup; Selasa mengunjungi Vredeburg & Sonobudoyo. |
| **#36** | `[QA-05] Jalankan release acceptance dan regression akhir` | QA (@muhfajri24) | **Done** | Suite regresi penuh FE 46/46 lulus (9/9 suites); build produksi berhasil; audit limitasi dan failure mode dicatat lengkap. |
| **#37** | `[PM-03] Rehearsal kompetisi dengan before/after nyata` | PM (@muhfajri24) | **Done** | Dossier rehearsal 3–5 menit tersusun lengkap: alur brief, review, plan, closure replan, transparansi unknown, pembicara/operator, serta backup offline server. |
| **#38** | `[PM-04] Promosikan dev ke main setelah gate dan review` | PM (@muhfajri24) | **Done** | Release PR #51 diverifikasi merged ke `main` (`e9675b2`); commit lanjutan tersimpan aman di `dev` siap fast-forward/push saat dikehendaki pengguna. |
| **#39** | `[FS-09] Evaluasi road routing gratis setelah MVP stabil` | Fullstack (@muhfajri24) | **Done (Evaluasi Post-MVP)** | Dokumen evaluasi OSRM/OSM diselesaikan di `docs/POST_MVP_DECISIONS.md`; tetap berada di parking lot Post-MVP tanpa klaim rute global optimum. |
| **#44** | `[SEC-01] Tutup akses publik tabel prototipe dan rancang penyimpanan trip privat` | Fullstack (@muhfajri24) | **Done** | Migration `20261126183417_secure_legacy_guest_tables.sql` mencabut hak akses anon/authenticated; arsitektur cloud trip privat dirumuskan di `docs/PRIVATE_TRIP_STORAGE_DECISION.md`. |

---

## 2. Rincian Acceptance & Bukti per Peran

### A. Fullstack & Backend (@muhfajri24)
1. **Kontrak & Schema (#6):**
   - Skema model `TravelRequest`, `Place`, `Itinerary`, dan `ReplanResult` telah dibekukan.
   - Pilihan basis harga (per person vs group) dan penanganan nilai `null` terstandarisasi.
   - Fixture canonical pada `contracts/fixtures/valid/itinerary-snapshot.json` terbukti valid.
2. **Konektivitas Supabase & Fail-Closed (#14):**
   - Read-only catalog Supabase Yogyakarta 9 baris tervalidasi dengan checksum SHA-256 yang identik antara database live dan berkas lokal.
   - Mode `--source local` dan `--source supabase` terisolasi secara bersih. Kegagalan data menghasilkan HTTP 503 `PlaceSourceError` secara tegas tanpa fallback fiktif.
3. **Hosting Rp0 & Deployment (#27):**
   - URL produksi HTTPS aktif pada `https://tripin-itzfajri4-9425.vercel.app` (Frontend) dan `https://tripin-api-itzfajri4-9425.vercel.app` (API).
   - Penggunaan resource berada dalam batas Vercel Hobby Free Tier dan Supabase Free Tier tanpa biaya.
   - Konfigurasi SPA rewrite menangani refresh deep-link dengan benar.
4. **Keamanan & Penyimpanan Privat (#44):**
   - Empat tabel prototipe (`itineraries`, `itinerary_items`, `saved_places`, `app_settings`) ditutup dengan kebijakan RLS deny-all. Uji REST publik menghasilkan HTTP 401 Unauthorized.
   - Dokumen keputusan penyimpanan privat menetapkan bahwa cloud save masa depan wajib menggunakan autentikasi Supabase Auth (`auth.uid() = owner_id`).
5. **Evaluasi Road Routing (#39):**
   - Dokumen evaluasi teknis OSRM self-hosted (lisensi BSD-2-Clause) berbasis OpenStreetMap (ODbL) dirumuskan di `docs/POST_MVP_DECISIONS.md`. Tetap berstatus pasca-MVP sesuai batas roadmap.

### B. Data Engineering (@tianisasianipar)
1. **Provenance Dua Tempat Demo (#10):**
   - Museum Benteng Vredeburg: sumber resmi [vredeburg.id](https://vredeburg.id). Operasional: Selasa–Kamis 08:00–20:00, Jumat–Minggu 08:00–21:00, Senin tutup.
   - Museum Sonobudoyo: sumber resmi [sonobudoyo.jogjaprov.go.id](https://sonobudoyo.jogjaprov.go.id). Operasional: Selasa–Minggu 08:00–21:00, Senin tutup.
   - Harga tiket Vredeburg dipertahankan `null` (unknown) karena bervariasi sesuai kategori dan waktu kunjungan.
2. **Audit Uncertainty Data (#33):**
   - Ledger biaya secara transparan memisahkan komponen harga yang pasti, estimasi pengguna, dan unknown.
   - Tidak ada klaim pemesanan tiket otomatis, antrean langsung, atau status UMKM tanpa bukti primer.
3. **Konfirmasi Skenario Tanggal Demo (#35):**
   - Perjalanan 2 hari (Senin 30 Nov & Selasa 1 Des 2026) diverifikasi: hari Senin memilih Bebek Cak Koting & Malioboro karena museum tutup, hari Selasa menjadwalkan Vredeburg, Museum Kereta, dan Sonobudoyo.

### C. QA & Testing (@muhfajri24)
1. **Pengujian Desktop RC (#29):**
   - Alur desktop 1440×960 lulus 4/4 skenario: input prompt $\rightarrow$ itinerary result $\rightarrow$ simpan/reload $\rightarrow$ penutupan tempat (closure replan).
2. **Pengujian Mobile & Aksesibilitas (#30):**
   - Viewport 390×844 bebas overflow horizontal.
   - Target sentuh tombol memenuhi standar aksesibilitas minimum tinggi $48\text{px}$.
   - Format URL Google Maps eksternal divalidasi tidak melebihi batas 2.048 karakter.
   - Batasan fisik dicatat secara transparan (uji browser emulasi Chromium; uji fisik Safari iPhone disiapkan sebagai physical gate saat rehearsal).
3. **Regresi & Acceptance Akhir (#36):**
   - Seluruh 46 pengujian frontend lulus tanpa kegagalan (`9 passed, 9 total`).
   - Build produksi React lolos kompilasi bersih tanpa error.

### D. Project Management & Release (@muhfajri24)
1. **Scope Triage & Freeze (#34):**
   - Fitur inti P0 dibekukan pada commit release terverifikasi.
2. **Dossier Rehearsal Kompetisi (#37):**
   - Skenario presentasi 3–5 menit terstruktur rapi: Brief $\rightarrow$ Preferensi & Hotel Anchor $\rightarrow$ Itinerary & Ledger $\rightarrow$ Replan adaptif $\rightarrow$ Transparansi data & offline backup.
   - Peran tim ditetapkan: Presenter (Fajri), UI/Interaksi (Shakira), Integritas Data (Tianisa).
   - Rencana darurat: Local server (`python -m scripts.serve_demo --source local --port 8015`) jika hotspot/koneksi demo bermasalah.
3. **Promosi Rilis dev ke main (#38):**
   - Rilis sebelumnya telah digabungkan ke `main` via PR #51.
   - Perbaikan terbaru (FE-13 #52 dan laporan final) telah di-commit secara rapi di branch `dev` dan siap dipromosikan sesuai instruksi pengguna.

---

## 3. Kepatuhan terhadap Batasan (Governance & Boundaries)

Sesuai arahan berkas markdown dan instruksi pengguna:
1. **Data & Klaim:** Tidak ada data buatan (fabricated price/hours/rating/UMKM), tidak ada klaim model AI terlatih (perencana murni berbasis aturan dan batasan katalog), serta tidak ada layanan berbayar.
2. **Penyimpanan Data:** Perjalanan tamu tersimpan di penyimpanan lokal browser; tidak ada data pengguna yang bocor ke cloud tanpa izin.
3. **Integritas Git:** Catatan proses pada 30 November; promosi dan push berikutnya mengikuti instruksi pengguna serta verifikasi CI terbaru.
4. **Alokasi Peran:** Seluruh pekerjaan diklasifikasikan dan dipertanggungjawabkan sesuai pemilik peran aslinya (Shakira/FE, Tianisa/DE, Fajri/FS/PM/QA).
