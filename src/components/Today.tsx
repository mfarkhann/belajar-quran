import { useEffect, useState } from 'react'
import { MAX, dateKey, parts, score, toListen } from '../lib/daily'
import type { Step } from '../lib/daily'
import { describe, getChapters, versesByKey } from '../lib/quran'
import type { Chapter, Verse } from '../lib/quran'
import { prepareLesson } from '../lib/lesson'
import { beginDay, useStore } from '../lib/store'
import { RULES } from '../lib/tajwid'
import ListenTask from './ListenTask'
import NextQuiz from './NextQuiz'
import Reciter from './Reciter'
import TajwidQuiz from './TajwidQuiz'

const TITLES: Record<Step, string> = {
  listen: '🎧 Dengarkan ayat hari ini',
  fresh: '🎤 Baca hafalan baru',
  review: '🔁 Murojaah',
  next: '🧩 Sambung ayat',
  tajwid: '🎨 Tajwid: materi dan kuis',
}

interface ReciteProps {
  keys: string[]
  chapters: Chapter[]
  /** The ayat read today. */
  read: Record<string, 1>
}

/** The ayat of a task, one surah at a time, each under its own title. */
function ReciteTask({ keys, chapters, read }: ReciteProps) {
  const [verses, setVerses] = useState<Verse[] | null>(null)
  const [error, setError] = useState('')
  const [open, setOpen] = useState<number | null>(null)
  useEffect(() => {
    versesByKey(keys).then(setVerses).catch((e) => setError(e.message))
  }, [keys])
  const all = parts(keys)
  const at = all.length === 1 ? 0 : open
  const count = (part: string[]) => part.filter((k) => read[k]).length
  const title = (part: string[]) => {
    const [s, first] = part[0].split(':')
    const last = part[part.length - 1].split(':')[1]
    return { surah: chapters.find((c) => c.id === Number(s))?.name_simple ?? `Surat ${s}`, ayat: first === last ? `Ayat ${first}` : `Ayat ${first}–${last}` }
  }
  if (error) return <p className="err">{error}</p>
  if (!verses) return <p className="muted">Memuat teks…</p>
  if (at === null || !all[at])
    return (
      <>
        <p>Ada {all.length} bagian. Baca satu per satu:</p>
        {all.map((part, i) => {
          const { surah, ayat } = title(part)
          const n = count(part)
          return (
            <button key={part[0]} className={`card task ${n === part.length ? 'done' : ''}`} onClick={() => setOpen(i)}>
              <span>
                <b>{n === part.length ? '✅ ' : ''}{i + 1}. {surah}</b>
                <small>{ayat}</small>
              </span>
              <span className="task-points">{n}/{part.length} ayat</span>
            </button>
          )
        })}
      </>
    )
  const part = all[at]
  const { surah, ayat } = title(part)
  return (
    <>
      <div className="part-title">
        <h2>{surah}</h2>
        <p>{ayat}{all.length > 1 && ` · bagian ${at + 1} dari ${all.length}`}</p>
      </div>
      <Reciter key={part[0]} verses={part.flatMap((k) => verses.find((v) => v.key === k) ?? [])} />
      {all.length > 1 && (
        <div className="actions quiz-actions">
          <button onClick={() => setOpen(null)}>☰ Semua bagian</button>
          {at + 1 < all.length && (
            <button className={count(part) === part.length ? 'primary' : ''} onClick={() => setOpen(at + 1)}>Lanjut: {title(all[at + 1]).surah} →</button>
          )}
        </div>
      )}
    </>
  )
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
  useEffect(() => {
    beginDay()
    prepareLesson().catch(() => {}) // tried again when the lesson is opened
  }, [today, kid.plan.t])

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
    tajwid: day.lesson?.length
      ? `Materi: ${day.lesson.map((r) => (day.tajwid?.includes(r) ? '✓ ' : '') + (RULES[r]?.name ?? r)).join(', ')} · lalu 10 soal`
      : 'Materi singkat dengan contoh, lalu 10 soal',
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
        {step === 'fresh' && <ReciteTask keys={tasks.fresh} chapters={chapters} read={day.read ?? {}} />}
        {step === 'review' && <ReciteTask keys={tasks.review} chapters={chapters} read={day.read ?? {}} />}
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
