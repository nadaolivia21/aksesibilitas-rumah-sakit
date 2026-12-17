# WebGIS Aksesibilitas Rumah Sakit & Kepadatan Penduduk Jakarta Barat 2025

Dibuat oleh Olivia Nada | NPM 2306208930 | untuk memenuhi Tugas Pengganti UAS
Dosen: Iqbal Putut Ash Shidiq, S.Si., M.Sc. dan Satria Indratmoko, M.Sc.

Peta interaktif (Leaflet, berbasis ekspor qgis2web) yang menampilkan 30 rumah sakit, jaringan jalan RBI 1:25.000,
dan kepadatan penduduk per kecamatan (BPS 2025) di Kota Jakarta Barat, dengan analisis RS per 100.000 penduduk,
RS terdekat, buffer 1/2/3 km, dan perkiraan penduduk di luar jangkauan.

## Struktur
- `index.html` – halaman utama (harus di root repositori)
- `css/`, `js/` – tampilan dan logika (`js/app.js`, analisis spasial `js/analysis.js` dengan Turf.js)
- `data/` – layer GeoJSON dalam bentuk JS (kecamatan, jalan, rumah sakit, buffer, statistik)
- `dokumen/` – laporan audit, log pembersihan data RS, CSV hasil

## Menjalankan
Buka `index.html` langsung di peramban, atau unggah seluruh isi folder ke GitHub Pages.
Tombol "Lokasi saya" hanya berfungsi lewat HTTPS (GitHub Pages).

## Sumber data
- Penduduk: BPS Kota Jakarta Barat, Kota Jakarta Barat Dalam Angka 2026, Tabel 3.1.1 (data 2025)
- Jaringan jalan: RBI 1:25.000 Provinsi DKI Jakarta
- Batas kecamatan: Batas_Adm_JakBar_Kec [ISI sumber]
- Rumah sakit: RumahSakit_JakartaBarat.xlsx [ISI sumber]
