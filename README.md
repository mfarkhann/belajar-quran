# 🌙 Hafalan Al-Qur'an

Aplikasi web untuk membantu anak menghafal dan menjaga hafalan Al-Qur’an sedikit demi sedikit setiap hari, dengan orang tua yang ikut memantau.

**Buka aplikasinya: https://mfarkhann.github.io/belajar-quran/**

Gratis, tanpa akun, dan bisa dipasang di HP seperti aplikasi biasa.

> Tanda bacaan dibuat otomatis dan bisa keliru, terutama pada suara anak. Aplikasi ini teman latihan, bukan pengganti guru.

## Fitur

- **Tugas harian dan poin.** Setiap hari anak mendapat daftar tugas yang disusun dari rencana hafalannya.
- **Pemeriksaan bacaan.** Anak membaca dari hafalan tanpa melihat teks. Kata demi kata terbuka mengikuti suaranya, dan beberapa ayat bisa dibaca sekaligus. Setelah selesai, bagian yang perlu dicek diberi tanda.
- **Murojaah surat utuh.** Surat yang paling lama tidak diulang muncul lebih dulu. Surat pendek digabung sampai jumlah ayat harian; surat di atas 60 ayat dibagi per hari.
- **Sambung ayat.** Aplikasi menampilkan ayat acak dari hafalan anak, lalu anak membaca ayat sesudahnya. Nama surat dan nomor ayat disembunyikan dan bisa dibuka sebagai petunjuk.
- **Tajwid.** Materi singkat dengan contoh dan suara, lalu kuis 10 soal. Contohnya diambil dari ayat yang sudah dibaca anak.
- **Dengar qari.** Pilih dari surat apa sampai surat apa, lalu diputar berurutan. Ada lima pilihan qari. Suaranya bisa diunduh per surat, juz 30, atau seluruh Al-Qur’an.
- **Prestasiku.** Anak melihat poin per minggu, hafalan, materi tajwid, dan ayat yang perlu dilatih lagi.
- **Prestasi anak.** Di HP orang tua, menu ini menampilkan kemajuan anak: tugas hari ini, poin 8 minggu terakhir, kemajuan tiap surat, dan ayat yang sering ditandai.
- **Pengaturan.** Tempat mengatur rencana hafalan dan menyambungkan HP dengan kode keluarga.
- **Tanpa internet.** Setelah disiapkan sekali, latihan bisa dilakukan tanpa sambungan.

## Poin harian

| Tugas | Poin |
|---|---|
| 🎧 Mendengarkan ayat hari ini | 30 |
| 🎤 Hafalan baru | 60 |
| 🔁 Murojaah | 50 |
| 🧩 Sambung ayat | 50 |
| 🎨 Tajwid | 40 |
| Bonus bila semua selesai | 30 |
| **Sehari penuh** | **260** |
| Latihan tambahan | sampai 40 |

Tanda pada bacaan tidak mengurangi poin. Pada sambung ayat, membuka surat dan nomor ayat mengurangi 2 poin, dan menampilkan kata mengurangi 5 poin.

## Materi tajwid

Ada 14 materi, dari ghunnah sampai mad lazim, yang diberikan bertahap:

- paling banyak 2 materi baru sehari;
- setelah 6 materi dibaca, 1 materi baru sehari;
- materi yang belum dibaca muncul lagi besok, dan materi baru menunggu sampai materi itu dibaca;
- bila tidak ada materi baru untuk ayat yang sudah dibaca, materi yang paling lama diulang.

Contoh dan soal mencakup Al-Fatihah dan juz 30.

## Cara mulai

1. Buka aplikasi di HP anak, lalu pilih **Tambahkan ke layar utama** di menu peramban.
2. Buka **Pengaturan**, pilih surat yang sedang dihafal, dan tandai surat yang sudah hafal.
3. Biarkan aplikasi terbuka dengan internet sampai muncul tulisan **Bisa dipakai tanpa internet**. Model bacaannya sekitar 56 MB.
4. Bila ingin memantau dari HP lain, masukkan kode keluarga yang sama di kedua HP. Pilih kode yang sulit ditebak.

## Privasi

