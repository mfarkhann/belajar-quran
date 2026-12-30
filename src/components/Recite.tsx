import { useEffect, useState } from 'react'
import { getChapters, versesByAyah, versesByChapter, versesByPage } from '../lib/quran'
import type { Chapter, Verse } from '../lib/quran'
import Reciter from './Reciter'

type Scope = 'ayat' | 'page' | 'surah'

/** Free practice: any ayat, page or surah. */
export default function Recite() {
  const [chapters, setChapters] = useState<Chapter[]>([])
  const [scope, setScope] = useState<Scope>('surah')
  const [surah, setSurah] = useState(1)
  const [ayah, setAyah] = useState(1)
  const [to, setTo] = useState(1)
  const [pageNo, setPageNo] = useState(1)
  const [verses, setVerses] = useState<Verse[]>([])
  const [round, setRound] = useState(0) // starts the recitation over
  const [loadErr, setLoadErr] = useState('')

  useEffect(() => {
    getChapters().then(setChapters).catch((e) => setLoadErr(e.message))
  }, [])

  const load = async () => {
    setLoadErr('')
    setVerses([])
    try {
      setVerses(
        scope === 'ayat'
          ? await versesByAyah(surah, ayah, Math.max(ayah, to))
          : scope === 'page'
            ? await versesByPage(pageNo)
            : await versesByChapter(surah),
      )
      setRound((n) => n + 1)
    } catch (e) {
      setLoadErr((e as Error).message)
    }
  }

  const maxAyah = chapters.find((c) => c.id === surah)?.verses_count ?? 286

  return (
    <section>
      <div className="card controls">
        <div className="tabs">
          {(['surah', 'ayat', 'page'] as Scope[]).map((s) => (
            <button key={s} className={scope === s ? 'on' : ''} onClick={() => setScope(s)}>
              {s === 'ayat' ? 'Per Ayat' : s === 'page' ? 'Per Halaman' : 'Per Surat'}
            </button>
          ))}
        </div>
        {scope !== 'page' && (
          <label>
            Surat
            <select
              value={surah}
              onChange={(e) => {
                setSurah(+e.target.value)
                setAyah(1)
                setTo(1)
              }}
            >
              {chapters.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.id}. {c.name_simple} — {c.name_arabic}
                </option>
              ))}
            </select>
          </label>
        )}
        {scope === 'ayat' && (
          <>
            <label>
              Dari ayat
              <input type="number" min={1} max={maxAyah} value={ayah} onChange={(e) => {
                const n = Math.min(maxAyah, Math.max(1, +e.target.value || 1))
                setAyah(n)
                setTo((t) => Math.max(t, n))
              }} />
            </label>
            <label>
              Sampai ayat
              <input type="number" min={ayah} max={maxAyah} value={to} onChange={(e) => setTo(Math.min(maxAyah, Math.max(1, +e.target.value || 1)))} onBlur={() => setTo((t) => Math.max(t, ayah))} />
            </label>
          </>
        )}
        {scope === 'page' && (
          <label>
            Halaman (1–604)
            <input type="number" min={1} max={604} value={pageNo} onChange={(e) => setPageNo(Math.min(604, Math.max(1, +e.target.value || 1)))} />
          </label>
        )}
        <button className="primary" onClick={load}>Mulai Hafalan</button>
      </div>


      {loadErr && <p className="err">{loadErr}</p>}
      {verses.length > 0 && <Reciter key={round} verses={verses} />}
    </section>
  )
}
