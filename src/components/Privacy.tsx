import { useEffect, useRef, useState } from 'react'
import { errorText, getClient } from '../lib/tajweed'

/** The SDK's own switch: stop sharing, see what was shared, delete it. */
function SharingSettings() {
  const host = useRef<HTMLDivElement | null>(null)
  const [error, setError] = useState('')
  useEffect(() => {
    let live = true
    const box = host.current
    getClient()
      .then((client) => {
        if (!live || !box) return
        const el = document.createElement('quranlab-sharing-settings')
        Object.assign(el, { client })
        box.replaceChildren(el)
      })
      .catch((e) => live && setError(errorText(e)))
    return () => {
      live = false
      box?.replaceChildren()
    }
  }, [])
  return (
    <>
      <div ref={host} />
      {error && <p className="err">{error}</p>}
    </>
  )
}

export default function Privacy() {
  return (
    <section className="card privacy">
      <h2>Kebijakan Privasi</h2>
      <p className="muted">Hafalan Al-Qur'an · berlaku sejak 29 Desember 2026</p>
      <p>
        Hafalan Al-Qur'an tidak memakai akun. Nama panggilan hanya diminta bila Anda menyambungkan HP dengan kode keluarga.
        Bacaan Anda diperiksa di perangkat Anda sendiri. Rekaman hanya keluar dari perangkat bila Anda menyetujuinya.
      </p>

      <h3>Mikrofon dan bacaan</h3>
      <p>
        Mikrofon hanya dipakai setelah Anda menekan tombol baca, dan ditutup saat bacaan selesai. Suara diolah di perangkat oleh TajweedFormer dari
        Quran Lab. Aplikasi ini tidak menyimpan rekaman, dan pengembangnya tidak menerimanya.
      </p>

      <h3>Berbagi rekaman dengan Quran Lab (pilihan Anda)</h3>
      <p>
        Setelah beberapa kali latihan, TajweedFormer dapat menanyakan apakah Anda mau membagikan rekaman bacaan untuk
        memperbaiki model bacaan Al-Qur’an Quran Lab yang gratis. Anda boleh menolak, dan aplikasi tetap berfungsi
        penuh. Tidak ada rekaman yang dikirim sebelum Anda setuju.
      </p>
      <p>
        Bila Anda setuju, yang dikirim adalah suara bacaan dan keterangan teknis, seperti jenis mikrofon, jenis
        perangkat, dan tanggal, dengan kode acak tanpa nama. Quran Lab juga mencatat negara asal sambungan. Rekaman
        disimpan di Uni Eropa. Menurut Quran Lab, rekaman tidak dijual. Pengembang aplikasi ini hanya dapat melihat
        jumlah, bukan rekamannya.
      </p>
      <p>Anda dapat berhenti berbagi atau menghapus yang sudah dibagikan kapan saja di sini:</p>
      <SharingSettings />
      <p>
        Bila perangkat hilang, gunakan kode pemulihan di{' '}
        <a href="https://sdk.quranlab.ai/delete">sdk.quranlab.ai/delete</a>.
      </p>

      <h3>Data yang selalu dikirim ke Quran Lab</h3>
      <p>
        Agar model dapat dipakai, TajweedFormer mengirim hitungan pemakaian per hari (misalnya jumlah sesi, ayat yang
        dibaca, dan jam latihan), laporan kesalahan, jenis perangkat dan peramban, serta kunci teknis untuk pemasangan
        ini. Hitungan dan laporan itu tidak memuat suara, teks bacaan, atau nama. Pemeriksaan bot dari Cloudflare
        juga dapat berjalan tanpa terlihat. Rinciannya ada di{' '}
        <a href="https://sdk.quranlab.ai/privacy">halaman privasi Quran Lab</a>.
      </p>

      <h3>Data di perangkat Anda</h3>
      <p>
        Tugas harian, poin, hasil kuis, kemajuan hafalan, model, teks ayat, dan suara qari yang diputar atau diunduh
        disimpan di peramban Anda, supaya aplikasi bisa dipakai tanpa internet. Hapus data situs ini di pengaturan
        peramban untuk menghilangkannya.
      </p>

      <h3>Kode keluarga (pilihan Anda)</h3>
      <p>
        Bila Anda memasukkan kode keluarga, data berikut dikirim ke Firebase milik Google supaya HP orang tua dapat
        melihatnya: nama panggilan anak, rencana hafalan, tugas dan poin per hari, hasil kuis, serta berapa kali tiap
        ayat dibaca dan ditandai. Rekaman suara tidak dikirim. Kode keluarganya sendiri juga tidak dikirim, hanya
        alamat acak yang dihitung darinya. Siapa pun yang mengetahui kode keluarga dapat membuka data ini, jadi pilih
        kode yang sulit ditebak dan jangan dibagikan.
      </p>
      <p>
        Tombol Putuskan menghentikan pengiriman dari HP itu, tetapi data yang sudah terkirim tetap tersimpan. Untuk
        menghapusnya, hubungi pengembang aplikasi.
      </p>

      <h3>Layanan lain</h3>
      <p>
        Teks ayat diambil dari quran.com, suara qari dari everyayah.com, dan situs ini berada di GitHub Pages. Seperti
        situs lain, layanan tersebut dapat melihat alamat IP Anda saat aplikasi mengambil data.
      </p>

      <h3>Anak-anak</h3>
      <p>Bila yang memakai aplikasi masih anak-anak, orang tua atau wali sebaiknya mendampingi dan memutuskan soal berbagi rekaman.</p>

      <h3>Pertanyaan</h3>
      <p>
        Kirim pertanyaan melalui{' '}
        <a href="https://github.com/mfarkhann/belajar-quran/issues">halaman GitHub aplikasi ini</a>. Halaman itu
        terbuka untuk umum, jadi jangan menulis data pribadi di sana.
      </p>
    </section>
  )
}