Bacaan diperiksa di perangkat, dan rekaman tidak dikirim tanpa persetujuan. Data kemajuan disimpan di perangkat, dan baru dikirim ke HP orang tua bila kode keluarga dipakai. Selengkapnya ada di [kebijakan privasi](https://mfarkhann.github.io/belajar-quran/#privasi).

## Untuk pengembang

Dibuat dengan React, TypeScript, dan Vite sebagai PWA. Perlu Node.js 22.

```bash
npm install
npm run dev      # menjalankan di komputer
npm test         # tes
npm run lint
npm run build
```

- Pemeriksaan bacaan memerlukan kunci Quran Lab di `.env.development.local` dengan nama `VITE_QURANLAB_KEY`. Berkas ini tidak masuk ke Git.
- Aturan Firestore untuk sinkronisasi ada di `firestore.rules`.
- Setiap perubahan di `main` langsung diterbitkan ke GitHub Pages.
- Versi baru dicatat di `src/data/versions.json`, `package.json`, dan riwayat di bawah ini. Tes memastikan ketiganya sama.

## Sumber

- Pemeriksaan bacaan: [TajweedFormer dari Quran Lab](https://sdk.quranlab.ai)
- Teks ayat: [quran.com](https://quran.com) dan [Tanzil Project](https://tanzil.net)
- Suara qari: [everyayah.com](https://everyayah.com)
- Penanda tajwid: [quran-tajweed](https://github.com/cpfair/quran-tajweed) oleh Collin Fair, CC BY 4.0
- Huruf Arab: Amiri Quran

## Riwayat versi

### 1.1.1 (30 Desember 2026)

**Diperbarui**

- **Dengar:** bisa dijeda dan dilanjutkan dari layar kunci.

**Diperbaiki**

- **Dengar:** suara tetap berputar saat layar HP mati.

### 1.1.0 (30 Desember 2026)

**Baru**

- **Prestasiku:** anak bisa melihat poin, hafalan, materi tajwid, dan ayat yang perlu dilatih lagi.
- **Hari ini:** ada total poin minggu ini, dibandingkan dengan minggu lalu.
- **Prestasi anak:** di HP orang tua, ada tugas hari ini, poin 8 minggu terakhir, dan perkembangan hafalan anak.
- **Dengar:** pilih dari surat apa sampai surat apa, lalu diputar berurutan. Bisa dijeda dan dilanjutkan.

**Diperbarui**

- **Pengaturan:** nama baru untuk menu Orang tua, sekarang hanya berisi pengaturan.
- **Hafalan:** pilihan per surat sekarang paling depan dan jadi pilihan awal.

### 1.0.0 (30 Desember 2026): versi pertama

- **Hari ini:** tugas harian anak. Selesai semua dapat 260 poin, atau sampai 300 dengan latihan tambahan.
  - **Dengar:** dengarkan ayat hari ini.
  - **Hafalan baru:** baca ayat yang baru dihafal.
  - **Murojaah:** ulangi surat secara utuh. Surat yang lebih dari 60 ayat dibagi per hari.
  - **Sambung ayat:** lanjutkan ayat dari hafalan. Petunjuk surat dan ayat mengurangi sedikit poin.
  - **Tajwid:** materi dan contoh bersuara, lalu kuis dari ayat yang sudah dibaca. Materi baru paling banyak 2 per hari, lalu 1 per hari setelah 6 materi dibaca. Materi yang belum dibaca muncul lagi besok.
- **Dengar:** putar surat apa saja dengan qari pilihan. Ulangan per ayat dan kecepatannya bisa diatur, dan suaranya bisa diunduh.
- **Hafalan:** latihan bebas per ayat, halaman, atau surat. Teks tersembunyi dan terbuka saat dibaca, lalu kata yang perlu dicek ditandai di akhir. Ada petunjuk kalau lupa.
- **Orang tua:** atur rencana hafalan dan pantau perkembangan anak dari HP lain dengan kode keluarga.
- **Tanpa internet:** membaca dan memeriksa bacaan tetap bisa setelah aplikasi siap.
- **Tentang:** riwayat versi, dengan pemberitahuan saat ada versi baru.
