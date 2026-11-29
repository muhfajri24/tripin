# Katalog nasional untuk perencana TRIPIN

## Cross-check terbaru — 29 November 2026

Project saat audit ini berisi **23 Done, 9 In Progress, 5 Review, dan 8 Blocked**. Issue #14 dipindah dari Blocked ke Review setelah pembacaan Supabase live (9 baris), checksum local/live yang cocok, HTTP list/filter/detail, rencana 1/2/3 hari, replan closure, tes fail-closed, dan CI `ef7ec3c` lulus. Bukti HTTP ada di `qa/release/live-http-recheck-2026-11-29.json`. Ini belum menjadi sign-off browser pada release candidate akhir atau verifikasi jam/harga tempat.

Issue #29 juga siap Review: uji browser terbaru pada 1440×960 melewati dashboard → request canonical → simpan/buka ulang → editor closure dan delay tanpa page error (`qa/release/desktop-current-browser.json`). Uji mobile 390×844 melewati brief lengkap/parsial, alternatif dan pilihan hotel (`qa/release/dashboard-brief-browser.json`). Uji peta/editor melewati marker, URL urutan rute, tile outage yang benar-benar disuntikkan, dan navigasi editor (`qa/release/map-editor-browser.json`). Ini pengujian lokal satu origin; handoff Google Maps di HP fisik tetap #30 dan acceptance final tetap #36.

Review #6 masih memerlukan persetujuan contoh payload dari FE dan DE; #33 masih memerlukan audit sumber dan data operasional tiap tempat oleh owner data; #44 masih memerlukan tinjauan manusia atas dampak migration terhadap klien prototipe lain. Karena itu ketiganya tetap Review. Blocked yang tersisa: #10 (dua attraction bersumber), #27 (target HTTPS tetap), #30 (uji HP fisik dan Maps), #34 (freeze kandidat setelah QA), #35 (konfirmasi jam/tanggal), #36 (acceptance akhir), #37 (rehearsal), dan #38 (review promosi `dev` ke `main`). Bukti otomatis tidak menggantikan cek sumber, perangkat, atau persetujuan tim.

Mesin rekomendasi sekarang memberi versi katalog nasional per isi area, sehingga perubahan kandidat membatalkan replan dari snapshot lama. Mode Hemat menyatakan batasnya ketika harga belum diketahui. Ini penyempurnaan aturan dan evaluasi, bukan pelatihan model AI. Dataset OSM nasional masih belum memiliki harga atau jam terverifikasi; klaim murah absolut atau jadwal operasional pasti belum layak.

## Audit Project dan Discovery — 29 November 2026

GitHub Project berisi 16 item **Review** pada awal audit ini; #46 dan #49 kemudian naik ke Review, sehingga jumlahnya 18. Seluruh komentar pada 16 issue Review awal masih berasal dari akun Fajri; Definition of Done tim meminta review manusia Shakira atau Tianisa ketika Fajri penulis perubahan, dan beberapa issue masih mempunyai acceptance teknis yang terbuka. Karena itu Review tidak dipindah massal ke Done. Bukti CI hanya memvalidasi gate kode.

| Issue Review awal | Hasil cross-check / syarat sebelum Done |
| --- | --- |
| #6 | Schema/fixture telah diuji; persetujuan contoh payload oleh FE dan DE belum tercatat. |
| #11, #12 | Model food dan room-night ada; provenance, operasional, serta asumsi kapasitas/rate perlu ditinjau owner data. |
| #13, #24 | Quality gate dan parity versi katalog punya bukti; review sumber/provenance final dari Tianisa belum tercatat. |
| #15, #16 | Regresi ledger dan replan lulus; review independen atas perubahan Fajri belum tercatat. |
| #25 | Limit/CORS/secret scan lokal ada; konfigurasi origin/proxy target publik belum diverifikasi. |
| #26 | CI hijau pada `2e8086a` dan `35e6daf`; review manusia atas workflow belum tercatat. |
| #28 | Paket demo lokal berfungsi; acceptance clean checkout satu origin FastAPI belum dibuktikan. |
| #29, #31 | E2E dan recovery terdahulu ada; perlu regression pada release candidate final. |
| #33 | Penanda ketidakpastian membaik; audit sumber tiap POI dan data operasional belum selesai. |
| #43 | Parser punya tes; acceptance manusia belum tercatat. |
| #44 | Akses tabel prototipe sudah ditutup; rancangan identitas/pemulihan akun dan review perubahan DB masih terbuka. |
| #45 | Katalog demo telah tersedia; review owner data atas sampel/sumber belum tercatat. |

