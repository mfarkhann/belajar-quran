import { useEffect, useRef, useState } from 'react'
import { QUESTIONS, learned } from '../lib/daily'
import { describe } from '../lib/quran'
import type { Chapter } from '../lib/quran'
import { getState, newId, recordQuiz } from '../lib/store'
import { questions } from '../lib/tajwid'
import type { Marked, Question } from '../lib/tajwid'

const EACH = 3 // for a right answer
const FINISH = 10 // for answering all of them

async function make(): Promise<Question[]> {
  const data = (await import('../data/tajwid-juz30.json')).default as unknown as Marked[]
  const surahs = new Set([...learned(getState().kid)].map((k) => Number(k.split(':')[0])))
  return questions(data, surahs, QUESTIONS.tajwid)
}

export default function TajwidQuiz({ chapters }: { chapters: Chapter[] }) {
  const [list, setList] = useState<Question[] | null>(null)
  const [at, setAt] = useState(0)
  const [picked, setPicked] = useState<number | null>(null)
  const [right, setRight] = useState(0)
  const [error, setError] = useState('')
  const id = useRef('')

  const load = () => {
    id.current = newId()
    make().then(setList).catch(() => setError('Soal belum bisa dimuat. Sambungkan ke internet, lalu coba lagi.'))
  }
  const again = () => {
    setList(null)
    setAt(0)
    setPicked(null)
    setRight(0)
    load()
  }
  useEffect(load, [])

  if (error) return <p className="err">{error}</p>

  if (!list) return <p className="muted">Menyiapkan soal…</p>
  if (at >= list.length)
    return (
      <div className="card result">
        <h2>🎉 Selesai!</h2>
        <p>{right} dari {list.length} jawaban benar, {FINISH + EACH * right} poin.</p>
        <button className="primary" onClick={again}>Main lagi</button>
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
      {q.text && (
        <div className="mushaf" dir="rtl" lang="ar">{q.text[0]}<mark>{q.text[1]}</mark>{q.text[2]}</div>
      )}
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
      <p className="muted"><small>Penanda tajwid: quran-tajweed oleh Collin Fair, CC BY 4.0. Teks: Tanzil Project (tanzil.net).</small></p>
    </div>
  )
}
