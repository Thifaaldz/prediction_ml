# Rancangan Penelitian PKM-AI

## Implementasi K-Means Clustering dan Rule-Based Recommendation untuk Penentuan Wilayah Prioritas Pengendalian Penyakit Menular di DKI Jakarta

**Bidang:** Informatika dan kesehatan masyarakat  
**Jenis penelitian:** Kuantitatif eksperimental berbasis data sekunder  
**Luaran utama:** Artikel ilmiah  
**Luaran pendukung:** Dashboard analisis berbasis Python dan Streamlit

## 1. Latar belakang dan permasalahan

Penyakit menular membutuhkan pemantauan berkelanjutan. Setiap kecamatan di DKI Jakarta dapat memiliki karakteristik kasus yang berbeda. Data pemerintah dapat digunakan untuk mengetahui jumlah kasus, tetapi tabel angka saja belum secara langsung menunjukkan kelompok wilayah dengan karakteristik serupa atau rekomendasi prioritas pemantauan.

Penelitian ini mengolah data surveilans penyakit menggunakan K-Means Clustering dan menginterpretasikan hasilnya untuk menghasilkan rekomendasi berbasis aturan. Permasalahan ini perlu diperkuat dengan studi literatur; penelitian tidak mengasumsikan bahwa Dinas Kesehatan belum memiliki sistem serupa.

| Permasalahan | Solusi |
|---|---|
| Data berupa angka dan tabel | Pengolahan dan visualisasi data |
| Karakteristik penyakit berbeda antarwilayah | K-Means Clustering |
| Jumlah penduduk berbeda | Perhitungan kasus per 100.000 penduduk |
| Penentuan prioritas melibatkan banyak indikator | Interpretasi centroid dan profil penyakit |
| Data belum langsung menghasilkan saran tindakan | Rule-Based Recommendation |

## 2. Rumusan masalah

1. Bagaimana penerapan K-Means untuk mengelompokkan kecamatan berdasarkan karakteristik penyakit menular?
2. Bagaimana kualitas dan stabilitas pengelompokan berdasarkan jumlah kasus mentah dibandingkan angka kasus per 100.000 penduduk?
3. Bagaimana penerapan Rule-Based Recommendation untuk menghasilkan rekomendasi berdasarkan profil wilayah?

## 3. Tujuan penelitian

- Mengelompokkan kecamatan berdasarkan karakteristik penyakit menular.
- Membandingkan dua skenario pengolahan data menggunakan satu algoritma Machine Learning.
- Mengevaluasi kualitas dan stabilitas cluster.
- Menghasilkan rekomendasi prioritas pemantauan berdasarkan aturan yang dapat ditelusuri.
- Menyajikan hasil melalui dashboard pendukung.

## 4. Dataset dan variabel penelitian

