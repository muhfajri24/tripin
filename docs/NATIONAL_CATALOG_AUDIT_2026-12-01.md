# Audit katalog wisata nasional — 1 Desember 2026

## Kondisi yang terukur

- Snapshot OSM lokal: 13 daerah, 1.432 tempat. Kategori `food` 522, `attraction` 497, `lodging` 413, `nature` 167, `culture` 172. Satu tempat dapat memiliki beberapa kategori. Kategori `beach` belum ada.
- Snapshot tersebut belum memiliki jam buka atau harga numerik yang terverifikasi. Nilai kosong tetap `unknown`, bukan 0.
- Supabase TRIPPIN: 18 baris katalog kanonis (termasuk versi arsip) dan 15 baris data demo terpisah. Ini belum mencakup nasional.
- Pencarian Gresik dari sumber OSM publik gagal dalam batas 13 detik saat audit; daerah di luar snapshot masih berisiko 503. Lihat issue #58.

## Perubahan BE pada tahap ini

- `POST /api/v1/itineraries/progress` menghitung tempat sudah/belum dikunjungi dari itinerary dan konfirmasi pengguna. GPS segar dan akurat hanya menandai `nearby`; tidak otomatis mengklaim kunjungan. Koordinat tidak disimpan server.
- Import OSM berikutnya akan membaca `fee=no` untuk atraksi sebagai tiket Rp0 dengan bukti `estimated`, dan `opening_hours` sederhana dengan sumber OSM. `fee=yes` tanpa tarif tetap tidak diketahui.

## Pekerjaan data yang masih diperlukan

1. Impor ekstrak OSM Indonesia dari Geofabrik secara offline, klasifikasikan POI pantai/alam/budaya/kuliner, dan simpan pada tabel spasial nasional berindeks. Gunakan batas wilayah Indonesia karena ekstrak juga mencakup Timor-Leste. Perlu pipeline terjadwal, deduplikasi, versi dataset, serta audit koordinat dan kategori. Ekstrak Indonesia saat audit sekitar 1,6 GB; jangan melakukan kueri sistematis ke Nominatim publik untuk mengunduh semua POI.
2. Tambahkan sumber resmi pengelola untuk jam buka, hari libur, dan harga tiket. Setiap nilai perlu URL sumber, waktu pemeriksaan, mata uang, basis harga, dan tanggal berlaku. Tanpa sumber, tampilkan `unknown` serta tautan konfirmasi ke pengelola.
3. Persist katalog multi-daerah di Supabase dengan paging, RLS baca publik untuk data wisata saja, dan pemisahan dari data pengguna. Lihat issue #58 dan #60. Jalankan uji lintas worker, kontrak, serta audit performa sebelum mengganti sumber production.
4. FE perlu meminta izin lokasi saat pengguna membuka progres perjalanan, menyimpan konfirmasi kunjungan pada itinerary lokal, dan menampilkan daftar `not_visited`/`nearby`. Tidak boleh menganggap kedekatan GPS sebagai bukti sudah berkunjung.

## Batas sumber

- [Kebijakan Nominatim](https://operations.osmfoundation.org/policies/nominatim/) membatasi 1 request/detik dan melarang pencarian sistematis untuk mengunduh seluruh POI. [Ekstrak Geofabrik Indonesia](https://download.geofabrik.de/asia/indonesia/) adalah jalur yang tepat untuk impor besar.
- [Google Places](https://developers.google.com/maps/documentation/places/web-service/policies) membatasi penyimpanan dan bulk download konten Places. Field jam buka dan tingkat harga berada di [tier Enterprise](https://developers.google.com/maps/documentation/places/web-service/place-details); Google Maps bukan sumber gratis untuk mengisi tabel permanen. Place ID dapat disimpan, detail dapat diminta saat pengguna membuka tempat sesuai izin dan billing.
