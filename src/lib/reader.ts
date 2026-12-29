// One tap, several ayat: the microphone stays open, and each stop at an ayah's end closes one take and opens the
// next. The engine reads a take from its start to its stop, so each take holds whole ayat.
import { Microphone } from '@quran-lab/tajweedformer'
import type { TajweedChunk, TajweedModel, TajweedSession } from '@quran-lab/tajweedformer'
import { HEAD_NAMES } from '../feedback/engine'
import { wordFlags } from '../feedback/words'
import type { WordFlag } from '../feedback/words'
import { MAX_MISFIT, findStop, follow, unitCount, wordsSaid } from './follow'
import type { Stop } from './follow'
import { judge, takeHeads } from './tajweed'

/** What was heard of one ayah. `flags` is null when nothing was judged; `note` then says why. */
export interface AyahResult {
  heard: string
  flags: WordFlag[] | null
  note: string
  /** The reference splits this ayah into as many words as the text on screen does. */
  aligned: boolean
}
export interface ReaderAyah {
  key: string
  words: number
}
export interface ReaderEvents {
  onListening: () => void
  /** The ayah at `index` is being recited; `heard` is the take so far. */
  onProgress: (index: number, heard: string) => void
  /** The first `words` words of the ayah at `index` were said, and all ayat of this take before it. */
  onWords: (index: number, words: number) => void
  /** Ayat `from` to `to` (not included) were recited: their text may show. */
  onRecited: (from: number, to: number) => void
  onResult: (index: number, result: AyahResult) => void
}
export interface Reader {
  /** Ends the current ayah by hand and goes on to the next. */
  next: () => void
  /** Ends the reading; `done` resolves when every result is in. */
  stop: () => void
  /** Drops everything: no more events. */
  cancel: () => void
  done: Promise<void>
}

const STOP_MS = 900 // silence that counts as a stop
const IDLE_MS = 60_000 // silence after which the microphone closes
const LOOKAHEAD = 4 // ayat that may be joined in one breath

interface Units {
  units: number[]
  words: number[]
  wordCount: number
  length: number
}

