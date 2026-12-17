# Laporan Audit Data dan Perubahan WebGIS

**WebGIS Aksesibilitas Rumah Sakit & Kepadatan Penduduk Jakarta Barat 2025**
Dibuat oleh Olivia Nada | NPM 2306208930 | untuk memenuhi Tugas Pengganti UAS
Dosen: Iqbal Putut Ash Shidiq, S.Si., M.Sc. dan Satria Indratmoko, M.Sc.

---

## Tahap 1 – Audit data

### 1. Data rumah sakit (`RumahSakit_JakartaBarat.xlsx`)

Ada 38 baris di bawah judul kolom (baris Excel 2–39). Sebanyak 31 baris berisi rumah sakit dengan koordinat; setelah satu duplikat digabung, tersisa **30 rumah sakit unik**. Semua baris dicatat di `log_pembersihan_rumah_sakit.csv` (tidak ada baris yang dihapus tanpa catatan).

| Temuan | Baris Excel | Tindakan |
|---|---|---|
| **Ganda**: Radjak Hospital Cengkareng (No 19 dan No 18), selisih posisi 13,8 m | 30 dan 31 | Baris 30 dipakai (info lengkap: 24 jam, ☎ 021-54343801). Baris 31 dibuang; teleponnya (1500-247) sama dengan nomor Mitra Keluarga Kalideres, kemungkinan salah salin. |
| Baris kosong | 33, 34 | Tidak dipakai |
| Judul kolom berulang ("Koordinat", "Info lain") | 35 | Tidak dipakai |
| **Baris sisa tanpa nama**: koordinat -6.16294, 106.78882 dan info sama dengan RS Soeharto Heerdjan (selisih 23,7 m) | 36 | Tidak dipakai (dianggap salinan sisa RS Soeharto Heerdjan) |
| Baris berisi tanda "–" saja | 37–39 | Tidak dipakai |
| **Nomor tidak urut**: 21 baris bernomor, urutannya acak (mis. 6 sebelum 4; 21, 20, 22 sebelum 8), nomor 15 tidak ada, 10 baris tanpa nomor | semua | Diganti ID baru RS-01 s.d. RS-30; nomor asli disimpan di kolom `no_asli` |
| **Ejaan kecamatan**: "Palmerah" (tabel RS dan BPS) vs "Pal Merah" (batas wilayah) | – | Diseragamkan menjadi **Palmerah** (ejaan BPS) |

**Pencocokan koordinat dengan kecamatan.** Uji titik-dalam-poligon terhadap batas kecamatan: **31 dari 31 baris cocok** dengan kecamatan yang tertulis. Tidak ada titik di luar Jakarta Barat.

**Pencocokan kelurahan** (memakai batas kelurahan dari proyek lama): 29 dari 31 cocok. Sesuai keputusan Anda, **kolom kelurahan sekarang diisi sesuai posisi koordinat** untuk semua RS. Dua RS dikoreksi:
- RSAB Harapan Kita: Slipi → **Kota Bambu Utara**.
- RS Jantung dan Pembuluh Darah Harapan Kita: Slipi → **Kota Bambu Utara**.

Nilai kelurahan asli tetap disimpan di kolom `kel_tabel` dan di log pembersihan.

**Data meragukan atau kosong (ditandai di peta dan tab "Data RS"):**

| Status | Rumah sakit | Alasan |
|---|---|---|
| Perlu dicek | Radjak Hospital Cengkareng | Baris ganda digabung; nama memuat "Cengkareng" padahal koordinat di Kec. Kalideres |

Kolom "Info lain" (jam, telepon, BPJS) bersifat **opsional**, jadi 5 RS yang kolomnya kosong dan 2 RS dengan jam operasional tidak terkonfirmasi tidak ditandai. Di popup tertulis "Tidak ada data".

Catatan lain: **Kecamatan Tambora tidak memiliki satu pun rumah sakit** di tabel sumber. Ini ditampilkan apa adanya (0 RS); tidak ada data yang ditambahkan.

### 2. Data penduduk BPS (`Penduduk_JakBar_2025_BPS.xlsx`)

