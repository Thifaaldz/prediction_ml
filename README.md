# Jakarta Health Analytics

Buka `dashboard.html` di browser untuk melihat hasil 2025 tanpa instalasi. Berkas tersebut memuat data, geometri, dan hasil model saat terakhir dibuat. Peta dasar OpenStreetMap memerlukan internet. Poligon berwarna, titik kepulauan, dan hasil klasifikasi tetap tersedia tanpa peta dasar.

## Menjalankan Streamlit

Dari folder proyek, jalankan perintah berikut untuk membaca Excel dan GeoJSON secara langsung.

```sh
.venv/bin/streamlit run app.py
```

Untuk memasang di komputer lain, gunakan Python 3.11 atau lebih baru dan jalankan dua perintah ini terlebih dahulu.

```sh
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
```

Setelah sumber data berubah, muat ulang aplikasi Streamlit. Untuk memperbarui salinan HTML mandiri, gunakan `.venv/bin/python app.py`. Berkas antarmuka yang bisa diedit berada di folder `ui/`.

## Membaca peta

- Peta awal menampilkan daratan Jakarta. Pilih **Kep. Seribu** untuk melihat dua kecamatan kepulauan. Gunakan tombol lapisan di kanan atas untuk mengatur peta dasar, label, dan garis batas Jakarta Selatan.
- Ubah K antara 2 dan 6 di sidebar. Klik kartu klaster untuk menyaring, lalu klik lagi untuk membatalkan. Cari nama kecamatan atau gunakan filter kota/kabupaten. Peta meredupkan kecamatan di luar hasil filter.
- Klik wilayah atau baris kecamatan untuk membuka rincian tujuh penyakit. Indikator menonjol memiliki jumlah positif yang mencapai atau melampaui persentil ke-75 penyakit tersebut di seluruh kecamatan.
- **Unduh CSV** mengekspor kecamatan yang lolos filter. Total di atas, ukuran klaster, centroid, dan Silhouette selalu dihitung atas seluruh DKI Jakarta. Tombol informasi menampilkan metode dan rata-rata tiap klaster.

## Hasil Pengujian

