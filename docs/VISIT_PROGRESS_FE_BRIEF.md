# Brief FE: progres perjalanan berdasarkan lokasi

Endpoint BE: `POST /api/v1/itineraries/progress` (JSON). Gunakan itinerary yang sudah tersimpan di perangkat. Jangan minta GPS saat Dashboard pertama dibuka; tampilkan tombol **Aktifkan lokasi saat perjalanan** dan minta izin browser setelah pengguna menekannya.

```json
{
  "itinerary": "<objek itinerary tersimpan>",
  "visitedStopIds": ["<stop.id yang dikonfirmasi pengguna>"],
  "position": {
    "coordinates": {"lat": -6.2, "lng": 106.8},
    "accuracyMeters": 25.0,
    "capturedAt": "2026-12-01T10:00:00+07:00"
  }
}
```

`position` opsional. Kirim hasil `watchPosition` yang baru, dengan `accuracyMeters` dari browser dan `capturedAt` dari timestamp posisi. Kirim pembaruan hanya ketika posisi berubah bermakna atau tiap 30–60 detik selama halaman progres aktif. Hentikan watch saat halaman ditutup. Jangan tulis koordinat ke localStorage, analytics, URL, atau log.

Respons berisi `asOf`, `locationFresh`, `visitedCount`, `remainingCount`, dan `stops[]` dengan `stopId`, `placeId`, `name`, `dayIndex`, `arrivalAt`, `status`, `distanceMeters`. Status: `visited`, `nearby`, `not_visited`. `nearby` berarti perangkat dekat tempat, **bukan** bukti kunjungan. Sediakan tombol **Tandai sudah dikunjungi** per stop; simpan hanya `stop.id` pada draft itinerary lokal dan kirim ulang `visitedStopIds`. Sediakan batal tandai.

Dashboard tampilkan jumlah dan daftar `not_visited`, kelompok `nearby`, dan jam perangkat. Bila izin ditolak, GPS tidak tersedia, atau akurasi buruk, daftar tetap bekerja dari konfirmasi manual; jelaskan bahwa rekomendasi terdekat belum aktif. Setelah `replan`, cocokkan ulang ID stop dan hapus ID yang tidak lagi ada. Saat itinerary belum ada, gunakan empty state yang sudah ada.

Katalog nasional: FE hanya menampilkan harga/jam buka yang ada bersama status bukti. `null` berarti **belum diketahui**, jangan diganti `gratis` atau jadwal default. Sediakan filter kategori `beach`, `nature`, `culture`, `food`, `staycation`, dan badge sumber/tanggal cek pada detail tempat. Saat daerah belum ada atau sumber OSM gagal, tampilkan retry dan pesan 503, jangan tampilkan tempat dari daerah lain.

Uji di ponsel fisik: izin lokasi ya/tidak, posisi basi >2 menit, akurasi >100 m, lokasi dekat tempat, konfirmasi kunjungan, reload, serta itinerary yang direplan. Tidak ada file FE yang diubah oleh BE.
