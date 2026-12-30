import { useEffect, useState } from 'react'
import { JUZ30 } from '../lib/audio'
import { AYAT, MAX, addDays, dateKey, learned, pointsOn, score, streak, toListen } from '../lib/daily'
import type { Kid, Plan, Step } from '../lib/daily'
import { earlierDays } from '../lib/progress'
import { AUDIO_FAILED, audioUrl, describe, getChapters } from '../lib/quran'
import type { Chapter } from '../lib/quran'
import { change, useStore } from '../lib/store'
import Family from './Family'

const LABEL: Record<Step, string> = { listen: 'Mendengarkan', fresh: 'Hafalan baru', review: 'Murojaah', next: 'Sambung ayat', tajwid: 'Kuis tajwid' }
const DAYS = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab']
const weekday = (d: string) => new Date(d + 'T12:00:00').getDay()

function TodayCard({ kid, chapters }: { kid: Kid; chapters: Chapter[] }) {
  const today = dateKey()
  const day = kid.days[today]
  const s = score(day)
  const t = day?.tasks
  const about: Partial<Record<Step, string>> = t
    ? { listen: describe(toListen(t), chapters), fresh: describe(t.fresh, chapters), review: describe(t.review, chapters) }
    : {}
  const week = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6))
  const points = week.map((d) => pointsOn(kid, d))
  const sum = (from: number) => Array.from({ length: 7 }, (_, i) => pointsOn(kid, addDays(today, from - i))).reduce((a, b) => a + b, 0)
  return (
    <div className="card">
      <h2>Kemajuan {kid.name || 'anak'}</h2>
      <p><b>⭐ {s.total} poin hari ini</b> · 🔥 {streak(kid, today, earlierDays())} hari berturut-turut</p>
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
      <h3>7 hari terakhir</h3>
      <div className="week">
        {week.map((d, i) => (
          <div key={d}>
            <small>{points[i] || ''}</small>
            <i style={{ height: `${(80 * points[i]) / 300}px` }} />
            <small>{DAYS[weekday(d)]}</small>
          </div>
        ))}
      </div>
      <p className="muted">{sum(0)} poin dalam 7 hari ini, {sum(-7)} poin dalam 7 hari sebelumnya.</p>
    </div>
  )
}

function Marked({ kid, chapters }: { kid: Kid; chapters: Chapter[] }) {
  const { device } = useStore()
  const [error, setError] = useState('')
  const list = Object.entries(kid.ayat).filter(([, r]) => r.marked).sort((a, b) => b[1].marked - a[1].marked || b[1].t - a[1].t).slice(0, 10)
  return (
    <div className="card">
      <h2>Ayat yang sering ditandai</h2>
      {list.length ? (
        <table>
          <tbody>
            {list.map(([k, r]) => (
              <tr key={k}>
                <td>{describe([k], chapters)}<small className="muted"> ditandai {r.marked} dari {r.times} kali{r.last ? '' : ', terakhir tanpa tanda'}</small></td>
                <td><button className="small" aria-label="Dengar" onClick={() => {
                  const a = new Audio(audioUrl(device.reciter, k))
                  a.onerror = () => setError(AUDIO_FAILED)
                  a.play().catch(() => {})
                }}>🔊</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p className="muted">Belum ada ayat yang ditandai.</p>
      )}
      {error && <p className="err">{error}</p>}
      <p className="muted">Tanda dibuat otomatis dan bisa keliru, terutama pada suara anak. Minta anak membacanya lagi dan simak langsung.</p>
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
          <Marked kid={kid} chapters={chapters} />
          <Surahs kid={kid} chapters={chapters} />
          <Family />
        </>
      )}
    </section>
  )
}