#46 dan #49 baru masuk Review setelah implementasi dan CI `35e6daf` lulus; acceptance owner FE belum tercatat. Tidak satu pun issue di tabel ini dinyatakan Done hanya karena tes otomatis lulus.

Discovery kini memberi pilihan terpisah antara katalog perencana Yogyakarta dan sampel demo Jabodetabek dari API backend. Pemanggilan Google Places dengan key `REACT_APP_*` dari browser dihapus. Rating, ulasan, jam buka, tarif, koordinat cadangan, dan label verifikasi yang sebelumnya dibuat oleh fallback tidak ditampilkan sebagai fakta. Bila sumber yang dipilih gagal, UI memberi error dan tidak menampilkan kartu mock. Tempat tersimpan memakai sumber dan aturan ketidakpastian yang sama. Kartu demo menampilkan sumber/tanggal cek, filter area dan 14 wilayah administrasi, memuat halaman lanjutan bila API memberi `hasMore`, serta tidak memberi CTA planner. Implementasi inti #49 dan #46 siap ditinjau owner FE; status Done tetap mengikuti review dan acceptance tim.

Verifikasi: 32 tes frontend, build produksi, dan `qa/release/discovery-browser.json` lulus pada viewport 390×844. Browser menampilkan 9 kartu katalog Yogyakarta atau 15 sampel demo Jabodetabek sesuai pilihan; filter area/kategori, sumber/tanggal cek, 503/retry, serta 0 kartu plus error ketika request sumber sengaja diputus lulus. Katalog demo bukan klaim cakupan lengkap Indonesia; katalog perencana pada jalur ini tetap mengikuti data sumber aktif.

Uji ulang alur hotel Banten pada 29 November menemukan outage sumber live: endpoint lookup Banten melalui URL Cloudflare mengembalikan HTTP 503 `NATIONAL_CATALOG_UNAVAILABLE`; browser masih di tahap “Mencari tempat...” saat batas tunggu QA 30 detik habis. Bukti gagal disimpan terpisah di `qa/release/national-provider-outage-2026-11-29.json`, sedangkan `qa/release/national-browser.json` tetap bukti keberhasilan sebelumnya. Ini tidak membuktikan regresi FE, tetapi menunjukkan bahwa lookup nasional yang belum memiliki snapshot lokal tidak siap dijanjikan selalu tersedia. #17/#18 tidak dinaikkan berdasarkan run gagal ini; outage/retry dan batas waktu perlu diaudit dalam #31/#36.

## Status backlog dan push — 29 November 2026

