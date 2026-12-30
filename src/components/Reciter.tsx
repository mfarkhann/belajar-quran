import { useEffect, useRef, useState } from 'react'
import { AUDIO_FAILED, audioUrl } from '../lib/quran'
import type { Verse } from '../lib/quran'
import { readAyat } from '../lib/reader'
import type { AyahResult, Reader } from '../lib/reader'
import { getState, recordRead } from '../lib/store'
import { errorText, getModel } from '../lib/tajweed'

type Phase = 'idle' | 'opening' | 'listening' | 'checking'

interface Props {
  verses: Verse[]
  /** A question: the text stays hidden until the ayah was read, and it cannot be played. */
  quiz?: boolean
  /** An ayah was read and checked; `helped` is how many of its words were shown before. */
  onRead?: (key: string, helped: number) => void
}

/** Recites these ayat from memory: one tap, then the app follows. Give it a `key` to start over with others. */
export default function Reciter({ verses, quiz = false, onRead }: Props) {
  const [idx, setIdx] = useState(0) // the ayah being recited; verses.length when all are done
  const [shown, setShown] = useState<Set<string>>(new Set()) // ayat whose text may show
  const [peek, setPeek] = useState(0) // words of the current ayah shown before it is recited
  const [live, setLive] = useState({ index: 0, words: 0 }) // words said in this take: they open at once, without marks
  const [hint, setHint] = useState(false)
  const [phase, setPhase] = useState<Phase>('idle')
  const [heard, setHeard] = useState('')
  const [error, setError] = useState('')
  const [results, setResults] = useState<Record<string, AyahResult>>({})
  const [helped, setHelped] = useState<Record<string, number[]>>({}) // words shown before reciting, per ayah
  const reader = useRef<Reader | null>(null)
  const helpedRef = useRef(helped)
  useEffect(() => {
    helpedRef.current = helped
  })
  const run = useRef(0) // a newer run makes an older one's results stale
  const audio = useRef<HTMLAudioElement | null>(null)
  const current = useRef<HTMLSpanElement | null>(null)

  const cancel = () => {
    run.current++
    reader.current?.cancel()
    reader.current = null
    audio.current?.pause()
    setPhase('idle')
    setHeard('')
  }
  const cancelRef = useRef(cancel)
  useEffect(() => {
    cancelRef.current = cancel
  })
  useEffect(() => () => cancelRef.current(), [])

  // Keeps the ayah being recited in view, so that the learner never has to touch the screen.
  useEffect(() => {
    if (phase === 'listening') current.current?.scrollIntoView({ block: 'center', behavior: 'smooth' })
  }, [idx, live.index, phase])

  const reset = () => {
    cancel()
    setHelped({})
    setIdx(0)
    setShown(new Set())
    setPeek(0)
    setLive({ index: 0, words: 0 })
    setHint(false)
    setError('')
    setResults({})
  }

  const goTo = (i: number) => {
    setIdx(i)
    setPeek(0)
    setLive({ index: i, words: 0 })
    setHint(false)
    setHeard('')
  }

  /** Listens from ayah `first` up to, not including, ayah `end`. */
  const start = async (first: number, end: number) => {
    if (phase !== 'idle') return
    const id = ++run.current
    let unread = false
    const active = () => run.current === id
    const back = idx // a single ayah read again leaves the place where it was
    const again = verses.slice(first, end).map((v) => v.key)
    audio.current?.pause()
    setError('')
    setShown((s) => new Set([...s].filter((k) => !again.includes(k))))
    setResults((r) => Object.fromEntries(Object.entries(r).filter(([k]) => !again.includes(k))))
    if (first !== idx) goTo(first)
    setPhase('opening')
    try {
      const model = await getModel()
      if (!active()) return
      const ayat = verses.slice(0, end).map((v) => ({ key: v.key, words: v.words.length }))
      const r = readAyat(model, ayat, first, {
        onListening: () => active() && setPhase('listening'),
        onProgress: (_, text) => active() && setHeard(text),
        onWords: (index, words) => {
          if (!active()) return
          setLive((was) => (index > was.index || (index === was.index && words > was.words) ? { index, words } : was))
          setHint(false)
        },
        onRecited: (from, next) => {
          if (!active()) return
          setShown((s) => new Set([...s, ...verses.slice(from, next).map((v) => v.key)]))
          goTo(next)
          if (next >= end) setPhase('checking')
        },
        onResult: (i, result) => {
          if (!active()) return
          const { key } = verses[i]
          setResults((all) => ({ ...all, [key]: result }))
          if (result.flags) {
            recordRead(key, result.flags.length)
            onRead?.(key, helpedRef.current[key]?.length ?? 0)
          } else if (quiz) unread = true
        },
      })
      reader.current = r
      await r.done
    } catch (e) {
      if (active()) setError(errorText(e))
    } finally {
      if (active()) {
        reader.current = null
        if (unread) {
          setShown(new Set())
          goTo(0)
        } else if (end <= back) goTo(back)
        setLive({ index: 0, words: 0 }) // an ayah that was not finished closes again
        setPeek(0)
        setPhase('idle')
      }
    }
  }

  const stop = () => {
    setPhase('checking')
    reader.current?.stop()
  }

  // Where the learner is: in the ayah being recited or, when ayat are joined, in one after it.
  const at = Math.max(idx, live.index)
  const verse: Verse | undefined = verses[at]
  const open = Math.max(at === idx ? peek : 0, at === live.index ? live.words : 0) // its first words that show
  const showWord = () => {
    if (!verse || open >= verse.words.length) return
    setHelped((h) => ({ ...h, [verse.key]: [...new Set([...(h[verse.key] ?? []), open])] }))
    if (at === idx) setPeek(open + 1)
    else setLive({ index: at, words: open + 1 })
    setHint(false)
  }

  const play = (key: string) => {
    audio.current?.pause()
    audio.current = new Audio(audioUrl(getState().device.reciter, key))
    audio.current.onerror = () => setError(AUDIO_FAILED)
    audio.current.play().catch(() => {})
  }

  const judged = verses.filter((v) => results[v.key]?.flags)
  const words = judged.reduce((n, v) => n + v.words.length, 0)
  const marked = judged.reduce(
    (n, v) => n + Math.min(v.words.length, Math.max(results[v.key].flags!.length, helped[v.key]?.length ?? 0)),
    0,
  )
  const share = words ? (words - marked) / words : 0

  const complete = phase === 'idle' && idx >= verses.length && judged.length > 0
  const busy = phase !== 'idle'
  const listening = phase === 'listening'
  const some = verses.some((v) => results[v.key])

  return (
    <>
      {verses.length > 0 && (
        <>
          <div className="card actions">
            {listening ? (
              <button className="rec on" onClick={stop}>⏹ Selesai</button>
            ) : (
              <button className="rec" onClick={() => start(idx, verses.length)} disabled={busy || !verse}>
                {phase === 'opening' ? '⏳ Menyiapkan…' : phase === 'checking' ? '⏳ Memeriksa…' : idx > 0 && verse ? '🎤 Lanjut membaca' : '🎤 Mulai membaca'}
              </button>
            )}
            {!quiz && <button onClick={() => verse && play(verse.key)} disabled={busy || !verse}>🔊 Dengar</button>}
            <button onClick={() => setHint(true)} disabled={!verse || phase === 'checking'}>{quiz ? '🔤 Huruf pertama' : '💡 Petunjuk'}</button>
            <button onClick={showWord} disabled={!verse || phase === 'checking'}>👁 Tampilkan kata{quiz && ' (−5 poin)'}</button>
            {listening && idx + 1 < verses.length && <button onClick={() => reader.current?.next()}>⏭ Lewati ayat</button>}
            {!busy && !quiz && <button onClick={reset}>↺ Ulangi semua</button>}
            {!quiz && <span className="muted">Ayat {Math.min(at + 1, verses.length)}/{verses.length}</span>}
          </div>
          {listening && verses.length > 1 && (
            <p className="muted">Baca terus sampai selesai. Berhenti sebentar di akhir ayat, lalu lanjutkan. Tandanya muncul di akhir.</p>
          )}
          {error && <p className="err">{error}</p>}
          {busy && phase !== 'checking' && <p className="heard" dir="rtl" lang="ar">{heard || '…'}</p>}

          <div className="mushaf" dir="rtl" lang="ar">
            {verses.map((v, vi) => {
              const whole = shown.has(v.key) || (vi >= idx && vi < at)
              if (!whole && vi > at) return null
              // Marks wait until the reading ends, so that they never interrupt the learner.
              const r = busy ? undefined : results[v.key]
              const flagged = new Set(r?.aligned ? r.flags?.map((f) => f.word) : [])
              const here = vi === at
              return (
                <span key={v.key} ref={here ? current : undefined}>
                  {v.words.map((w, i) => {
                    const visible = whole || (here && i < open)
                    const cls = !visible ? (here && i === open ? 'w cur' : 'w') : flagged.has(i) ? 'w bad' : r?.flags ? 'w ok' : 'w said'
                    return (
                      <span key={i} className="wordwrap">
                        <span className={cls} style={visible ? undefined : { minWidth: `${Math.max(1.5, w.length * 0.4)}ch` }}>
                          {visible ? w : here && hint && i === open ? w[0] + '…' : '\u00A0'}
                        </span>
                      </span>
                    )
                  })}
                  {whole && <span className="end">﴿{v.key.split(':')[1]}﴾</span>}
                </span>
              )
            })}
          </div>

          {some && !busy && (
            <div className="card">
              {judged.length > 0 && (
                <div className="result">
                  <h2>{share >= 0.9 ? '⭐⭐⭐ Masya Allah!' : share >= 0.7 ? '⭐⭐ Bagus sekali!' : '⭐ Terus semangat!'}</h2>
                  <p>Kata tanpa tanda dan tanpa bantuan: {Math.round(share * 100)}%</p>
                </div>
              )}
              {!quiz && <p className="muted">{judged.length} dari {verses.length} ayat diperiksa</p>}
              {verses.map((v, i) => {
                const r = results[v.key]
                if (!r) return null
                return (
                  <details key={v.key} open={r.flags?.length !== 0}>
                    <summary>
                      {!quiz && `Ayat ${v.key.split(':')[1]}: `}
                      {!r.flags ? 'tidak diperiksa' : r.flags.length ? `${r.flags.length} kata ditandai` : 'tidak ada tanda'}
                    </summary>
                    {r.note && <p>{r.note}</p>}
                    {!!r.flags?.length && (
                      <ul className="flags">
                        {r.flags.map((f) => (
                          <li key={f.word}>
                            {r.aligned && <b dir="rtl" lang="ar">{v.words[f.word]}</b>} {f.notes.join('; ')}
                          </li>
                        ))}
                      </ul>
                    )}
                    <p className="muted">Yang terdengar:</p>
                    <p className="heard" dir="rtl" lang="ar">{r.heard || '—'}</p>
                    <div className="actions">
                      <button onClick={() => start(i, i + 1)}>🎤 Baca ulang ayat ini</button>
                      {(!quiz || r.flags) && <button onClick={() => play(v.key)}>🔊 Dengar</button>}
                    </div>
                  </details>
                )
              })}
              <p className="muted">Tanda otomatis bisa keliru dan bisa melewatkan kesalahan. Ini tidak menggantikan guru.</p>
              {complete && <p className="muted">✓ Hasil tersimpan</p>}
            </div>
          )}
        </>
      )}
    </>
  )
}