- Sumber: BPS Kota Jakarta Barat, *Kota Jakarta Barat Dalam Angka 2026*, Tabel 3.1.1.
- **Tahun data 2025** (edisi publikasi 2026). Satuan penduduk: **jiwa**; kepadatan: jiwa/km².
- **8 kecamatan, semuanya cocok** dengan batas wilayah, kecuali ejaan Palmerah/Pal Merah (sudah diseragamkan).
- Jumlah 8 kecamatan = 2.525.856 jiwa = total resmi BPS (selisih 0).
- **Perlu dicek:** kolom "Laju Pertumbuhan Penduduk 2021–2025 (%)" berisi 0,022; 0,015; −0,003; dan seterusnya, dengan total 0,01. Judulnya menyebut persen, tetapi nilainya sangat kecil untuk persen. Bisa jadi nilai aslinya 2,2%, 1,5%, dan seterusnya yang tersimpan sebagai pecahan. Kolom ini **tidak dipakai** di WebGIS; cocokkan dengan publikasi jika akan dipakai.
- Rasio jenis kelamin belum ada di file (sesuai catatan di file).

### 3. Luas kecamatan

Luas dihitung dari geometri batas kecamatan setelah diproyeksikan ke UTM zona 48S (EPSG:32748). **File yang diberikan tidak memuat luas resmi BPS**; yang ada hanya "luas implisit" (penduduk ÷ kepadatan BPS). Perbandingan:

| Kecamatan | Luas geometri (km²) | Luas implisit BPS (km²) | Selisih | Kepadatan WebGIS | Kepadatan BPS | RS | RS/100.000 |
|---|---:|---:|---:|---:|---:|---:|---:|
| Cengkareng | 25,719 | 25,716 | +0,003 (+0,012%) | 22.372 | 22.375 | 2 | 0,35 |
| Grogol Petamburan | 10,833 | 10,831 | +0,002 (+0,018%) | 20.869 | 20.873 | 4 | 1,77 |
| Kalideres | 28,978 | 28,976 | +0,002 (+0,007%) | 15.922 | 15.923 | 5 | 1,08 |
| Kebon Jeruk | 17,656 | 17,653 | +0,003 (+0,017%) | 20.325 | 20.328 | 7 | 1,95 |
| Kembangan | 24,928 | 24,925 | +0,003 (+0,012%) | 12.375 | 12.377 | 4 | 1,30 |
| Palmerah | 7,368 | 7,366 | +0,002 (+0,027%) | 30.155 | 30.161 | 6 | 2,70 |
| Taman Sari | 4,497 | 4,496 | +0,001 (+0,022%) | 26.802 | 26.808 | 2 | 1,66 |
| Tambora | 5,415 | 5,414 | +0,001 (+0,018%) | 46.711 | 46.720 | 0 | 0,00 |
| **Jakarta Barat** | **125,394** | **125,378** | +0,016 | **20.143** | **20.146** | **30** | **1,19** |

Selisih semua kecamatan di bawah 0,03%, jadi luas geometri sangat dekat dengan luas yang dipakai BPS untuk menghitung kepadatan. Jika luas resmi BPS (tabel geografi di *Jakarta Barat Dalam Angka*) ingin dibandingkan, nilainya perlu diisi sendiri.

---

## Hasil analisis singkat

- Klasifikasi kepadatan: **natural breaks (Jenks), 4 kelas**: 12.375–15.922 | 15.923–22.373 | 22.374–30.155 | 30.156–46.711 jiwa/km² (GVF 0,982).
- RS per 100.000 penduduk: tertinggi Palmerah (2,70), terendah Tambora (0) dan Cengkareng (0,35).
- Perkiraan penduduk di luar jangkauan (asumsi sebaran merata): > 1 km ± 1.447.499 jiwa (57,3%); > 2 km ± 378.198 jiwa (15,0%); > 3 km ± 27.228 jiwa (1,1%).
- Keterbatasan: penduduk dianggap merata; jarak garis lurus; RS di luar Jakarta Barat tidak dihitung (efek tepi); puskesmas/klinik dan kapasitas tidak dihitung.

---

## Daftar perubahan

