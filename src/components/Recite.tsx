import { useEffect, useMemo, useRef, useState } from 'react'
import { isMatch, normalize, tokenize } from '../lib/arabic'
import { audioUrl, getChapters, versesByAyah, versesByChapter, versesByPage } from '../lib/quran'
import type { Chapter, Verse } from '../lib/quran'
import { saveSession } from '../lib/progress'
import { speechSupported, useSpeech } from '../lib/useSpeech'

type Scope = 'ayat' | 'page' | 'surah'

interface Slot {
  key: string
  text: string
  norm: string
  last: boolean
}

export default function Recite({ onSaved }: { onSaved: () => void }) {
  const [chapters, setChapters] = useState<Chapter[]>([])
  const [scope, setScope] = useState<Scope>('ayat')
  const [surah, setSurah] = useState(1)
  const [ayah, setAyah] = useState(1)
  const [pageNo, setPageNo] = useState(1)
  const [verses, setVerses] = useState<Verse[]>([])
  const [loadErr, setLoadErr] = useState('')
  const [ptr, setPtr] = useState(0)
  const [errorIdx, setErrorIdx] = useState<number | null>(null)
  const [hintIdx, setHintIdx] = useState<number | null>(null)
  const [done, setDone] = useState(false)
  const [accuracy, setAccuracy] = useState(1)

  const ptrRef = useRef(0)
  const consumed = useRef(0)
  const wrong = useRef(new Set<number>())
  const assisted = useRef(new Set<number>())
  const audio = useRef<HTMLAudioElement | null>(null)

  useEffect(() => {
    getChapters().then(setChapters).catch((e) => setLoadErr(e.message))
  }, [])

  const slots: Slot[] = useMemo(
    () =>
      verses.flatMap((v) =>
        v.words.map((w, i) => ({ key: v.key, text: w, norm: normalize(w), last: i === v.words.length - 1 })),
      ),
    [verses],
  )
  const slotsRef = useRef(slots)
  slotsRef.current = slots

  const reset = () => {
    ptrRef.current = 0
    consumed.current = 0
    wrong.current = new Set()
    assisted.current = new Set()
    setPtr(0)
    setErrorIdx(null)
    setHintIdx(null)
    setDone(false)
  }

  const finish = () => {
    const n = slotsRef.current.length
    const bad = new Set([...wrong.current, ...assisted.current]).size
    const acc = n ? (n - bad) / n : 0
    setAccuracy(acc)
    setDone(true)
    stop()
    saveSession({
      date: new Date().toISOString().slice(0, 10),
      scope: scope === 'ayat' ? `${surah}:${ayah}` : scope === 'page' ? `Hal. ${pageNo}` : `Surat ${surah}`,
      accuracy: acc,
    })
    onSaved()
  }

  const advance = () => {
    ptrRef.current++
    setPtr(ptrRef.current)
    setErrorIdx(null)
    setHintIdx(null)
    if (ptrRef.current >= slotsRef.current.length) finish()
  }

  const onTranscript = (text: string, finalPart: boolean) => {
    const tokens = tokenize(text)
    const limit = finalPart ? tokens.length : tokens.length - 1
    for (let i = consumed.current; i < limit; i++) {
      const cur = ptrRef.current
      if (cur >= slotsRef.current.length) break
      if (isMatch(tokens[i], slotsRef.current[cur].norm)) advance()
      else {
        wrong.current.add(cur)
        setErrorIdx(cur)
      }
    }
    consumed.current = Math.max(consumed.current, limit)
  }

  const { listening, error, start, stop } = useSpeech(onTranscript, () => {
    consumed.current = 0
  })

  const load = async () => {
    stop()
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

  const playCurrent = () => {
    const s = slots[ptr]
    if (!s) return
    audio.current?.pause()
    audio.current = new Audio(audioUrl('Alafasy_128kbps', s.key))
    audio.current.play().catch(() => {})
  }

  const showWord = () => {
    if (ptr >= slots.length) return
    assisted.current.add(ptr)
    advance()
  }

  const maxAyah = chapters.find((c) => c.id === surah)?.verses_count ?? 286
  const verseDone = (key: string) => {
    const idx = slots.findLastIndex((s) => s.key === key)
    return idx < ptr
  }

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
      {!speechSupported && <p className="err">Browser tidak mendukung pengenalan suara. Gunakan Chrome di Android.</p>}

      {slots.length > 0 && (
        <>
          <div className="card actions">
            {listening ? (
              <button className="rec on" onClick={stop}>⏹ Berhenti</button>
            ) : (
              <button className="rec" onClick={start} disabled={done || !speechSupported}>🎤 Mulai Membaca</button>
            )}
            <button onClick={playCurrent} disabled={done}>🔊 Dengar</button>
            <button onClick={() => setHintIdx(ptr)} disabled={done}>💡 Petunjuk</button>
            <button onClick={showWord} disabled={done}>👁 Tampilkan kata</button>
            <button onClick={() => { stop(); reset() }}>↺ Ulangi</button>
            <span className="muted">{ptr}/{slots.length} kata</span>
          </div>
          {error && <p className="err">{error}</p>}
          {errorIdx !== null && !done && (
            <p className="err big">✗ Bacaan kurang tepat. Coba ulangi kata yang bertanda merah.</p>
          )}

          <div className="mushaf" dir="rtl" lang="ar">
            {slots.map((s, i) => {
              const shown = i < ptr
              const cls = shown ? 'w ok' : i === errorIdx ? 'w bad' : i === ptr ? 'w cur' : 'w'
              return (
                <span key={i} className="wordwrap">
                  <span className={cls} style={shown ? undefined : { minWidth: `${Math.max(1.5, s.norm.length * 0.7)}ch` }}>
                    {shown ? s.text : i === errorIdx ? '✗' : i === hintIdx ? s.text[0] + '…' : '\u00A0'}
                  </span>
                  {s.last && verseDone(s.key) && <span className="end">﴿{s.key.split(':')[1]}﴾</span>}
                </span>
              )
            })}
          </div>
        </>
      )}

      {done && (
        <div className="card result">
          <h2>{accuracy >= 0.9 ? '⭐⭐⭐ Masya Allah!' : accuracy >= 0.7 ? '⭐⭐ Bagus sekali!' : '⭐ Terus semangat!'}</h2>
          <p>Ketepatan hafalan: {Math.round(accuracy * 100)}%</p>
        </div>
      )}
    </section>
  )
}