[Buka halaman pengujian langsung di Streamlit](http://127.0.0.1:8501/?view=pengujian) atau lihat [pratinjau diagram K=3 untuk data 2025](pengujian-k3.svg). Berkas HTML mandiri juga mendukung akhiran `#pengujian`. Matriks dan grafik Elbow disertakan sebagai SVG sehingga tidak memerlukan akses internet.

Pilih **Hasil Pengujian** di bagian atas untuk membuka halaman evaluasi layar penuh. Pilih K=2–6 lewat tombol atau baris tabel. Pilih **Peta** untuk kembali dengan nilai K yang sama. Filter pencarian dan kota tetap tersimpan. Mengganti K menghapus filter klaster karena anggota klaster dapat berubah.

Menu **Matriks** menyediakan tiga tampilan berwarna.

- **Jarak antarklaster** mengukur jarak Euclidean antara pusat klaster dalam ruang tujuh indikator yang telah distandardisasi. Diagonal bernilai nol. Skala warna mengikuti nilai maksimum pada K aktif.
- **Profil penyakit** menampilkan rata-rata skor z tiap penyakit pada setiap klaster. Warna jingga menunjukkan nilai di bawah rata-rata dan hijau di atas rata-rata. Skala warna dibatasi pada −2 dan +2 agar perbedaan kecil tetap terlihat.
- **Stabilitas antar-seed** membandingkan pengelompokan untuk setiap pasang seed dengan ARI. Nilai diagonal selalu 1 dan tidak dimasukkan ke rata-rata ARI.

Ikon unduh di sebelah pemilih matriks menyimpan matriks aktif sebagai CSV. Tombol **Unduh hasil uji** mengekspor perbandingan semua K. Evaluasi mencakup seluruh kecamatan meski ada filter pada peta.

Silhouette yang lebih tinggi dan Davies–Bouldin Index (DBI) yang lebih rendah menunjukkan pemisahan yang lebih baik. Grafik Elbow memperlihatkan perubahan jumlah kuadrat jarak ke centroid (SSE). Perhatikan pula ukuran kelompok, misalnya K=2 menghasilkan kelompok beranggota 43 dan 1 kecamatan pada data 2025.

Setiap K dilatih 10 kali dengan seed 42 hingga 51 dan 32 inisialisasi per seed. Stabilitas adalah rata-rata Adjusted Rand Index (ARI) dari 45 pasangan hasil. ARI sebesar 1 menunjukkan keanggotaan yang sama meski nomor klaster berbeda. Peta, Silhouette, DBI, dan SSE menggunakan seed 42. Pengujian ini mengukur pemisahan dan konsistensi klaster pada data yang sama. Tidak ada label acuan untuk menghitung akurasi klasifikasi.

## Data dan metode

`data-surveilans-penyakit-komponen-data.xlsx` berisi 352 baris pada lembar Data untuk 2025. Setiap kecamatan memiliki delapan indikator. Analisis mengecualikan AFP nonpolio dan menggunakan tujuh indikator lain, termasuk kolom kategori THYPOID yang ditampilkan sebagai Demam tifoid. Jumlahnya 159.855 kasus tercatat. Jumlah kasus tidak menyatakan jumlah orang unik.

`analysis.py` menggunakan NumPy untuk standardisasi skor z per penyakit dengan simpangan baku populasi. K-Means menggunakan inisialisasi K-Means++, iterasi Lloyd, seed 42, dan 32 percobaan per K. Hasil dengan jumlah kuadrat jarak terkecil dipilih. C1 hingga Ck diurutkan menurut rata-rata skor z centroid. Nomor klaster hanya berlaku untuk nilai K yang dipilih. K=3 menjadi tampilan awal sesuai contoh rancangan dan menghasilkan 28, 15, dan 1 kecamatan dengan Silhouette 0,358. Periksa centroid serta ukuran klaster sebelum menarik kesimpulan, khususnya untuk kelompok tunggal.

Analisis mengelompokkan profil kasus yang tercatat. Data penduduk belum tersedia sehingga perbandingan per 100.000 penduduk belum dilakukan. Hasil tidak menetapkan status risiko kesehatan atau meramalkan wabah.

## Sumber geometri

- `jakarta.geojson` dari proyek berisi 113 fitur MultiLineString dengan 114 garis di sekitar Jakarta Selatan. Aktifkan melalui menu lapisan.
- `data/kecamatan.geojson` memuat [poligon kecamatan Jakarta dari SakifAbdillah](https://github.com/SakifAbdillah/jakartaKecamatanGeoJSON/blob/master/kecamatan.geojson) dalam format ringkas. Nama dinormalisasi tanpa spasi dan tanpa membedakan huruf besar. Sebanyak 42 poligon cocok dengan nama kecamatan di Excel.
- `data/kepulauan.geojson` memuat titik perwakilan [Kepulauan Seribu Utara](https://mapcarta.com/id/N5112219721) dan [Kepulauan Seribu Selatan](https://mapcarta.com/25556824). Kedua titik hanya menunjukkan lokasi umum. Geometri ini tidak dimaksudkan sebagai acuan batas administratif resmi.
- Peta dasar © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). Hanya koordinat tile yang diminta dari penyedia peta. Excel dan hasil model diproses lokal.

## Pengujian

Jalankan `.venv/bin/python -m unittest -v` untuk menguji kecocokan data 2025, validasi Excel, kedekatan ke centroid, Silhouette, dan integrasi Streamlit. Pengujian menggunakan angka acuan berkas asli tahun 2025.
# prediction_ml
# prediction_ml
# prediction_ml
# prediction_ml
# prediction_ml
# prediction_ml
# prediction_ml
# prediction_ml
