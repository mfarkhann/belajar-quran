import { useEffect, useState } from 'react'
import { AYAT, dateKey, learned, streak } from '../lib/daily'
import { earlierDays } from '../lib/progress'
import { getChapters } from '../lib/quran'
import type { Chapter } from '../lib/quran'
import { useStore } from '../lib/store'
import { RULES } from '../lib/tajwid'
import MarkedAyat from './MarkedAyat'
import { EightWeeks, PointStats, WeekChart } from './Weeks'

/** The child's own view of how it goes. */
export default function Achievements() {
  const { kid } = useStore()
  const [chapters, setChapters] = useState<Chapter[]>([])
  useEffect(() => {
    getChapters().then(setChapters).catch(() => {}) // surah numbers show instead
  }, [])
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
        <h2>🏅 Prestasiku</h2>
        <PointStats kid={kid} />
        <h3>Minggu ini</h3>
        <WeekChart kid={kid} />
        <h3>8 minggu terakhir</h3>
        <EightWeeks kid={kid} />
      </div>
      <div className="card">
        <h2>Hafalanku</h2>
        <div className="stat-row">
          <div><b>🔥 {streak(kid, dateKey(), earlierDays())}</b><span>hari berturut-turut</span></div>
          <div><b>📖 {whole}</b><span>surat hafal</span></div>
          <div><b>{known.size.toLocaleString('id-ID')}</b><span>ayat hafal</span></div>
        </div>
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
      </div>
      <div className="card">
        <h2>Tajwidku</h2>
        <p><b>{rules.size} dari {all.length}</b> materi sudah dibaca.</p>
        <progress max={all.length} value={rules.size} aria-label="Materi tajwid" />
        {rules.size > 0 && (
          <details>
            <summary>Lihat materinya</summary>
            {all.filter((r) => rules.has(r)).map((r) => <p key={r}>✓ <b>{RULES[r].name}.</b> {RULES[r].how}</p>)}
          </details>
        )}
      </div>
      <MarkedAyat kid={kid} chapters={chapters} title="Ayat untuk dilatih lagi" note="Tanda dibuat otomatis dan bisa keliru. Dengarkan ayatnya, lalu baca lagi, atau minta orang tua menyimak." />
    </section>
  )
}
