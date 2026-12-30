import { useEffect, useState } from 'react'
import { AYAT, MAX, dateKey, learned, score, streak, toListen } from '../lib/daily'
import type { Kid, Step } from '../lib/daily'
import { earlierDays } from '../lib/progress'
import { describe, getChapters } from '../lib/quran'
import type { Chapter } from '../lib/quran'
import { change, useStore } from '../lib/store'
import { RULES } from '../lib/tajwid'
import MarkedAyat from './MarkedAyat'
import { EightWeeks, PointStats, WeekChart } from './Weeks'

const LABEL: Record<Step, string> = { listen: 'Mendengarkan', fresh: 'Hafalan baru', review: 'Murojaah', next: 'Sambung ayat', tajwid: 'Kuis tajwid' }

function TodayTasks({ kid, chapters }: { kid: Kid; chapters: Chapter[] }) {
  const today = dateKey()
  const day = kid.days[today]
  const s = score(day)
  const t = day?.tasks
  const about: Partial<Record<Step, string>> = t
    ? { listen: describe(toListen(t), chapters), fresh: describe(t.fresh, chapters), review: describe(t.review, chapters) }
    : {}
  return (
    <div className="card">
      <h2>Tugas hari ini</h2>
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

/** How it goes: the child's own view and, with more detail, the parent's. */
export default function Achievements() {
  const { kid, device } = useStore()
  const parent = device.role === 'parent'
  const [chapters, setChapters] = useState<Chapter[]>([])
  useEffect(() => {
    getChapters().then(setChapters).catch(() => {}) // surah numbers show instead
  }, [])
  if (parent && !device.kidId) return <p className="card">Belum ada data anak. Buka <b>Pengaturan</b>, lalu hubungkan HP ini dengan kode keluarga.</p>
  const known = learned(kid)
  const counts = new Map<number, number>()
  for (const k of known) counts.set(+k.split(':')[0], (counts.get(+k.split(':')[0]) ?? 0) + 1)
  const surahs = [...counts].sort((a, b) => b[0] - a[0])
  const whole = surahs.filter(([s, n]) => n === AYAT[s - 1]).length
  const rules = new Set(Object.values(kid.days).flatMap((d) => d.tajwid ?? []).filter((r) => RULES[r]))
  const all = Object.keys(RULES)
  return (
    <section>
      <div className="card">
        <h2>🏅 {parent ? `Prestasi ${kid.name || 'anak'}` : 'Prestasiku'}</h2>
        <PointStats kid={kid} />
        <h3>Minggu ini</h3>
        <WeekChart kid={kid} />
        <h3>8 minggu terakhir</h3>
        <EightWeeks kid={kid} />
      </div>
      {parent && <TodayTasks kid={kid} chapters={chapters} />}
      <div className="card">
        <h2>{parent ? 'Hafalan' : 'Hafalanku'}</h2>
        <div className="stat-row">
          <div><b>🔥 {streak(kid, dateKey(), earlierDays())}</b><span>hari berturut-turut</span></div>
          <div><b>📖 {whole}</b><span>surat hafal</span></div>
          <div><b>{known.size.toLocaleString('id-ID')}</b><span>ayat hafal</span></div>
        </div>
        {!parent && (
          <details>
            <summary>Lihat per surat ({surahs.length})</summary>
            <div className="weeks">
              {surahs.map(([s, n]) => (
                <div key={s}>
                  <span>{chapters.find((c) => c.id === s)?.name_simple ?? `Surat ${s}`}{kid.surahs[s]?.grade === 'ok' && ' ⭐'}</span>
                  <div className="bar"><i style={{ width: `${(100 * n) / AYAT[s - 1]}%` }} /></div>
                  <small>{n}/{AYAT[s - 1]}</small>
                </div>
              ))}
            </div>
            {surahs.some(([s]) => kid.surahs[s]?.grade === 'ok') && <p className="muted">⭐ Sudah disimak orang tua dan lancar.</p>}
          </details>
        )}
      </div>
      <div className="card">
        <h2>{parent ? 'Tajwid' : 'Tajwidku'}</h2>
        <p><b>{rules.size} dari {all.length}</b> materi sudah dibaca.</p>
        <progress max={all.length} value={rules.size} aria-label="Materi tajwid" />
        {rules.size > 0 && (
          <details>
            <summary>Lihat materinya</summary>
            {all.filter((r) => rules.has(r)).map((r) => <p key={r}>✓ <b>{RULES[r].name}.</b> {RULES[r].how}</p>)}
          </details>
        )}
      </div>
      {parent && <Surahs kid={kid} chapters={chapters} />}
      <MarkedAyat
        kid={kid}
        chapters={chapters}
        title={parent ? 'Ayat yang sering ditandai' : 'Ayat untuk dilatih lagi'}
        note={parent
          ? 'Tanda dibuat otomatis dan bisa keliru, terutama pada suara anak. Minta anak membacanya lagi dan simak langsung.'
          : 'Tanda dibuat otomatis dan bisa keliru. Dengarkan ayatnya, lalu baca lagi, atau minta orang tua menyimak.'}
      />
    </section>
  )
}