**Data**
- Layer titik lama (RBI "Fasilitas Kesehatan Lainnya", sebagian besar tanpa nama) diganti 30 rumah sakit hasil pembersihan (`data/RumahSakit_JakBar.js`).
- Layer poligon kelurahan diganti batas **kecamatan** dengan atribut penduduk BPS 2025, luas, kepadatan, jumlah RS, RS/100.000, dan penduduk di luar 1/2/3 km (`data/Kecamatan_JakBar.js`).
- Jaringan jalan dikecilkan: **9.027.042 byte (8,6 MB) → 1.878.105 byte (1,8 MB), turun 79%.** Caranya: membuang 30 kolom atribut yang hampir semuanya kosong (sisa: nama, kelas, panjang), membulatkan koordinat ke 5 desimal (±1 m), dan menyederhanakan garis dengan toleransi ±1 m. Jumlah segmen tetap 11.253; panjang total jalan berubah −0,02% (1.540,4 → 1.540,1 km).
- Layer baru: buffer 1, 2, 3 km (`data/Buffer_RS.js`) dan ringkasan statistik (`data/meta.js`).
- WorldPop tidak dipakai.
- Ukuran proyek: ±14 MB → ±2,8 MB (termasuk folder `dokumen`). Pustaka JS/CSS, font, dan gambar legenda yang tidak dipakai dihapus.

**Pembaruan tampilan dan menu Analisis Spasial (versi akhir)**
- Tampilan formal baru: bilah judul navy dengan aksen emas, judul huruf serif, pita identitas (nama, NPM, keterangan tugas, dosen) di bawah judul, menu ikon vertikal (Beranda, Statistik, Filter, Analisis Spasial, Aksesibilitas, Data RS, Tentang). Di HP, menu pindah ke bawah dan panel tampil sebagai lembar bawah.
- Menu **Analisis Spasial** (Turf.js, berjalan di peramban):
  1. **Buffer**: jarak bebas (0,1–20 km) dari semua RS yang tampil, satu RS, atau titik yang diklik; hasil luas, estimasi penduduk di dalam buffer per kecamatan, dan RS di dalamnya.
  2. **Clip**: memotong jaringan jalan, titik RS, atau hasil buffer dengan batas kecamatan, seluruh Jakarta Barat, atau buffer terakhir; hasil panjang jalan per kelas dan kerapatan jalan (km/km²).
  3. **Overlay**: intersect (wilayah terjangkau) atau difference (wilayah tidak terjangkau) antara poligon kecamatan dan buffer RS; hasil luas, persen, dan estimasi penduduk per kecamatan.
  4. **Query atribut**: layer RS atau kecamatan, pilih field, operator (=, ≠, >, ≥, <, ≤, mengandung), dan nilai.
  5. **Select by location**: RS di dalam kecamatan tertentu, atau RS dalam radius dari titik klik (diurutkan menurut jarak).
  - Hasil tampil di layer "Hasil analisis spasial", bisa diunduh sebagai GeoJSON dan dihapus.
- Fitur opsional PPT yang aktif: highlight saat hover, geolocate (Lokasi saya), filter atribut, label, dan cluster titik.
- Catatan: angka buffer/overlay dari menu Analisis Spasial (lingkaran 64 sisi, luas geodesik) bisa sedikit berbeda dari angka bawaan di panel Statistik (dihitung di QGIS/Python, UTM 48S), mis. penduduk > 2 km: 15,2% vs 15,0%.

**Tampilan dan fitur**
- Judul baru di peta dan tab peramban; identitas (nama, NPM, keterangan tugas, dosen) di bilah atas, tampil di desktop dan HP.
- Abstrak final (label DRAFT dihapus).
- Kolom kelurahan RS diisi sesuai posisi koordinat (2 RS dikoreksi).
- Panel samping dengan tab Ringkasan (abstrak + angka kunci), Statistik (grafik batang dengan pilihan 7 ukuran + tabel), Filter, Analisis, Data RS, Tentang. Panel bisa ditutup; di HP menjadi lembar bawah (bottom sheet).
- Choropleth kepadatan dengan legenda kelas Jenks; simbol RS dibedakan kepemilikan (warna) dan jenis (bulat/kotak), dengan tanda "!" untuk data yang perlu dicek.
- Daftar layer (dengan ikon legenda) dan legenda lengkap; 3 basemap (CARTO Positron, OpenStreetMap, citra satelit Esri).
- Alat ukur jarak dan luas (dalam bahasa Indonesia), skala, koordinat kursor.
- Popup dengan nama field yang mudah dibaca untuk titik (RS), garis (jalan), dan poligon (kecamatan), serta buffer.
- Pencarian nama RS dan kecamatan; filter jenis, kepemilikan, kecamatan.
- Highlight saat hover (kecamatan, jalan, RS), label kecamatan, label nama RS saat zoom dekat, cluster titik, tombol Lokasi saya, tampilan awal, layar penuh.
- Analisis: RS per 100.000 penduduk, RS terdekat dari titik yang diklik (3 terdekat, jarak garis lurus haversine), buffer 1/2/3 km, perkiraan penduduk di luar jangkauan.
- Panel Tentang: sumber data, metode, klasifikasi, asumsi, keterbatasan.