Sumber utama: [Satu Data Jakarta](https://satudata.jakarta.go.id/), dataset surveilans penyakit Dinas Kesehatan. Sumber tambahan: jumlah penduduk per kecamatan pada tahun yang sama, serta GeoJSON batas kecamatan jika diperlukan untuk peta.

Calon fitur: DBD, campak, diare, hepatitis, demam tifoid, pneumonia, dan leptospirosis. AFP nonpolio merupakan indikator surveilans, bukan satu jenis penyakit menular spesifik, sehingga sebaiknya tidak langsung digunakan sebagai fitur penyakit. Definisi kasus, satuan, periode, dan kelengkapan setiap indikator harus diverifikasi dari file asli.

Jika 352 baris terdiri atas 44 kecamatan × 8 indikator, hasil pivot hanya menghasilkan 44 observasi kecamatan. Data beberapa tahun dapat memperkuat analisis apabila definisi dan cakupannya konsisten.

### Contoh data awal (simulasi)

| Kecamatan | DBD | Diare | Campak | Pneumonia | Penduduk |
|---|---:|---:|---:|---:|---:|
| Cengkareng | 150 | 220 | 30 | 80 | 500000 |
| Kalideres | 120 | 180 | 25 | 60 | 450000 |
| Kebon Jeruk | 80 | 110 | 15 | 40 | 350000 |
| Gambir | 20 | 40 | 5 | 15 | 100000 |
| Menteng | 10 | 20 | 3 | 8 | 90000 |

Angka di atas bukan data aktual.

## 5. Rancangan sistem

Sistem merupakan pendukung analisis kesehatan masyarakat pada tingkat wilayah, bukan alat diagnosis individu atau penetapan status darurat.

```mermaid
flowchart TD
 A[Dataset penyakit dan penduduk] --> B[Cleaning dan pivot]
 B --> C[Kasus mentah atau kasus per 100.000 penduduk]
 C --> D[StandardScaler]
 D --> E[K-Means Clustering]
 E --> F[Evaluasi dan interpretasi cluster]
 F --> G[Rule-Based Recommendation]
 G --> H[Dashboard dan laporan]
```

## 6. Fitur sistem

| Fitur | Isi dan fungsi |
|---|---|
| Dashboard utama | Ringkasan kasus, kecamatan, cluster dan prioritas |
| Dataset | Unggah CSV, data asli dan hasil preprocessing, filter tahun dan penyakit |
| Analisis ML | Pemilihan K, centroid, anggota cluster dan profil kelompok |
| Peta wilayah | Peta kecamatan berdasarkan profil cluster atau prioritas relatif |
| Deteksi prioritas | Detail kecamatan, angka kasus dan indikator menonjol |
| Rekomendasi | Saran tindakan berdasarkan aturan dan profil penyakit |
| Evaluasi | Elbow Method, Silhouette Score, Davies-Bouldin Index dan stabilitas |
| Laporan | Ekspor hasil pengelompokan dan rekomendasi ke CSV/Excel |

## 7. Cara kerja Machine Learning

K-Means merupakan algoritma unsupervised learning yang mengelompokkan observasi berdasarkan kemiripan fitur tanpa label awal.

### 7.1 Data cleaning dan transformasi

Periksa duplikasi, nilai kosong, konsistensi nama kecamatan, tahun dan satuan. Jangan menganggap nilai kosong sebagai nol tanpa dasar. Lakukan pivot sehingga satu baris mewakili satu kecamatan pada periode analisis dan setiap penyakit menjadi fitur numerik.

### 7.2 Normalisasi berdasarkan penduduk

Angka kasus per 100.000 penduduk = (jumlah kasus / jumlah penduduk) × 100.000.

Contoh: 150 kasus DBD pada 500.000 penduduk menghasilkan 30 kasus per 100.000 penduduk. Gunakan denominator yang sesuai dengan definisi indikator; angka kasus tercatat tidak selalu sama dengan insidensi sebenarnya.

### 7.3 Standardisasi

Gunakan StandardScaler agar perbedaan skala antarpenyakit tidak mendominasi jarak K-Means.

Rumus: z = (x − rata-rata) / simpangan baku.

### 7.4 Penentuan jumlah cluster

Uji K = 2 sampai 6 sebagai rancangan awal. Gunakan Elbow Method, Silhouette Score, Davies-Bouldin Index, stabilitas, ukuran cluster dan interpretasi substantif untuk menentukan K yang layak.

### 7.5 Proses K-Means

1. Inisialisasi K centroid, misalnya dengan k-means++.
2. Hitung jarak Euclidean setiap observasi terhadap centroid.
3. Masukkan observasi ke centroid terdekat.
4. Perbarui centroid menggunakan rata-rata anggota kelompok.
5. Ulangi sampai konvergen atau mencapai batas iterasi.
6. Ulangi eksperimen dengan beberapa seed untuk memeriksa stabilitas.

### 7.6 Interpretasi cluster

| Contoh kelompok | Karakteristik | Interpretasi awal |
|---|---|---|
| Cluster 1 | Sebagian besar indikator relatif rendah | Prioritas rendah |
| Cluster 2 | Beberapa indikator relatif tinggi | Prioritas sedang |
| Cluster 3 | Sebagian besar indikator relatif tinggi | Prioritas tinggi |

K-Means tidak otomatis menghasilkan tingkat risiko. Penamaan kelompok harus didasarkan pada profil centroid dan kriteria yang transparan. Jika profil tidak memiliki urutan yang jelas, gunakan nama berdasarkan penyakit dominan, bukan memaksakan tiga tingkat prioritas.

## 8. Rule-Based Recommendation

Metode ini menggunakan aturan IF–THEN. Machine Learning menghasilkan cluster; aturan menghasilkan rekomendasi berdasarkan profil cluster dan indikator wilayah.

| Kondisi (IF) | Rekomendasi (THEN) |
|---|---|
| DBD relatif tinggi | Pertimbangkan penguatan pemantauan jentik dan pemberantasan sarang nyamuk |
| Diare relatif tinggi | Pertimbangkan edukasi sanitasi dan pemantauan kualitas air |
| Campak relatif tinggi | Evaluasi cakupan imunisasi dan penguatan surveilans |
| Leptospirosis relatif tinggi | Edukasi pencegahan paparan air tercemar dan pengendalian tikus |
| Pneumonia relatif tinggi | Pertimbangkan penguatan deteksi dini dan edukasi pencegahan |
| Beberapa indikator relatif tinggi | Prioritaskan evaluasi program kesehatan wilayah |
| Seluruh indikator relatif rendah | Pertahankan pemantauan rutin |

Sebagai rancangan teknis, indikator relatif tinggi dapat ditentukan menggunakan persentil ke-75 dari distribusi angka kasus penyakit. Ambang tersebut hanya bersifat eksploratif, bukan ambang klinis atau standar resmi. Aturan final perlu didukung pedoman Kementerian Kesehatan atau literatur ilmiah. Beberapa aturan dapat aktif bersamaan.

## 9. Contoh tampilan akhir dashboard

**Jakarta Health Analytics** — seluruh angka berikut merupakan simulasi.

| Indikator | Nilai contoh |
|---|---:|
| Kecamatan | 44 |
| Cluster | 3 |
| Silhouette Score | 0,72 |
| Prioritas tinggi | 12 |
| Prioritas sedang | 18 |
| Prioritas rendah | 14 |

| Kecamatan | Cluster | Prioritas | Contoh rekomendasi |
|---|---:|---|---|
| Cengkareng | 3 | Tinggi | Evaluasi program DBD dan sanitasi jika indikator terkait menonjol |
| Kalideres | 3 | Tinggi | Evaluasi indikator penyakit dominan |
| Kebon Jeruk | 2 | Sedang | Tingkatkan pemantauan indikator menonjol |
| Gambir | 2 | Sedang | Pemantauan terarah |
| Menteng | 1 | Rendah | Pertahankan pemantauan rutin |

Dashboard juga menampilkan grafik kasus, profil centroid, peta kecamatan dan alasan setiap rekomendasi. Tabel ini bukan penilaian aktual wilayah tersebut.

## 10. Evaluasi penelitian

| Metrik | Fungsi | Interpretasi |
|---|---|---|
| Silhouette Score | Kohesi dan pemisahan cluster | Semakin mendekati 1 semakin baik |
| Davies-Bouldin Index | Kemiripan relatif antarkelompok | Semakin rendah semakin baik |
| Elbow Method | Perubahan within-cluster sum of squares | Titik siku sebagai petunjuk K |
| Cluster Stability | Konsistensi hasil antarpercobaan | Misalnya Adjusted Rand Index antarhasil |
| Pengujian aturan | Kesesuaian output dengan aturan | Uji kondisi positif, negatif dan batas |

Contoh simulasi Silhouette Score: K=2: 0,54; K=3: 0,72; K=4: 0,61; K=5: 0,48; K=6: 0,42. Nilai tersebut bukan hasil eksperimen aktual.

Accuracy, precision, recall dan confusion matrix bukan metrik utama clustering tanpa label referensi. Pengujian aturan tidak membuktikan bahwa rekomendasi menurunkan angka penyakit.

## 11. Potensi kebaruan dan skenario eksperimen

Bandingkan dua skenario menggunakan algoritma yang sama:

| Tahapan | Skenario A | Skenario B |
|---|---|---|
| Input | Jumlah kasus mentah | Kasus per 100.000 penduduk |
| Standardisasi | StandardScaler | StandardScaler |
| Model | K-Means | K-Means |
| Evaluasi | Silhouette, DBI, stabilitas | Silhouette, DBI, stabilitas |
| Interpretasi | Profil beban kasus | Profil angka kasus relatif penduduk |

Analisis perbedaan keanggotaan cluster, karakteristik centroid, serta implikasi rekomendasi. Skor clustering yang lebih tinggi tidak otomatis berarti prioritas kesehatan lebih tepat. Potensi kebaruan berupa integrasi profil cluster dan rekomendasi transparan serta perbandingan representasi data; klaim novelty harus dibuktikan melalui studi literatur.

## 12. Metodologi CRISP-DM

| Tahapan | Aktivitas |
|---|---|
| Business Understanding | Identifikasi masalah dan tujuan analisis |
| Data Understanding | Pengumpulan, pemeriksaan definisi dan eksplorasi dataset |
| Data Preparation | Cleaning, pivot, penggabungan penduduk, standardisasi |
| Modeling | Eksperimen K-Means pada dua skenario |
| Evaluation | Evaluasi cluster, interpretasi dan pengujian aturan |
| Deployment | Penyajian hasil melalui dashboard lokal |

Tidak diperlukan hosting publik untuk penelitian ini.

## 13. Tools

| Tools | Kegunaan |
|---|---|
| Python | Bahasa pemrograman |
| Pandas dan NumPy | Pengolahan data dan numerik |
| Scikit-learn | K-Means, StandardScaler dan metrik |
| Matplotlib dan Plotly | Visualisasi |
| Streamlit | Dashboard lokal |
| GeoJSON dan Folium | Peta wilayah |
| VS Code dan Jupyter Notebook | Implementasi dan eksperimen |

## 14. Batasan penelitian

- Studi kasus DKI Jakarta, menggunakan data sekunder pemerintah.
- Tidak menggunakan data pribadi pasien, responden atau kuesioner.
- Satu algoritma Machine Learning: K-Means; rekomendasi menggunakan aturan.
- Tidak mendiagnosis individu atau memprediksi wabah masa depan.
- Prioritas bersifat relatif terhadap data dan bukan status darurat kesehatan.
- Kualitas hasil bergantung pada kelengkapan data, definisi kasus dan pelaporan.

## 15. Hasil akhir penelitian

Luaran berupa kelompok kecamatan, profil penyakit tiap kelompok, perbandingan dua skenario eksperimen, nilai evaluasi, rekomendasi yang dapat ditelusuri, dashboard pendukung dan artikel ilmiah. Hasil aktual baru dapat diketahui setelah eksperimen dilakukan.

## 16. Persiapan menjawab pertanyaan dosen

**Apa yang diteliti?** Pengelompokan wilayah berdasarkan karakteristik penyakit menular dan rekomendasi prioritas pemantauan.

**Mengapa K-Means?** Karena belum tersedia label prioritas awal dan tujuan penelitian adalah menemukan kelompok berdasarkan kemiripan fitur.

**Di mana Machine Learning bekerja?** Pada pengelompokan kecamatan berdasarkan fitur penyakit yang telah diproses.

**Apakah rekomendasi juga Machine Learning?** Tidak secara langsung. Rekomendasi menggunakan aturan IF–THEN berdasarkan hasil clustering dan indikator wilayah.

**Apa manfaatnya?** Mendukung pemahaman pola penyakit dan prioritas evaluasi program kesehatan.

**Apakah rancang bangun?** Fokus utama adalah riset dan eksperimen algoritma; dashboard merupakan media pendukung.

## 17. Kesesuaian PKM-AI

PKM-AI adalah Artikel Ilmiah, bukan Artificial Intelligence. Artikel harus berasal dari kegiatan ilmiah yang telah selesai dan memenuhi pedoman PKM-AI tahun pengajuan. Apabila kegiatan masih berupa usulan riset baru, PKM-RE lebih sesuai.

## 18. Hal yang perlu diverifikasi sebelum pelaksanaan

- Unduh file surveilans penyakit asli dan periksa seluruh kolom, periode, satuan, definisi dan jumlah observasi.
- Cari data penduduk per kecamatan pada periode yang sama.
- Lakukan studi literatur untuk memperkuat masalah, novelty dan dasar rekomendasi.
- Tentukan kriteria prioritas sebelum menginterpretasikan hasil.
- Periksa pedoman PKM-AI yang berlaku.

**Catatan:** Dokumen ini adalah rancangan penelitian, bukan artikel hasil riset yang telah selesai. Semua contoh angka, cluster dan skor evaluasi bersifat simulasi. Diagram interaktif pada penjelasan sebelumnya disajikan sebagai diagram Mermaid dan tabel statis agar sesuai dengan format Markdown.
