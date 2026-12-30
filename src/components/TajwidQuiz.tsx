import { useEffect, useRef, useState } from 'react'
import { QUESTIONS, dateKey, learned } from '../lib/daily'
import { AUDIO_FAILED, audioUrl, describe } from '../lib/quran'
import type { Chapter } from '../lib/quran'
import { getState, newId, recordLesson, recordQuiz } from '../lib/store'
import { PER_LESSON, RULES, examples, lessonExamples, lessonRules, questions, taught } from '../lib/tajwid'
import type { Example, Marked, Question } from '../lib/tajwid'

const EACH = 3 // for a right answer
const FINISH = 10 // for answering all of them
const SOURCE = 'Penanda tajwid: quran-tajweed oleh Collin Fair, CC BY 4.0. Teks: Tanzil Project (tanzil.net).'

interface Material {
  all: Example[]
  /** The examples in what the child has read. */
  found: Example[]
  today: string[]
  earlier: string[]
  /** Today's lesson was gone through before. */
  again: boolean
}

async function prepare(): Promise<Material> {
  const all = examples((await import('../data/tajwid.json')).default as unknown as Marked[])
  const { kid } = getState()
  const date = dateKey()
  const within = (keys: Set<string>) => all.filter((e) => keys.has(e.key))
  const kinds = (list: Example[]) => new Set(list.map((e) => e.rule)).size
  // What was read up to today; at the very start, what the child knows and today's ayat; else what the app has.
  let found = within(new Set(Object.keys(kid.ayat)))
  if (kinds(found) < PER_LESSON) {
    const tasks = kid.days[date]?.tasks
    found = within(new Set([...Object.keys(kid.ayat), ...learned(kid), ...(tasks?.fresh ?? []), ...(tasks?.review ?? [])]))
  }
  if (kinds(found) < PER_LESSON) found = all
  const before = taught(kid.days, date)
  const done = kid.days[date]?.tajwid?.filter((r) => RULES[r]) ?? []
  return { all, found, today: done.length ? done : lessonRules(found, before), earlier: [...before.keys()].filter((r) => RULES[r]), again: done.length > 0 }
}

function Marks({ text }: { text: [string, string, string] }) {
  return <div className="mushaf" dir="rtl" lang="ar">{text[0]}<mark>{text[1]}</mark>{text[2]}</div>
}

/** The lesson: one rule at a time, with examples from what the child has read. */
function Lesson({ material, chapters, onDone }: { material: Material; chapters: Chapter[]; onDone: () => void }) {
  const { today, earlier, found, all, again } = material
  const [at, setAt] = useState(0)
  const [note, setNote] = useState('')
  const audio = useRef<HTMLAudioElement | null>(null)
  useEffect(() => () => audio.current?.pause(), [])
  const play = (key: string) => {
    audio.current?.pause()
    setNote('')
    const a = new Audio(audioUrl(getState().device.reciter, key))
    a.onerror = () => setNote(AUDIO_FAILED)
    audio.current = a
    a.play().catch(() => {})
  }
  const go = (to: number) => {
    audio.current?.pause()
    if (to >= today.length) return onDone()
    setNote('')
    setAt(to)
    scrollTo({ top: 0 })
  }
  const { ayat } = getState().kid
  const rule = RULES[today[at]]
  const mine = lessonExamples(found, today[at], (k) => ayat[k]?.t ?? 0)
  const list = mine.length ? mine : lessonExamples(all, today[at], () => 0)
  const old = earlier.filter((r) => !today.includes(r))
  return (
    <>
      <div className="card lesson">
        <p className="muted">📖 Materi hari ini {at + 1}/{today.length}</p>
        <h2>{rule.name}</h2>
        <p><b>Cara mengenali:</b> {rule.see}</p>
        {rule.letters && <p className="letters" dir="rtl" lang="ar">{rule.letters}</p>}
        <p><b>Cara membaca:</b> {rule.how}</p>
        {rule.tip && <p>💡 {rule.tip}</p>}
        <h3>Contoh</h3>
        {list.map((e) => (
          <div key={e.key + e.text[0].length} className="example">
            <div className="actions">
              <b>{describe([e.key], chapters)}</b>
              <button className="small" onClick={() => play(e.key)}>🔊 Dengar</button>
            </div>
            <Marks text={e.text} />
          </div>
        ))}
        {note && <p className="err">{note}</p>}
        <div className="actions quiz-actions">
          {at > 0 && <button onClick={() => go(at - 1)}>← Sebelumnya</button>}
          <button className="primary" onClick={() => go(at + 1)}>{at + 1 < today.length ? 'Lanjut →' : 'Mulai kuis →'}</button>
          {again && at + 1 < today.length && <button onClick={() => go(today.length)}>Langsung ke kuis</button>}
        </div>
        <p className="muted"><small>{SOURCE}</small></p>
      </div>
      {old.length > 0 && (
        <details className="card">
          <summary>Materi sebelumnya ({old.length})</summary>
          {old.map((r) => <p key={r}><b>{RULES[r].name}.</b> {RULES[r].how}</p>)}
        </details>
      )}
    </>
  )
}