export function readAyat(model: TajweedModel, ayat: ReaderAyah[], first: number, ev: ReaderEvents): Reader {
  let cancelled = false
  let stopping = false
  let request: 'next' | 'stop' | null = null
  let wake = () => {}
  const reference = model.reference
  const context = model.defaultContext
  const judging: Promise<void>[] = []
  const cache = new Map<string, Promise<Units>>()
  const unitsOf = (key: string) => {
    let u = cache.get(key)
    if (!u) {
      const [s, a] = key.split(':').map(Number)
      u = reference!.units(s, a).then((r) => ({ ...r, length: unitCount(r.units) }))
      cache.set(key, u)
    }
    return u
  }

  const run = async () => {
    const mic = await Microphone.open()
    if (cancelled) return mic.close()
    const rate = mic.sampleRate
    const onHidden = () => {
      if (document.hidden) reader.stop()
    }
    document.addEventListener('visibilitychange', onHidden)

    // The current take's audio, kept so that the next take starts exactly where this one is cut.
    let audio: Float32Array[] = []
    let session: TajweedSession | null = null
    let micError: unknown = null
    const pump = (async () => {
      for await (const samples of mic.samples()) {
        audio.push(samples)
        ;(session as TajweedSession | null)?.push(samples)
      }
    })()
      .catch((e) => (micError = e))
      .finally(() => {
        stopping = true
        wake()
      })
    const from = (ms: number) => {
      let skip = Math.max(0, Math.round((ms / 1000) * rate))
      const out: Float32Array[] = []
      for (const a of audio) {
        if (skip < a.length) out.push(skip ? a.slice(skip) : a)
        skip = Math.max(0, skip - a.length)
      }
      return out
    }

    try {
      if (reference) await reference.fetch()
      let index = first
      ev.onListening()
      while (index < ayat.length && !cancelled && !stopping) {
        const surah = ayat[index].key.split(':')[0]
        let ahead = ayat.slice(index, index + LOOKAHEAD)
        const other = ahead.findIndex((a) => a.key.split(':')[0] !== surah)
        if (other > 0) ahead = ahead.slice(0, other)
        const texts = reference ? await Promise.all(ahead.map((a) => unitsOf(a.key))) : null

        let last: TajweedChunk | null = null
        let speechEnd = 0
        let spoke = false
        let followed = 0 // tokens already followed
        let restUntil = 0
        const tokens = () => last?.decoded.tokens.map((t) => ({ id: t.id, firstMs: t.firstMs, lastMs: t.lastMs })) ?? []
        const stopped = () => (texts ? findStop(tokens(), texts.map((t) => t.units)) : null)

        // One take, until a stop at an ayah's end, a button, or a long silence.
        let found = await new Promise<Stop | null>((resolve, reject) => {
          const check = () => {
            if (micError) reject(micError)
            else if (cancelled || stopping || request) resolve(null)
          }
          wake = check
          session = model.session({
            context,
            sampleRate: rate,
            heads: HEAD_NAMES,
            onChunk: (chunk) => {
              last = chunk
              // Opens the words as they are said. A long take costs more to follow, so a slow phone does it less often.
              if (texts && chunk.decoded.tokens.length !== followed && performance.now() >= restUntil) {
                followed = chunk.decoded.tokens.length
                const began = performance.now()
                const spot = wordsSaid(tokens(), texts.slice(0, 2))
                restUntil = performance.now() + 5 * (performance.now() - began)
                // The screen's words are counted only where the reference splits the ayah the same way.
                if (spot && texts[spot.ayah].wordCount === ahead[spot.ayah].words) ev.onWords(index + spot.ayah, spot.words)
              }
              if (chunk.speech) {
                spoke = true
                speechEnd = chunk.endMs
                ev.onProgress(index, chunk.decoded.text)
                return
              }
              const silence = chunk.endMs - speechEnd
              if (silence >= IDLE_MS) {
                stopping = true
                check()
              } else if (spoke && texts && silence >= STOP_MS) {
                const stop = stopped()
                if (stop) resolve(stop)
              }
            },
            onEvent: (e) => {
              if (e.type === 'ended' && e.reason === 'error') reject(e.error)
            },
          })
          for (const a of audio) session.push(a)
          check()
        })
        const take = session! as TajweedSession
        session = null // the microphone's audio now waits in `audio`
        if (cancelled) {
          await take.cancel()
          break
        }
        const asked = request
        request = null
        const cutMs = (last as TajweedChunk | null)?.endMs ?? 0
        if (!found) {
          // Ended by hand: read it only when the ayah was followed most of the way.
          found = stopped()
          if (!found && texts) {
            const place = follow(tokens(), texts[0].units)
            if (place.misfit <= MAX_MISFIT && place.reached >= 0.75 * texts[0].length) found = { skipped: 0, finished: 1, place }
          }
          if (!found) {
            const heard = (last as TajweedChunk | null)?.decoded.text ?? ''
            await take.cancel()
            if (spoke || asked === 'next') {
              // Stopped partway through the passage: the ayah stays hidden, and reading goes on from it.
              if (asked === 'next' || !texts || index === ayat.length - 1) ev.onRecited(index, index + 1)
              ev.onResult(index, {
                heard,
                flags: null,
                note: texts
                  ? 'Ayat ini belum terbaca sampai akhir, jadi tidak diperiksa.'
                  : 'Hanya menampilkan yang terdengar: data penilaian model belum tersedia.',
                aligned: true,
              })
            }
            audio = from(cutMs - 200)
            index++
            continue
          }
        }

        const { skipped, finished: count, place: where } = found
        for (let n = 0; n < skipped; n++)
          ev.onResult(index + n, {
            heard: '',
            flags: null,
            note: 'Ayat ini tidak terdengar: bacaan langsung ke ayat berikutnya.',
            aligned: true,
          })
        if (skipped) ev.onRecited(index, index + skipped)

        // An opening basmalah or a first try before a pause is left out: read again from where the ayah starts.
        let read = take
        if (where.startMs > 0) {
          const part = from(where.startMs)
          await take.cancel()
          read = model.session({ context, sampleRate: rate, heads: HEAD_NAMES })
          for (const a of part) read.push(a)
        }
        audio = from(cutMs - 200)
        const start = index + skipped
        ev.onRecited(start, start + count)
        const heads = await read.finish()
        const keys = ahead.slice(skipped, skipped + count).map((a) => a.key.split(':').map(Number))
        read.reportRecited(keys[0][0], keys[0][1], keys[keys.length - 1][1])
        const heard = heads.decoded().text
        judging.push(
          readTake(model, context, takeHeads(heads), texts!.slice(skipped, skipped + count), heard)
            .then((results) => {
              if (!cancelled)
                results.forEach((r, n) =>
                  ev.onResult(start + n, { ...r, aligned: texts![skipped + n].wordCount === ahead[skipped + n].words }),
                )
            })
            .catch((e) => {
              if (!cancelled)
                for (let n = 0; n < count; n++)
                  ev.onResult(start + n, { heard, flags: null, note: `Gagal memeriksa: ${String(e)}`, aligned: true })
            }),
        )
        index = start + count
      }
    } finally {
      document.removeEventListener('visibilitychange', onHidden)
      mic.close()
      await (session as TajweedSession | null)?.cancel().catch(() => {})
      await pump
    }
    await Promise.all(judging)
  }

  const reader: Reader = {
    next: () => {
      request = 'next'
      wake()
    },
    stop: () => {
      request = 'stop'
      stopping = true
      wake()
    },
    cancel: () => {
      cancelled = true
      wake()
    },
    done: Promise.resolve(),
  }
  reader.done = run()
  return reader
}

/** Runs the engine on one take of whole ayat and gives each ayah its own flags. */
async function readTake(
  model: TajweedModel,
  context: string,
  heads: ReturnType<typeof takeHeads>,
  texts: Units[],
  heard: string,
): Promise<Omit<AyahResult, 'aligned'>[]> {
  if (!model.calibration)
    return texts.map(() => ({ heard, flags: null, note: 'Hanya menampilkan yang terdengar: data penilaian model belum tersedia.' }))
  const units: number[] = []
  const words: number[] = []
  const starts: number[] = []
  let offset = 0
  for (const t of texts) {
    if (units.length) {
      units.push(1)
      words.push(offset - 1)
    }
    starts.push(offset)
    units.push(...t.units)
    words.push(...t.words.map((w) => w + offset))
    offset += t.wordCount
  }
  const result = await judge({ heads, calibration: model.calibration.text, context, units, words })
  const flags = wordFlags(result, (u) => model.tokens.name(u))
  return texts.map((t, n) => ({
    heard,
    // Where two ayat were joined, the first one's last word is read differently: no flag inside it.
    flags: flags
      .filter((f) => f.word >= starts[n] && f.word < starts[n] + t.wordCount - (n + 1 < texts.length ? 1 : 0))
      .map((f) => ({ ...f, word: f.word - starts[n] })),
    note: '',
  }))
}
