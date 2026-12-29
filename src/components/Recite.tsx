import { useEffect, useRef, useState } from 'react'
import type { TajweedSession } from '@quran-lab/tajweedformer'
import { HEAD_NAMES } from '../feedback/engine'
import { wordFlags } from '../feedback/words'
import type { WordFlag } from '../feedback/words'
import { audioUrl, getChapters, versesByAyah, versesByChapter, versesByPage } from '../lib/quran'
import type { Chapter, Verse } from '../lib/quran'
import { saveSession } from '../lib/progress'
import { errorText, followedAyah, getModel, judge, takeHeads } from '../lib/tajweed'

type Scope = 'ayat' | 'page' | 'surah'
type Phase = 'idle' | 'opening' | 'listening' | 'reading'

/** What one take of one ayah gave. `flags` is null when the app shows only what was heard. */
interface Take {
  heard: string
  flags: WordFlag[] | null
  note: string
}

export default function Recite({ onSaved }: { onSaved: () => void }) {
  const [chapters, setChapters] = useState<Chapter[]>([])
  const [scope, setScope] = useState<Scope>('ayat')
  const [surah, setSurah] = useState(1)
  const [ayah, setAyah] = useState(1)
  const [pageNo, setPageNo] = useState(1)
  const [verses, setVerses] = useState<Verse[]>([])
  const [loadErr, setLoadErr] = useState('')
  const [idx, setIdx] = useState(0) // the ayah being recited
  const [peek, setPeek] = useState(0) // words of it shown before reciting
  const [hint, setHint] = useState(false)
  const [phase, setPhase] = useState<Phase>('idle')
  const [heard, setHeard] = useState('')
  const [error, setError] = useState('')
  const [takes, setTakes] = useState<Record<string, Take>>({})
  const [clean, setClean] = useState<{ share: number; judged: number } | null>(null)

  const session = useRef<TajweedSession | null>(null)
  const run = useRef(0) // a newer run makes an older one's results stale
  const helped = useRef<Record<string, number>>({})
  const audio = useRef<HTMLAudioElement | null>(null)

  const cancel = () => {
    run.current++
    session.current?.cancel().catch(() => {})
    session.current = null
    audio.current?.pause()
    setPhase('idle')
    setHeard('')
  }

  useEffect(() => {
    getChapters().then(setChapters).catch((e) => setLoadErr(e.message))
  }, [])
  const cancelRef = useRef(cancel)
  useEffect(() => {
    cancelRef.current = cancel
  })
  useEffect(() => () => cancelRef.current(), [])

  const reset = () => {
    cancel()
    helped.current = {}
    setIdx(0)
    setPeek(0)
    setHint(false)
    setError('')
    setTakes({})
    setClean(null)
  }

  const load = async () => {
    reset()
    setLoadErr('')
    setVerses([])
    try {
      setVerses(
        scope === 'ayat'
          ? await versesByAyah(surah, ayah)
          : scope === 'page'
            ? await versesByPage(pageNo)
            : await versesByChapter(surah),
      )
    } catch (e) {
      setLoadErr((e as Error).message)
    }
  }

  const verse: Verse | undefined = verses[idx]
  const take = verse && takes[verse.key]

  const start = async () => {
    if (!verse || phase !== 'idle') return
    const id = ++run.current
    const live = () => run.current === id
    const [s, a] = verse.key.split(':').map(Number)
    audio.current?.pause()
    setError('')
    setHeard('')
    setPhase('opening')
    try {
      const model = await getModel()
      if (!live()) return
      const context = model.defaultContext
      const opened = await model.listen({ context, heads: HEAD_NAMES, endOnSilenceMs: 2500 })
      if (!live()) {
        await opened.cancel()
        return
      }
      session.current = opened
      setPhase('listening')
      for await (const chunk of opened.chunks) if (live()) setHeard(chunk.decoded.text)
      if (!live()) return
      setPhase('reading')
      const heads = await opened.finish()
      session.current = null
      const decoded = heads.decoded()
      const result: Take = { heard: decoded.text, flags: null, note: '' }
      let units: Awaited<ReturnType<NonNullable<typeof model.reference>['units']>> | null = null
      if (model.reference) {
        await model.reference.fetch()
        units = await model.reference.units(s, a)
      }
      if (!model.calibration || !units) result.note = 'Hanya menampilkan yang terdengar: data penilaian model belum tersedia.'
      else if (!followedAyah(decoded.tokens.map((t) => t.id), units.units))
        result.note = 'Rekaman ini belum terbaca sebagai ayat ini dari awal sampai akhir. Coba baca lagi satu ayat penuh.'
      else {
        opened.reportRecited(s, a, a)
        const read = await judge({
          heads: takeHeads(heads),
          calibration: model.calibration.text,
          context,
          units: units.units,
          words: units.words,
        })
        result.flags = wordFlags(read, (u) => model.tokens.name(u))
        if (units.wordCount !== verse.words.length)
          result.note = 'Pembagian kata ayat ini berbeda, jadi letak tandanya tidak ditampilkan di teks.'
      }
      if (!live()) return
      setTakes((t) => ({ ...t, [verse.key]: result }))
    } catch (e) {
      if (live()) setError(errorText(e))
    } finally {
      if (live()) {
        session.current = null
        setPhase('idle')
      }
    }
  }

  const stop = () => {
    setPhase('reading')
    session.current?.finish().catch(() => {}) // ends the chunks; start() goes on from there
  }

  const again = () => {
    if (!verse) return
    setTakes((t) => Object.fromEntries(Object.entries(t).filter(([k]) => k !== verse.key)))
    setPeek(0)
    setHint(false)
    setHeard('')
  }

  const next = () => {
    if (idx + 1 < verses.length) {
      setIdx(idx + 1)
      setPeek(0)
      setHint(false)
      setHeard('')
      return
    }
    let words = 0
    let marked = 0
    let judged = 0
    for (const v of verses) {
      const flags = takes[v.key]?.flags
      if (!flags) continue
      judged++
      words += v.words.length
      marked += Math.min(v.words.length, Math.max(flags.length, helped.current[v.key] ?? 0))
    }
    const share = words ? (words - marked) / words : 0
    setClean({ share, judged })
    if (!judged) return // nothing was judged, so there is no result to keep
    saveSession({
      date: new Date().toISOString().slice(0, 10),
      scope: scope === 'ayat' ? `${surah}:${ayah}` : scope === 'page' ? `Hal. ${pageNo}` : `Surat ${surah}`,
      accuracy: share,
    })
    onSaved()
  }

  const showWord = () => {
    if (!verse || peek >= verse.words.length) return
    helped.current[verse.key] = Math.max(helped.current[verse.key] ?? 0, peek + 1)
    setPeek(peek + 1)
    setHint(false)
  }

  const play = () => {
    if (!verse) return
    audio.current?.pause()
    audio.current = new Audio(audioUrl('Alafasy_128kbps', verse.key))
    audio.current.play().catch(() => {})
  }

  const maxAyah = chapters.find((c) => c.id === surah)?.verses_count ?? 286
  const done = clean !== null
  const busy = phase !== 'idle'

  return (
    <section>
      <div className="card controls">
        <div className="tabs">
          {(['ayat', 'page', 'surah'] as Scope[]).map((s) => (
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
          <label>
            Ayat
            <input type="number" min={1} max={maxAyah} value={ayah} onChange={(e) => setAyah(Math.min(maxAyah, Math.max(1, +e.target.value || 1)))} />
          </label>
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

      {verse && (
        <>
          <div className="card actions">
            {phase === 'listening' ? (
              <button className="rec on" onClick={stop}>⏹ Selesai</button>
            ) : (
              <button className="rec" onClick={start} disabled={busy || done || !!take}>
                {phase === 'opening' ? '⏳ Menyiapkan…' : phase === 'reading' ? '⏳ Memeriksa…' : '🎤 Baca ayat ini'}
              </button>
            )}
            <button onClick={play} disabled={busy || done}>🔊 Dengar</button>
            <button onClick={() => setHint(true)} disabled={busy || done || !!take}>💡 Petunjuk</button>
            <button onClick={showWord} disabled={busy || done || !!take}>👁 Tampilkan kata</button>
            <button onClick={reset}>↺ Ulangi semua</button>
            <span className="muted">Ayat {idx + 1}/{verses.length}</span>
          </div>
          {error && <p className="err">{error}</p>}
          {busy && <p className="heard" dir="rtl" lang="ar">{heard || '…'}</p>}

          <div className="mushaf" dir="rtl" lang="ar">
            {verses.slice(0, idx + 1).map((v, vi) => {
              const t = takes[v.key]
              const shown = vi < idx || !!t
              const flagged = new Set(t && !t.note ? t.flags?.map((f) => f.word) : [])
              return (
                <span key={v.key}>
                  {v.words.map((w, i) => {
                    const open = shown || i < peek
                    const cls = !open ? (i === peek ? 'w cur' : 'w') : flagged.has(i) ? 'w bad' : 'w ok'
                    return (
                      <span key={i} className="wordwrap">
                        <span className={cls} style={open ? undefined : { minWidth: `${Math.max(1.5, w.length * 0.4)}ch` }}>
                          {open ? w : hint && i === peek ? w[0] + '…' : '\u00A0'}
                        </span>
                      </span>
                    )
                  })}
                  {shown && <span className="end">﴿{v.key.split(':')[1]}﴾</span>}
                </span>
              )
            })}
          </div>

          {take && !done && (
            <div className="card">
              <p className="muted">Yang terdengar:</p>
              <p className="heard" dir="rtl" lang="ar">{take.heard || '—'}</p>
              {take.note && <p>{take.note}</p>}
              {take.flags?.length === 0 && <p>Tidak ada bagian yang ditandai.</p>}
              {!!take.flags?.length && (
                <ul className="flags">
                  {take.flags.map((f) => (
                    <li key={f.word}>
                      {!take.note && <b dir="rtl" lang="ar">{verse.words[f.word]}</b>} {f.notes.join('; ')}
                    </li>
                  ))}
                </ul>
              )}
              <p className="muted">Tanda otomatis bisa keliru dan bisa melewatkan kesalahan. Ini tidak menggantikan guru.</p>
              <div className="actions">
                <button onClick={again}>↺ Baca lagi</button>
                <button className="primary" onClick={next}>{idx + 1 < verses.length ? 'Ayat berikutnya' : 'Selesai'}</button>
              </div>
            </div>
          )}
        </>
      )}

      {clean && (
        <div className="card result">
          {clean.judged > 0 && (
            <>
              <h2>{clean.share >= 0.9 ? '⭐⭐⭐ Masya Allah!' : clean.share >= 0.7 ? '⭐⭐ Bagus sekali!' : '⭐ Terus semangat!'}</h2>
              <p>Kata tanpa tanda dan tanpa bantuan: {Math.round(clean.share * 100)}%</p>
            </>
          )}
          <p className="muted">{clean.judged} dari {verses.length} ayat diperiksa</p>
        </div>
      )}
    </section>
  )
}
