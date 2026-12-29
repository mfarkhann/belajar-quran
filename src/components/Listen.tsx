import { useEffect, useRef, useState } from 'react'
import { AUDIO_FAILED, RECITERS, audioUrl, getChapters, versesByChapter } from '../lib/quran'
import type { Chapter, Verse } from '../lib/quran'
import { setDevice, useStore } from '../lib/store'
import Download from './Download'

export default function Listen() {
  const [chapters, setChapters] = useState<Chapter[]>([])
  const [surah, setSurah] = useState(1)
  const [verses, setVerses] = useState<Verse[]>([])
  const { reciter } = useStore().device // also used by the daily tasks
  const [repeat, setRepeat] = useState(1)
  const [rate, setRate] = useState(1)
  const [playing, setPlaying] = useState<number | null>(null)
  const [err, setErr] = useState('')
  const audio = useRef<HTMLAudioElement | null>(null)
  const state = useRef({ idx: 0, rep: 0, active: false })

  useEffect(() => {
    getChapters().then(setChapters).catch((e) => setErr(e.message))
  }, [])
  useEffect(() => {
    stop()
    versesByChapter(surah).then(setVerses).catch((e) => setErr(e.message))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [surah])
  useEffect(() => {
    if (audio.current) audio.current.playbackRate = rate
  }, [rate])
  useEffect(() => stop, [])

  const stop = () => {
    state.current.active = false
    audio.current?.pause()
    setPlaying(null)
  }

  const playIdx = (idx: number, rep = 0) => {
    const v = verses[idx]
    if (!v) return stop()
    state.current = { idx, rep, active: true }
    audio.current?.pause()
    const a = new Audio(audioUrl(reciter, v.key))
    a.playbackRate = rate
    a.onended = () => {
      if (!state.current.active) return
      if (state.current.rep + 1 < repeat) playIdx(idx, state.current.rep + 1)
      else playIdx(idx + 1)
    }
    a.onerror = () => {
      setErr(AUDIO_FAILED)
      stop()
    }
    audio.current = a
    setPlaying(idx)
    document.getElementById(`v-${idx}`)?.scrollIntoView({ block: 'center', behavior: 'smooth' })
    a.play().catch(() => stop())
  }

  return (
    <section>
      <div className="card controls">
        <label>
          Surat
          <select value={surah} onChange={(e) => setSurah(+e.target.value)}>
            {chapters.map((c) => (
              <option key={c.id} value={c.id}>{c.id}. {c.name_simple} — {c.name_arabic}</option>
            ))}
          </select>
        </label>
        <label>
          Qari
          <select value={reciter} onChange={(e) => setDevice({ reciter: e.target.value })}>
            {RECITERS.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
          </select>
        </label>
        <label>
          Ulang per ayat
          <select value={repeat} onChange={(e) => setRepeat(+e.target.value)}>
            {[1, 2, 3, 5, 10].map((n) => <option key={n} value={n}>{n}×</option>)}
          </select>
        </label>
        <label>
          Kecepatan
          <select value={rate} onChange={(e) => setRate(+e.target.value)}>
            {[0.75, 1, 1.25].map((n) => <option key={n} value={n}>{n}×</option>)}
          </select>
        </label>
        <div className="actions">
          <button className="primary" onClick={() => playIdx(playing ?? 0)}>▶ Putar</button>
          <button onClick={stop}>⏹ Stop</button>
        </div>
      </div>
      <Download
        reciter={reciter}
        name={RECITERS.find((r) => r.id === reciter)?.name ?? reciter}
        surah={surah}
        surahName={chapters.find((c) => c.id === surah)?.name_simple ?? `Surat ${surah}`}
      />
      {err && <p className="err">{err}</p>}
      <div className="mushaf" dir="rtl" lang="ar">
        {verses.map((v, i) => (
          <span key={v.key} id={`v-${i}`} className={`verse ${playing === i ? 'playing' : ''}`} onClick={() => playIdx(i)}>
            {v.words.join(' ')} <span className="end">﴿{v.key.split(':')[1]}﴾</span>{' '}
          </span>
        ))}
      </div>
    </section>
  )
}
