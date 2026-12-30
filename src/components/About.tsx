import { useEffect } from 'react'
import { VERSIONS, markSeen } from '../lib/versions'

const FEATURES: [string, string][] = [
  ['🏠 Tugas harian dan poin', 'Mendengarkan, hafalan baru, murojaah, sambung ayat, dan tajwid. Sehari penuh bernilai 260 poin, sampai 300 dengan latihan tambahan.'],
  ['🎤 Pemeriksaan bacaan', 'Anak membaca dari hafalan, kata demi kata terbuka mengikuti suaranya, lalu bagian yang perlu dicek diberi tanda.'],
  ['🔁 Murojaah surat utuh', 'Surat yang paling lama tidak diulang muncul lebih dulu.'],
  ['🧩 Sambung ayat', 'Anak melanjutkan ayat acak dari hafalannya. Petunjuk tersedia dengan sedikit pengurangan poin.'],
  ['🎨 Tajwid', 'Materi singkat dengan contoh dari ayat yang sudah dibaca, lalu kuis 10 soal.'],
  ['🎧 Dengar qari', 'Pilih qari, putar per surat, dan unduh untuk didengar tanpa internet.'],
  ['👨‍👩‍👧 Pantauan orang tua', 'Atur rencana hafalan dan lihat kemajuan anak dari HP lain dengan kode keluarga.'],
  ['📴 Tanpa internet', 'Setelah disiapkan sekali, latihan bisa dilakukan tanpa sambungan.'],
]
const GROUPS = [['new', 'Baru'], ['changed', 'Diperbarui'], ['fixed', 'Diperbaiki']] as const

/** What the app is, what it can do, and what changed in each version. Address: /belajar-quran/#tentang */
export default function About() {
  useEffect(markSeen, [])
  return (
    <>
      <section className="card privacy">
        <h2>Tentang Hafalan Quran</h2>
        <p>
          Hafalan Quran membantu anak menghafal dan menjaga hafalan Al-Qur’an sedikit demi sedikit setiap hari, dengan
          orang tua yang ikut memantau. Aplikasi ini gratis dan tidak memakai akun.
        </p>
        <h3>Fitur</h3>
        <ul>{FEATURES.map(([name, text]) => <li key={name}><b>{name}.</b> {text}</li>)}</ul>
        <p className="muted">Tanda bacaan dibuat otomatis dan bisa keliru. Aplikasi ini tidak menggantikan guru.</p>
      </section>
      <section className="card privacy">
        <h2>Riwayat versi</h2>
        {VERSIONS.map((v, i) => (
          <details key={v.version} open={i === 0}>
            <summary>Versi {v.version} · {v.date}</summary>
            {GROUPS.map(([key, title]) => v[key]?.length ? (
              <div key={key}>
                <h3>{title}</h3>
                <ul>{v[key].map((t) => <li key={t}>{t}</li>)}</ul>
              </div>
            ) : null)}
          </details>
        ))}
      </section>
    </>
  )
}
