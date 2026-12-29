import { useEffect, useState } from 'react'
import { MAX, dateKey, score, toListen } from '../lib/daily'
import type { Step } from '../lib/daily'
import { describe, getChapters, versesByKey } from '../lib/quran'
import type { Chapter, Verse } from '../lib/quran'
import { beginDay, useStore } from '../lib/store'
import ListenTask from './ListenTask'
import NextQuiz from './NextQuiz'
import Reciter from './Reciter'
import TajwidQuiz from './TajwidQuiz'

const TITLES: Record<Step, string> = {
  listen: '🎧 Dengarkan ayat hari ini',
  fresh: '🎤 Baca hafalan baru',
  review: '🔁 Murojaah',
  next: '🧩 Sambung ayat',
  tajwid: '🎨 Kuis tajwid',
}

function ReciteTask({ keys }: { keys: string[] }) {
  const [verses, setVerses] = useState<Verse[] | null>(null)
  const [error, setError] = useState('')
  useEffect(() => {
    versesByKey(keys).then(setVerses).catch((e) => setError(e.message))
  }, [keys])
  if (error) return <p className="err">{error}</p>
  return verses ? <Reciter verses={verses} /> : <p className="muted">Memuat teks…</p>
}

export default function Today() {
  const { kid } = useStore()
  const [chapters, setChapters] = useState<Chapter[]>([])
  const [step, setStep] = useState<Step | null>(null)
  const [today, setToday] = useState(dateKey)
  useEffect(() => {
    getChapters().then(setChapters).catch(() => {}) // the tasks then show surah numbers
    // The app may stay open past midnight.
    const look = () => setToday(dateKey())
    addEventListener('visibilitychange', look)
    const timer = setInterval(look, 60_000)
    return () => {
      removeEventListener('visibilitychange', look)
      clearInterval(timer)
    }
  }, [])
  // The parent may have changed the plan on their phone.
  useEffect(beginDay, [today, kid.plan.t])

  const day = kid.days[today]
  const tasks = day?.tasks
  if (!tasks) return null
  const s = score(day)
  const steps = Object.keys(s.steps) as Step[]
  const goal = steps.reduce((n, k) => n + MAX[k], MAX.bonus)
  const about: Record<Step, string> = {
    listen: describe(toListen(tasks), chapters),
    fresh: describe(tasks.fresh, chapters),
    review: describe(tasks.review, chapters),
    next: 'Lanjutkan 5 ayat acak dari hafalanmu',
    tajwid: '10 soal',
  }

  if (step)
    return (
      <section>
        <div className="actions task-top">
          <button onClick={() => setStep(null)}>← Tugas</button>
          <b>{TITLES[step]}</b>
          <span className="muted">⭐ {s.steps[step]?.points ?? 0}/{MAX[step]}</span>
        </div>
        {step === 'listen' && <ListenTask keys={toListen(tasks)} />}
        {step === 'fresh' && <ReciteTask keys={tasks.fresh} />}
        {step === 'review' && <ReciteTask keys={tasks.review} />}
        {step === 'next' && <NextQuiz chapters={chapters} />}
        {step === 'tajwid' && <TajwidQuiz chapters={chapters} />}
      </section>
    )

  return (
    <section>
      <div className="card">
        <div className="points">
          <b>⭐ {s.total}</b> poin hari ini
        </div>
        <progress max={goal} value={Math.min(goal, s.total)} aria-label="Poin hari ini" />
        <p className="muted">
          {s.bonus ? 'Masya Allah, semua tugas hari ini selesai! 🎉' : `Semua tugas selesai: ${goal} poin, sudah termasuk bonus ${MAX.bonus}.`}
          {` Latihan tambahan: ${s.extra}/${MAX.extra} poin.`}
        </p>
      </div>
      {steps.map((k) => {
        const { points, done } = s.steps[k]!
        return (
          <button key={k} className={`card task ${done ? 'done' : ''}`} onClick={() => setStep(k)}>
            <span>
              <b>{done ? '✅ ' : ''}{TITLES[k]}</b>
              <small>{about[k]}</small>
            </span>
            <span className="task-points">{points}/{MAX[k]}</span>
          </button>
        )
      })}
    </section>
  )
}
