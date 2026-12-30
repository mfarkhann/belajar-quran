import { useEffect, useRef, useState } from 'react'
import { AYAT } from '../lib/daily'
import { AUDIO_FAILED, RECITERS, audioUrl, getChapters, versesByChapter } from '../lib/quran'
import type { Chapter, Verse } from '../lib/quran'
import { setDevice, useStore } from '../lib/store'
import Download from './Download'

interface Place {
  surah: number
  ayah: number
}

/** The surahs from one to the other, in the order that was asked: An-Nas to Al-Ikhlas goes back. */
const between = (from: number, to: number) => Array.from({ length: Math.abs(to - from) + 1 }, (_, i) => (to < from ? from - i : from + i))

/** Plays one surah or several in a row; the text follows the surah that is heard. */
export default function Listen() {
  const { reciter } = useStore().device // also used by the daily tasks
  const [chapters, setChapters] = useState<Chapter[]>([])
  const [from, setFrom] = useState(1)
  const [to, setTo] = useState(1)
  const [repeat, setRepeat] = useState(1)
  const [rate, setRate] = useState(1)
  const [place, setPlace] = useState<Place | null>(null) // kept when it is paused
  const [playing, setPlaying] = useState(false)
  const [verses, setVerses] = useState<Verse[]>([])
  const [err, setErr] = useState('')
  const audio = useRef<HTMLAudioElement | null>(null)
  // What the player needs when an ayah ends, also when it was changed while it played.
  const now = useRef({ to, repeat, rate, reciter })
  useEffect(() => {
    Object.assign(now.current, { to, repeat, rate, reciter })
  }, [to, repeat, rate, reciter])

  const surah = place?.surah ?? from
  useEffect(() => {
    getChapters().then(setChapters).catch((e) => setErr(e.message))
  }, [])
  useEffect(() => {
    let live = true
    versesByChapter(surah).then((v) => live && setVerses(v)).catch((e) => live && setErr(e.message))
    return () => {
      live = false
    }
  }, [surah])
  useEffect(() => {
    if (playing && place) document.getElementById(`v-${place.surah}-${place.ayah}`)?.scrollIntoView({ block: 'center', behavior: 'smooth' })
  }, [place, playing, verses])

  const pause = () => {
    audio.current?.pause()
    setPlaying(false)
  }
  const play = (at: Place, rep = 0) => {
    // One player for all ayat: a phone lets it go on with the screen off, where a new one might not start.
    const a = audio.current ?? new Audio()
    audio.current = a
    a.onended = () => {
      const { to: last, repeat: times } = now.current
      if (rep + 1 < times) play(at, rep + 1)
      else if (at.ayah < AYAT[at.surah - 1]) play({ surah: at.surah, ayah: at.ayah + 1 })
      else if (at.surah !== last) play({ surah: at.surah + (last < at.surah ? -1 : 1), ayah: 1 })
      else {
        setPlaying(false)
        setPlace(null)
      }
    }
    a.onerror = () => {
      setErr(AUDIO_FAILED)
      pause()
    }
    a.src = audioUrl(now.current.reciter, `${at.surah}:${at.ayah}`)
    a.defaultPlaybackRate = now.current.rate
    a.playbackRate = now.current.rate
    setErr('')
    setPlace(at)
    setPlaying(true)
    a.play().catch((e) => e.name === 'NotAllowedError' && pause()) // a newer ayah or a pause also ends it, which is fine
  }
  useEffect(() => () => audio.current?.pause(), []) // leaving this screen
  const choose = (first: number, last: number) => {
    pause()
    setPlace(null)
    setFrom(first)
    setTo(last)
  }

  const name = (s: number) => chapters.find((c) => c.id === s)?.name_simple ?? `Surat ${s}`
  const list = between(from, to)
  const options = chapters.map((c) => <option key={c.id} value={c.id}>{c.id}. {c.name_simple} — {c.name_arabic}</option>)
  return (
    <section>
      <div className="card controls">
        <label>
          Dari surat
          <select value={from} onChange={(e) => choose(+e.target.value, from === to ? +e.target.value : to)}>{options}</select>
        </label>
        <label>
          Sampai surat
          <select value={to} onChange={(e) => choose(from, +e.target.value)}>{options}</select>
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
          <select value={rate} onChange={(e) => {
            setRate(+e.target.value)
            if (audio.current) audio.current.playbackRate = +e.target.value
          }}>
            {[0.75, 1, 1.25].map((n) => <option key={n} value={n}>{n}×</option>)}
          </select>
        </label>
        <div className="actions">
          {playing ? (
            <button className="primary" onClick={pause}>⏸ Jeda</button>
          ) : (
            <button className="primary" onClick={() => play(place ?? { surah: from, ayah: 1 })}>▶ {place ? 'Lanjut' : 'Putar'}</button>
          )}
          {place && <button onClick={() => play({ surah: from, ayah: 1 })}>⏮ Dari awal</button>}
        </div>
      </div>
      <Download
        reciter={reciter}
        name={RECITERS.find((r) => r.id === reciter)?.name ?? reciter}
        surahs={list}
        label={from === to ? name(from) : `${name(from)} sampai ${name(to)}`}
      />
      {err && <p className="err">{err}</p>}
      <div className="part-title">
        <h2>{name(surah)}</h2>
        {list.length > 1 && <p>Surat {list.indexOf(surah) + 1} dari {list.length}</p>}
      </div>
      <div className="mushaf" dir="rtl" lang="ar">
        {verses.map((v) => {
          const [s, a] = v.key.split(':').map(Number)
          return (
            <span key={v.key} id={`v-${s}-${a}`} className={`verse ${place?.surah === s && place.ayah === a ? 'playing' : ''}`} onClick={() => play({ surah: s, ayah: a })}>
              {v.words.join(' ')} <span className="end">﴿{a}﴾</span>{' '}
            </span>
          )
        })}
      </div>
    </section>
  )
}
