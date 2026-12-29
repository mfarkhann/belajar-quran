import { useEffect, useRef, useState } from 'react'
import { QUESTIONS, learned, nextPairs } from '../lib/daily'
import { AUDIO_FAILED, audioUrl, describe, versesByKey } from '../lib/quran'
import type { Chapter, Verse } from '../lib/quran'
import { getState, newId, recordQuiz } from '../lib/store'
import { shuffle } from '../lib/tajwid'
import Reciter from './Reciter'

const POINTS = 10
const LONGEST = 25 // words: a child should be able to go on without a long wait

type Pair = [Verse, Verse]

async function choose(): Promise<Pair[]> {
  const known = learned(getState().kid)
  // Too little memorised yet for five different questions: Al-Fatihah and the three last surahs help out.
  if (known.size < 12) for (const [s, n] of [[1, 7], [112, 4], [113, 5], [114, 6]]) for (let a = 1; a <= n; a++) known.add(`${s}:${a}`)
  const verses = new Map((await versesByKey([...known])).map((v) => [v.key, v]))
  const pairs = nextPairs(known, new Map([...verses].map(([k, v]) => [k, v.words.join(' ')])))
    .map(([a, b]): Pair => [verses.get(a)!, verses.get(b)!])
  const short = pairs.filter(([a, b]) => a.words.length <= LONGEST && b.words.length <= LONGEST)
  return shuffle(short.length >= QUESTIONS.next ? short : pairs).slice(0, QUESTIONS.next)
}

/** Shows an ayah; the child recites the one after it, and the recitation checker follows. */
export default function NextQuiz({ chapters }: { chapters: Chapter[] }) {
  const [pairs, setPairs] = useState<Pair[] | null>(null)
  const [at, setAt] = useState(0)
  const [state, setState] = useState<'asking' | 'read' | 'shown'>('asking')
  const [score, setScore] = useState({ points: 0, right: 0 })
  const [error, setError] = useState('')
  const [note, setNote] = useState('')
  const id = useRef('')
  const audio = useRef<HTMLAudioElement | null>(null)

  const load = () => {
    id.current = newId()
    choose().then(setPairs).catch((e) => setError(e.message))
  }
  const again = () => {
    setPairs(null)
    setAt(0)
    setState('asking')
    setScore({ points: 0, right: 0 })
    load()
  }
  useEffect(() => {
    load()
    return () => audio.current?.pause()
  }, [])

  if (error) return <p className="err">{error}</p>
  if (!pairs) return <p className="muted">Menyiapkan soal…</p>
  if (at >= pairs.length)
    return (
      <div className="card result">
        <h2>🎉 Selesai!</h2>
        <p>{score.right} dari {pairs.length} ayat berhasil dilanjutkan, {score.points} poin.</p>
        <button className="primary" onClick={again}>Main lagi</button>
      </div>
    )

  const [prompt, next] = pairs[at]
  const answer = (to: 'read' | 'shown', points: number) => {
    if (state !== 'asking') return // reading it once more does not count twice
    const now = { points: score.points + points, right: score.right + (points ? 1 : 0) }
    setScore(now)
    setState(to)
    recordQuiz(id.current, { kind: 'next', ...now, asked: at + 1, total: pairs.length })
  }
  const play = () => {
    audio.current?.pause()
    setNote('')
    const a = new Audio(audioUrl(getState().device.reciter, prompt.key))
    a.onerror = () => setNote(AUDIO_FAILED)
    audio.current = a
    a.play().catch(() => {})
  }
  const go = () => {
    setAt(at + 1)
    setState('asking')
    setNote('')
  }

  return (
    <>
      <div className="card">
        <p className="muted">Soal {at + 1}/{pairs.length} · {describe([prompt.key], chapters)} · ⭐ {score.points}</p>
        <b>Baca ayat sesudah ini:</b>
        <div className="mushaf" dir="rtl" lang="ar">
          {prompt.words.join(' ')} <span className="end">﴿{prompt.key.split(':')[1]}﴾</span>
        </div>
        <div className="actions quiz-actions">
          <button onClick={play}>🔊 Dengar soal</button>
          {state === 'asking' ? (
            <button onClick={() => answer('shown', 0)}>🏳 Lihat jawaban</button>
          ) : (
            <button className="primary" onClick={go}>{at + 1 < pairs.length ? 'Soal berikutnya →' : 'Lihat hasil →'}</button>
          )}
        </div>
        {note && <p className="err">{note}</p>}
        {state === 'read' && <p><b>✅ Ayat sesudahnya sudah dibaca.</b></p>}
      </div>
      {state === 'shown' ? (
        <div className="mushaf" dir="rtl" lang="ar">
          {next.words.join(' ')} <span className="end">﴿{next.key.split(':')[1]}﴾</span>
        </div>
      ) : (
        // The microphone must not hear the question.
        <div onClickCapture={() => audio.current?.pause()}>
          <Reciter key={next.key} verses={[next]} quiz onRead={(_, helped) => answer('read', helped ? POINTS / 2 : POINTS)} />
        </div>
      )}
    </>
  )
}
