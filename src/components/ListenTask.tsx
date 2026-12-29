import { useEffect, useRef, useState } from 'react'
import { AUDIO_FAILED, audioUrl, versesByKey } from '../lib/quran'
import type { Verse } from '../lib/quran'
import { dateKey } from '../lib/daily'
import { recordListened, useStore } from '../lib/store'

/** Plays today's ayat one after the other. An ayah counts once it was heard to its end. */
export default function ListenTask({ keys }: { keys: string[] }) {
  const { kid, device } = useStore()
  const [verses, setVerses] = useState<Verse[]>([])
  const [playing, setPlaying] = useState<number | null>(null)
  const [error, setError] = useState('')
  const audio = useRef<HTMLAudioElement | null>(null)
  const heard = kid.days[dateKey()]?.listened ?? {}

  useEffect(() => {
    versesByKey(keys).then(setVerses).catch((e) => setError(e.message))
    return () => audio.current?.pause()
  }, [keys])

  const stop = () => {
    audio.current?.pause()
    setPlaying(null)
  }
  const play = (i: number) => {
    audio.current?.pause()
    if (i >= verses.length) return setPlaying(null)
    setError('')
    const a = new Audio(audioUrl(device.reciter, verses[i].key))
    audio.current = a
    a.onended = () => {
      recordListened(verses[i].key)
      play(i + 1)
    }
    a.onerror = () => {
      setError(AUDIO_FAILED)
      setPlaying(null)
    }
    setPlaying(i)
    a.play().catch(() => {})
  }

  return (
    <>
      <div className="card actions">
        {playing === null ? (
          <button className="primary" onClick={() => play(Math.max(0, verses.findIndex((v) => !heard[v.key])))} disabled={!verses.length}>▶ Putar</button>
        ) : (
          <button onClick={stop}>⏹ Berhenti</button>
        )}
        <span className="muted">Sudah didengar {keys.filter((k) => heard[k]).length}/{keys.length} ayat. Ikuti bacaannya pelan-pelan.</span>
      </div>
      {error && <p className="err">{error}</p>}
      <div className="mushaf" dir="rtl" lang="ar">
        {verses.map((v, i) => (
          <span key={v.key} className={`verse ${playing === i ? 'playing' : ''}`} onClick={() => play(i)}>
            {v.words.join(' ')} <span className="end">﴿{v.key.split(':')[1]}﴾</span>{' '}
          </span>
        ))}
      </div>
    </>
  )
}