---

## Checklist uji (peramban Chrome headless, desktop 1440×900 dan HP 390×844)

| Fitur | Hasil |
|---|---|
| Judul di tab peramban dan di peta | Lulus |
| Identitas tampil di desktop dan HP (muat di layar) | Lulus |
| Abstrak tampil (label DRAFT sudah dihapus) | Lulus |
| Daftar layer + legenda | Lulus |
| 3 pilihan basemap | Lulus (ubin peta tidak bisa dimuat di lingkungan uji karena tidak ada internet; perlu dicek di GitHub Pages) |
| Alat ukur jarak dan luas (dicoba 3 titik: jarak 8,24 km, luas 824,87 ha) | Lulus |
| Skala | Lulus |
| 30 RS dimuat, cluster tampil | Lulus |
| Popup titik, garis, poligon | Lulus |
| Pencarian RS dan kecamatan | Lulus |
| Filter jenis, kepemilikan, kecamatan, reset | Lulus |
| Highlight hover | Lulus |
| Label kecamatan (8) | Lulus |
| RS terdekat dari titik klik (dicek manual: 1,87 km) | Lulus |
| Buffer 1/2/3 km | Lulus |
| Lokasi saya (lokasi disimulasikan) | Lulus – di GitHub Pages butuh izin lokasi dari peramban |
| Grafik batang dan ganti ukuran | Lulus |
| Panel bisa ditutup/dibuka (desktop dan HP) | Lulus |
| Tabel RS dengan kolom kelurahan dan tanda data diragukan (1 baris) | Lulus |
| Tidak ada error JavaScript | Lulus |
| Analisis Spasial: buffer (semua RS, titik klik), clip (jalan, RS, buffer), overlay (intersect, difference), query (RS, kecamatan), select by location (kecamatan, radius), unduh GeoJSON, hapus hasil | Lulus (14/14) |

---

## Ketentuan PPT yang perlu diperhatikan

1. **Nama repositori.** PPT meminta repositori publik bernama `[nama mahasiswa]/[tema-singkat]`, sedangkan permintaan Anda memakai `nadaolivia21.github.io`. Keduanya bisa jalan karena semua path relatif. Pilih salah satu dan pastikan sesuai arahan dosen (lihat langkah upload).
2. **Layer dari geoportal instansi.** PPT meminta titik, garis, dan poligon diunduh dari geoportal instansi melalui QGIS. Jalan berasal dari RBI (geoportal BIG). Data rumah sakit sekarang berasal dari tabel Excel yang sumber asalnya belum tercatat; jika tabel itu bukan unduhan geoportal, ketentuan ini bisa dipersoalkan. Sumber batas kecamatan juga perlu Anda tulis.
3. **Dibangun dengan QGIS + qgis2web.** Proyek awal adalah ekspor qgis2web; tampilan dan analisis sudah dikustomisasi jauh (diizinkan PPT: "boleh menggunakan bantuan AI untuk customisasi tampilan"). Jika dosen meminta bukti proses QGIS, siapkan file proyek QGIS Anda sendiri.

---

## Hal yang masih perlu Anda isi atau cek

1. **Sumber asal data rumah sakit** dan tanggal akses (tab Tentang, ditandai kuning `[ISI: …]`).
2. **Sumber batas kecamatan** (geoportal mana, tahun) di tab Tentang dan README.
3. Nama "Radjak Hospital Cengkareng" yang berlokasi di Kalideres (opsional).
4. Arti kolom laju pertumbuhan penduduk (pecahan atau persen), hanya jika ingin dipakai.
5. Judul, sumber data, dan tautan untuk dikirim ke EMAS 3.
