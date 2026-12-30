import { useEffect, useState } from 'react'
import { JUZ30 } from '../lib/audio'
import { AYAT, MAX, dateKey, learned, score, streak, toListen } from '../lib/daily'
import type { Kid, Plan, Step } from '../lib/daily'
import { earlierDays } from '../lib/progress'
import { describe, getChapters } from '../lib/quran'
import type { Chapter } from '../lib/quran'
import { change, useStore } from '../lib/store'
import Family from './Family'
import MarkedAyat from './MarkedAyat'
import { EightWeeks, PointStats, WeekChart } from './Weeks'

const LABEL: Record<Step, string> = { listen: 'Mendengarkan', fresh: 'Hafalan baru', review: 'Murojaah', next: 'Sambung ayat', tajwid: 'Kuis tajwid' }

function TodayCard({ kid, chapters }: { kid: Kid; chapters: Chapter[] }) {
  const today = dateKey()
  const day = kid.days[today]
  const s = score(day)
  const t = day?.tasks
  const about: Partial<Record<Step, string>> = t
    ? { listen: describe(toListen(t), chapters), fresh: describe(t.fresh, chapters), review: describe(t.review, chapters) }
    : {}
  return (
    <div className="card">
      <h2>Kemajuan {kid.name || 'anak'}</h2>
      <PointStats kid={kid} />
      <p>🔥 {streak(kid, today, earlierDays())} hari berturut-turut</p>
      {t ? (
        <table>
          <tbody>
            {(Object.keys(s.steps) as Step[]).map((k) => (
              <tr key={k}>
                <td>{s.steps[k]!.done ? '✅' : '▫️'} {LABEL[k]}{about[k] && <small className="muted"> {about[k]}</small>}</td>
                <td>{s.steps[k]!.points}/{MAX[k]}</td>
              </tr>
            ))}
            <tr><td>Bonus semua selesai</td><td>{s.bonus}/{MAX.bonus}</td></tr>
            <tr><td>Latihan tambahan</td><td>{s.extra}/{MAX.extra}</td></tr>
          </tbody>
        </table>
      ) : (
        <p className="muted">Tugas hari ini belum dibuka.</p>
      )}
      <h3>Poin minggu ini</h3>
      <WeekChart kid={kid} />
      <h3>Poin per minggu, 8 minggu terakhir</h3>
      <EightWeeks kid={kid} />
    </div>
  )
}

function Surahs({ kid, chapters }: { kid: Kid; chapters: Chapter[] }) {
  const known = learned(kid)
  const counts = new Map<number, number>()
  for (const k of known) counts.set(+k.split(':')[0], (counts.get(+k.split(':')[0]) ?? 0) + 1)
  const list = [...counts].sort((a, b) => b[0] - a[0])
  const grade = (s: number, g: 'ok' | 'again') =>
    change((k) => ({ surahs: { ...k.surahs, [s]: { grade: k.surahs[s]?.grade === g ? '' : g, t: Date.now() } } }))
  return (
    <details className="card">
      <summary>Kemajuan per surat ({list.length})</summary>
      <p className="muted">Pilih setelah menyimak sendiri. Surat yang perlu diulang lebih cepat muncul di murojaah.</p>
      <table>
        <tbody>
          {list.map(([s, n]) => {
            const g = kid.surahs[s]?.grade
            return (
              <tr key={s}>
                <td>{chapters.find((c) => c.id === s)?.name_simple ?? s}<small className="muted"> {n === AYAT[s - 1] ? 'hafal' : `${n}/${AYAT[s - 1]} ayat`}</small></td>
                <td className="grades">
                  <button className={`small ${g === 'ok' ? 'on' : ''}`} aria-pressed={g === 'ok'} onClick={() => grade(s, 'ok')}>Lancar</button>{' '}
                  <button className={`small ${g === 'again' ? 'on' : ''}`} aria-pressed={g === 'again'} onClick={() => grade(s, 'again')}>Ulangi</button>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </details>
  )
}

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

export default function Parent() {
  const { kid, device } = useStore()
  const [chapters, setChapters] = useState<Chapter[]>([])
  useEffect(() => {
    getChapters().then(setChapters).catch(() => {})
  }, [])
  // On the parent's own phone there is nothing to show before it is connected.
  const empty = device.role === 'parent' && !device.kidId
  return (
    <section>
      {empty && <Family />}
      {!empty && (
        <>
          <TodayCard kid={kid} chapters={chapters} />
          <PlanCard kid={kid} chapters={chapters} />
          <MarkedAyat kid={kid} chapters={chapters} title="Ayat yang sering ditandai" note="Tanda dibuat otomatis dan bisa keliru, terutama pada suara anak. Minta anak membacanya lagi dan simak langsung." />
          <Surahs kid={kid} chapters={chapters} />
          <Family />
        </>
      )}
    </section>
  )
}
