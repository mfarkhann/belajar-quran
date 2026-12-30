import { useEffect } from 'react'
import { VERSIONS, markSeen } from '../lib/versions'
import type { Feature } from '../lib/versions'

const GROUPS = [['new', 'Baru'], ['changed', 'Diperbarui'], ['fixed', 'Diperbaiki']] as const

const Features = ({ list }: { list: Feature[] }) => (
  <ul>
    {list.map((f) => (
      <li key={f.name}><b>{f.name}:</b> {f.text}{f.items && <Features list={f.items} />}</li>
    ))}
  </ul>
)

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
        <p className="muted">Tanda bacaan dibuat otomatis dan bisa keliru. Aplikasi ini tidak menggantikan guru.</p>
      </section>
      <section className="card privacy">
        <h2>Riwayat versi</h2>
        {VERSIONS.map((v, i) => (
          <details key={v.version} open={i === 0 || !!v.features}>
            <summary>Versi {v.version}{v.title && `: ${v.title}`} · {v.date}</summary>
            {v.features && <><h3>Fitur utama</h3><Features list={v.features} /></>}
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