Sumber status tugas adalah [GitHub Issues](https://github.com/muhfajri24/tripin/issues) dan [Project tim](https://github.com/users/muhfajri24/projects/1). Pada pemeriksaan 29 November, `dev` lokal dan `origin/dev` sama di `2e8086a` (selisih commit `0/0`, working tree bersih sebelum pembaruan dokumen ini). [CI untuk SHA itu](https://github.com/muhfajri24/tripin/actions/runs/46209300966) sukses. Perbaikan hotel dan gulir HP sudah di-push pada `ce6d98a`; perbaikan format wajib CI pada `2e8086a`. Pembersihan satu container tunnel Docker hanya perubahan proses lokal, sehingga tidak memiliki commit untuk di-push.

**Masih terbuka: 41 issue** (26 P0, 12 P1, 3 P2); 19 ditugaskan ke Fajri, 13 ke Shakira, 9 ke Tianisa. `OPEN` tidak selalu berarti implementasi belum dimulai: beberapa item sudah punya bukti teknis, tetapi masih menunggu review manusia atau acceptance. Jangan menyamakan CI hijau dengan rilis siap.

Urutan triage P0 berikutnya: [#49](https://github.com/muhfajri24/tripin/issues/49) keamanan Google Places/metadata, [#44](https://github.com/muhfajri24/tripin/issues/44) audit akses data privat, [#14](https://github.com/muhfajri24/tripin/issues/14) integrasi live dan fail-closed, [#27](https://github.com/muhfajri24/tripin/issues/27) target HTTPS, [#35](https://github.com/muhfajri24/tripin/issues/35) verifikasi jam dan data demo, lalu [#30](https://github.com/muhfajri24/tripin/issues/30), [#31](https://github.com/muhfajri24/tripin/issues/31), dan [#36](https://github.com/muhfajri24/tripin/issues/36) acceptance QA. [#26](https://github.com/muhfajri24/tripin/issues/26) sudah memiliki CI hijau, tetapi tetap terbuka untuk review sesuai Definition of Done. [#34](https://github.com/muhfajri24/tripin/issues/34) dan [#38](https://github.com/muhfajri24/tripin/issues/38) adalah keputusan freeze dan promosi rilis setelah gate relevan lulus. Item P2 [#39](https://github.com/muhfajri24/tripin/issues/39), [#40](https://github.com/muhfajri24/tripin/issues/40), dan [#41](https://github.com/muhfajri24/tripin/issues/41) tetap setelah MVP.

## Evaluasi HP 29 November 2026

Hotel yang tidak muncul pada daftar awal kini dicari menurut nama di OpenStreetMap. Nama yang sedikit berbeda dapat dicocokkan, tetapi pengguna tetap memilih hasil dengan koordinat yang diketahui. Jika hotel berada jauh dari pusat provinsi, seperti Royal Krakatau Hotel di Cilegon saat tujuan Banten, katalog wisata dan rute dipusatkan ulang di sekitar hotel. Hotel tetap hanya titik awal dan akhir, bukan kunjungan wisata. Hasil pencarian dibatasi pada penginapan di Indonesia yang alamatnya sesuai area tujuan; data live tetap bergantung pada ketersediaan OpenStreetMap.

Panel perencanaan pada HP dapat digulir dengan sentuhan. Daftar pilihan hotel mengikuti gulir halaman agar gerakan sentuh tidak terperangkap dalam daftar kecil. Server demo `qa/serve-demo.cjs` menyajikan build frontend dan API lewat satu origin pada port 8020; jalankan backend pada 8011 sebelum server demo. Hindari menjalankan server frontend lain pada port yang sama.

**Bukti:** Uji browser 390×844 untuk Banten lulus pencarian nama `the royal krakatau hotel`, pemilihan `Royal Krakatau Hotel`, pemusatan ulang katalog, gulir sentuh, pembuatan itinerary, serta simpan dan muat ulang (`qa/release/national-browser.json`). Data hotel tersebut ditemukan di OpenStreetMap sebagai objek `way/374196623`. Jam buka, harga, dan waktu lalu lintas yang belum bersumber tetap ditandai sebagai perkiraan atau belum tersedia.

## Evaluasi HP 28 November 2026

Dashboard versi terbaru tetap menjadi satu titik masuk. Kolom brief HP diberi label dan bidang teks penuh agar tidak tampak seperti dua kolom pencarian. Brief yang berisi kalimat lengkap dipisahkan menjadi nama daerah sebelum lookup; kasus Purwakarta, Surabaya, dan Purwokerto dengan koma diuji. Parameter yang belum disebut tetap ditanyakan pada wizard.

Mode terdekat sekarang menilai waktu tempuh rute saat menyisipkan tempat. Mode hemat memprioritaskan biaya yang diketahui dan dapat memuat sampai enam kunjungan per hari bila waktu serta budget cukup; mode seimbang menimbang kategori, waktu, dan biaya. Batas enam bukan target wajib. Bagian mode di Home diberi label ilustrasi karena angka contoh Yogyakarta bukan tarif atau rute yang dihitung untuk pengguna.

Kartu hasil menjelaskan kategori yang cocok, jarak perkiraan dari titik sebelumnya, alasan sesuai mode, dan sumber identitas tempat bila ada. Hal yang belum terverifikasi dipisah dari dasar rekomendasi. Catatan perjalanan menggabungkan keterbatasan jam buka/durasi per kategori; kegagalan penyisipan kandidat lain tidak lagi membanjiri hasil. Kesalahan basis harga katalog yang perlu diperbaiki tetap dilaporkan.

Skill [verification-before-completion](https://github.com/obra/superpowers/blob/main/skills/verification-before-completion/SKILL.md) disimpan di `skills/verification-before-completion/` bersama lisensi MIT dari upstream sebagai panduan QA pengembang. Skill tersebut bukan model AI runtime dan tidak menambah fakta harga, jam buka, popularitas, atau rute. Penyelesaian data nasional tetap bergantung pada sumber POI yang dapat diverifikasi.

**Tindak lanjut data:** Tianisa meninjau jam buka, tarif, dan alamat POI yang paling sering muncul; Shakira menguji dashboard dan panel alasan pada Safari HP; Fajri memeriksa hasil mode prioritas pada kota dengan data harga yang cukup. Ketersediaan hotel, jam, tarif, serta waktu lalu lintas langsung belum boleh dianggap pasti dari snapshot OSM.

Verifikasi kode pembaruan ini: 163 tes backend, 27 tes frontend, lint backend, dan build produksi lulus. Browser 390×844 lulus melalui URL Cloudflare untuk brief lengkap, brief kurang, dan alternatif (`qa/release/dashboard-brief-browser.json`). Alur Surabaya dari kota hingga pilih hotel, hasil, simpan, dan muat ulang lulus pada server lokal (`qa/release/national-browser.json`). URL tunnel dan API kesehatan sama-sama merespons HTTP 200. Safari pada HP fisik dan audit sumber harga/jam masih diperlukan sebelum rilis final.

## Status implementasi

**Pembaruan 28 November 2026 — `dev` `647570b`.** Dashboard/Home menjadi titik masuk brief perjalanan. Parser aturan bahasa Indonesia mengambil tujuan, durasi, kategori, teman perjalanan, budget, dan prioritas yang disebut pengguna. Pertanyaan lanjutan hanya dibuka untuk parameter inti yang belum terisi. Brief lengkap satu hari langsung direncanakan; perjalanan lebih dari satu hari meminta hotel sebagai titik rute. Hasil menyediakan **Susun alternatif**: tempat yang baru ditampilkan dikecualikan pada permintaan berikutnya bila katalog masih memungkinkan. Kandidat otomatis wajib cocok dengan kategori pilihan. Riwayat pengecualian tersimpan lokal di browser, bukan profil server.

**Bukti saat pembaruan:** 159 tes backend, 25 tes frontend, build produksi, dan browser 390×844 lulus untuk brief lengkap, brief kurang, serta alternatif. Laporan ada di `qa/release/dashboard-brief-browser.json`. Hasil alternatif diuji di Semarang; variasi tidak dapat dijanjikan bila kandidat yang relevan dan layak hanya sedikit. Parser ini berbasis aturan dan kosakata, belum model NLP yang dilatih.

Planner kini menerima daerah Indonesia yang dicari pengguna. Snapshot OpenStreetMap untuk Medan, Bandung, Denpasar, Banjarmasin, Makassar, Jayapura, Jakarta, Padang, Labuan Bajo, Bali, Surabaya, Semarang, dan area terbatas Raja Ampat tersedia lokal. Dua belas area lintas pulau lulus smoke test perjalanan satu serta dua hari. Daerah lain dicari melalui Nominatim dan Overpass saat diminta; kegagalan sumber dinyatakan secara eksplisit. Katalog Yogyakarta tetap terpisah dan dikurasi. Data contoh di `frontend/src/data/mockData.js` tidak dipakai sebagai tarif, jam buka, popularitas, atau hasil rute faktual. Harga dan jam buka dari snapshot nasional tetap `null` kecuali pengguna mengisi estimasinya.

Snapshot Semarang berasal dari respons Overpass pada `qa/release/semarang-overpass-mailru.json` dengan query `qa/release/semarang-overpass.query`; pusat kota diperoleh dari Nominatim. `scripts.import_national_snapshot` memvalidasi dan mengubah respons mentah menjadi katalog yang dipakai planner.

## Pekerjaan FE, data, dan BE berikutnya

1. **Tianisa / data:** siapkan katalog per kota atau kawasan, bukan per pulau. Setiap tempat perlu ID stabil, destination ID, nama, jenis, kategori, koordinat dan alamat dengan sumber, jam buka per hari beserta tanggal cek, durasi kunjungan, tarif dengan basis dan tanggal/sumber, serta status usaha lokal. Nilai yang belum terbukti tetap `null`. Untuk mode “hits”, perlu indikator popularitas terukur, sumber, cakupan, dan tanggal pengamatan; jangan memakai angka rating/review dari mock.
2. **Tianisa / hotel:** kumpulkan hotel sebagai titik rute. Nama dan koordinat perlu dapat dipilih terpisah dari destinasi wisata. Tarif kamar tergantung tanggal dan jenis kamar, jadi masukkan hanya tarif yang punya dasar yang jelas; jika tidak, minta estimasi pengguna seperti alur sekarang.
3. **Shakira / FE — review:** uji input brief lengkap dan parsial pada HP fisik; cek fokus, tombol kembali, keyboard, dan tampilan halaman yang hanya meminta field kurang. Pertahankan dashboard sebagai titik masuk. Tinjau penanda kategori, dasar anggaran, prioritas, hotel, dan estimasi pengguna pada hasil. Perubahan FE dasar sudah ada di `647570b`; jangan ulangi wizard lengkap untuk brief yang sudah lengkap. Terkait #42.
4. **Fajri / BE — lanjutan:** kontrak destination ID, repository nasional, pembatas koordinat, dan hotel sebagai titik rute sudah ada. Perluas pengenalan frasa Indonesia lewat korpus contoh yang ditinjau, termasuk ambiguitas lokasi, jumlah orang, dan nominal; jangan mengklaim parser aturan sebagai model terlatih. Tambahkan variasi yang mempertimbangkan keragaman kategori dan jarak antartempat tanpa melanggar budget. Rencanakan kapasitas Nominatim/Overpass sebelum trafik publik. `travel_time` masih perkiraan; harga tidak diketahui bukan gratis.
5. **Fajri / QA dan PM — lanjutan:** smoke 12 area dan browser otomatis sudah lulus. Lanjutkan E2E pada HP fisik untuk brief hanya-budget-kurang, hotel, simpan/muat ulang/replan, outage sumber live, dan Maps handoff. Audit mutu POI, lisensi, dan batas klaim cakupan sebelum rilis. Uji variasi pada katalog kecil agar fallback tetap jujur.

## Perbaikan lokal saat ini

Form review memperlihatkan daerah, budget dan basisnya, pilihan prioritas, hotel untuk trip menginap, serta estimasi makan/kamar/kendaraan. Daerah yang dipilih dikirim melalui kontrak planner dan nama kota bertahan setelah trip disimpan. Harga kunjungan yang masuk ledger tampil pada kartu aktivitas; rincian biaya menyimpan sumber dan status data. Semua biaya yang tidak diketahui tetap terbuka sebagai ketidakpastian.

Alur pembuatan terbaru membaca brief di dashboard terlebih dahulu, lalu hanya menanyakan tujuan, kategori, rombongan, budget, atau durasi yang belum jelas. Review menanyakan tanggal, waktu paling awal berangkat, prioritas, serta hotel untuk perjalanan menginap. Pemeringkatan kandidat memakai relevansi kategori dan jarak dari titik awal/hotel; kunjungan makan ditempatkan pada waktu siang atau malam dan rundown menampilkan saran jam berangkat, jeda makan, serta perkiraan kembali. Semua jam perjalanan tetap perkiraan berbasis jarak garis lurus, bukan lalu lintas langsung. Agent bahasa alami belum diperlukan untuk constraint ini; kualitas rekomendasi lebih bergantung pada kelengkapan identitas, jam, harga, dan lokasi tempat yang dapat diverifikasi.

Pencarian hotel tambahan memakai nama yang diketik pengguna dalam radius 30 km dari pusat daerah, lalu menambahkan hotel yang dipilih ke katalog proses planner. Daerah tanpa snapshot mengambil wisata, pantai/alam, sejarah, taman, dan kuliner dari radius 20 km; hasil mengikuti kelengkapan OpenStreetMap dan ketersediaan layanan. Input teks hotel harus dipilih dari hasil agar koordinatnya pasti, dan UI menampilkan status hotel terpilih. Saat perencanaan pindah worker atau backend baru dimulai, planner memuat ulang ID hotel terpilih dari OpenStreetMap dan memvalidasi jenis serta koordinatnya.