/** The rules of the day with examples first, then the questions. */
export default function TajwidQuiz({ chapters }: { chapters: Chapter[] }) {
  const [material, setMaterial] = useState<Material | null>(null)
  const [list, setList] = useState<Question[] | null>(null)
  const [at, setAt] = useState(0)
  const [picked, setPicked] = useState<number | null>(null)
  const [right, setRight] = useState(0)
  const [error, setError] = useState('')
  const id = useRef('')

  useEffect(() => {
    prepare().then(setMaterial).catch(() => setError('Materi belum bisa dimuat. Sambungkan ke internet, lalu coba lagi.'))
  }, [])
  const quiz = (m: Material) => {
    id.current = newId()
    setAt(0)
    setPicked(null)
    setRight(0)
    setList(questions(m.found, m.all, m.today, m.earlier, QUESTIONS.tajwid))
    scrollTo({ top: 0 })
  }

  if (error) return <p className="err">{error}</p>

  if (!material) return <p className="muted">Menyiapkan materi…</p>
  if (!list)
    return (
      <Lesson material={material} chapters={chapters} onDone={() => {
        recordLesson(material.today)
        setMaterial({ ...material, again: true })
        quiz(material)
      }} />
    )
  if (at >= list.length)
    return (
      <div className="card result">
        <h2>🎉 Selesai!</h2>
        <p>{right} dari {list.length} jawaban benar, {FINISH + EACH * right} poin.</p>
        <div className="actions quiz-actions">
          <button className="primary" onClick={() => quiz(material)}>Main lagi</button>
          <button onClick={() => setList(null)}>📖 Baca materi lagi</button>
        </div>
      </div>
    )

  const q = list[at]
  const pick = (i: number) => {
    if (picked !== null) return
    const r = right + (i === q.right ? 1 : 0)
    const asked = at + 1
    setPicked(i)
    setRight(r)
    recordQuiz(id.current, { kind: 'tajwid', points: EACH * r + (asked === list.length ? FINISH : 0), right: r, asked, total: list.length })
  }

  return (
    <div className="card">
      <p className="muted">Soal {at + 1}/{list.length}{q.key && ` · ${describe([q.key], chapters)}`}</p>
      <b>{q.ask}</b>
      {q.text && <Marks text={q.text} />}
      <div className="options">
        {q.options.map((o, i) => (
          <button key={o} onClick={() => pick(i)} className={picked === null ? '' : i === q.right ? 'right' : i === picked ? 'wrong' : ''}>
            {picked !== null && i === q.right ? '✓ ' : picked === i ? '✗ ' : ''}{o}
          </button>
        ))}
      </div>
      {picked !== null && (
        <>
          <p>{picked === q.right ? '✅ Benar!' : '💡 Belum tepat.'} {q.explain}</p>
          <button className="primary" onClick={() => { setAt(at + 1); setPicked(null) }}>
            {at + 1 < list.length ? 'Soal berikutnya →' : 'Lihat hasil →'}
          </button>
        </>
      )}
      <p className="muted"><small>{SOURCE}</small></p>
    </div>
  )
}
