import { useEffect, useState } from 'react'
import { JUZ30 } from '../lib/audio'
import { AYAT } from '../lib/daily'
import type { Kid, Plan } from '../lib/daily'
import { getChapters } from '../lib/quran'
import type { Chapter } from '../lib/quran'
import { change, useStore } from '../lib/store'
import Family from './Family'

function PlanCard({ kid, chapters }: { kid: Kid; chapters: Chapter[] }) {
  const set = (p: Partial<Plan>) => change((k) => ({ plan: { ...k.plan, ...p, t: Date.now() } }))
  const { plan } = kid
  const toggle = (s: number) => set({ known: plan.known.includes(s) ? plan.known.filter((x) => x !== s) : [...plan.known, s] })
  const all30 = JUZ30.every((s) => plan.known.includes(s))
  const name = (s: number) => chapters.find((c) => c.id === s)?.name_simple ?? `Surat ${s}`
  return (
    <div className="card">
      <h2>Rencana hafalan</h2>
      <div className="controls">
        <label>
          Surat yang sedang dihafal
          <select value={plan.surah} onChange={(e) => set({ surah: +e.target.value })}>
            {AYAT.map((_, i) => <option key={i} value={i + 1}>{i + 1}. {name(i + 1)}</option>)}
          </select>
        </label>
        <label>
          Ayat baru per hari
          <select value={plan.fresh} onChange={(e) => set({ fresh: +e.target.value })}>
            {[1, 2, 3, 5, 7, 10].map((n) => <option key={n}>{n}</option>)}
          </select>
        </label>
        <label>
          Murojaah per hari
          <select value={plan.review} onChange={(e) => set({ review: +e.target.value })}>
            {[5, 10, 15, 20, 30].map((n) => <option key={n} value={n}>{n} ayat</option>)}
          </select>
        </label>
      </div>
      <p className="muted">Murojaah memakai surat utuh. Surat yang lebih panjang dari jumlah di atas tetap diberikan utuh; surat pendek digabung sampai jumlah itu. Surat di atas 60 ayat dibagi per hari.</p>
      <p className="muted">Setelah surat ini selesai: di juz 30 lanjut ke surat sebelumnya, di juz lain ke surat sesudahnya. Perubahan berlaku hari ini bila tugasnya belum dimulai.</p>
      <details>
        <summary>Surat yang sudah hafal ({plan.known.length})</summary>
        <p>
          <button className="small" onClick={() => set({ known: all30 ? plan.known.filter((s) => s < 78) : [...new Set([...plan.known, ...JUZ30])] })}>
            {all30 ? 'Hapus juz 30' : 'Pilih semua juz 30'}
          </button>
        </p>
        <div className="picks">
          {[...AYAT.keys()].map((i) => 114 - i).map((s) => (
            <button key={s} className={`small ${plan.known.includes(s) ? 'on' : ''}`} aria-pressed={plan.known.includes(s)} onClick={() => toggle(s)}>{s}. {name(s)}</button>
          ))}
        </div>
      </details>
    </div>
  )
}

/** The plan, and whose phone this is. How it goes is in Achievements. */
export default function Settings() {
  const { kid, device } = useStore()
  const [chapters, setChapters] = useState<Chapter[]>([])
  useEffect(() => {
    getChapters().then(setChapters).catch(() => {})
  }, [])
  // On the parent's own phone there is no plan to change before it is connected.
  const empty = device.role === 'parent' && !device.kidId
  return (
    <section>
      {!empty && <PlanCard kid={kid} chapters={chapters} />}
      <Family />
    </section>
  )
}
