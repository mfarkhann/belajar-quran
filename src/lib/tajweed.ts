// The one Quran Lab client of the page. The SDK listens on the device and reports what it heard; the feedback
// is this app's own work on that output (src/feedback).
import { TajweedClient, TajweedError } from '@quran-lab/tajweedformer'
import type { TajweedHeads, TajweedModel } from '@quran-lab/tajweedformer'
import { HEAD_NAMES } from '../feedback/engine'
import type { EngineInput, EngineResult, Head, HeadName } from '../feedback/engine'

const KEY: string | undefined = import.meta.env.VITE_QURANLAB_KEY

let client: Promise<TajweedClient> | null = null
export function getClient(): Promise<TajweedClient> {
  if (!KEY) return Promise.reject(new Error('Kunci Quran Lab belum dipasang (VITE_QURANLAB_KEY).'))
  client ??= TajweedClient.create({ key: KEY }).catch((e) => {
    client = null
    throw e
  })
  return client
}

let model: Promise<TajweedModel> | null = null
export function getModel(): Promise<TajweedModel> {
  model ??= getClient()
    .then((c) => c.model())
    .catch((e) => {
      model = null
      throw e
    })
  return model
}

export function errorText(e: unknown): string {
  if (e instanceof TajweedError) {
    if (e.code === 'needs_connection') return 'Sambungkan ke internet, lalu coba lagi.'
    if (e.code === 'download_failed') return 'Model gagal diunduh. Coba lagi nanti.'
    if (e.code === 'microphone_denied') return 'Izin mikrofon ditolak. Izinkan mikrofon untuk halaman ini.'
    if (e.code === 'microphone_unavailable') return 'Mikrofon tidak tersedia di perangkat ini.'
    return `${e.message} (${e.code})`
  }
  return e instanceof Error ? e.message : String(e)
}

export function takeHeads(heads: TajweedHeads): Record<HeadName, Head> {
  return Object.fromEntries(
    HEAD_NAMES.map((name) => {
      const h = heads.get(name)
      if (!h) throw new Error(`Head ${name} tidak ada`)
      return [name, { frames: h.frames, classes: h.classes, values: h.values }]
    }),
  ) as unknown as Record<HeadName, Head>
}

/** Runs the engine off the main thread: a long ayah takes seconds. */
export function judge(input: EngineInput): Promise<EngineResult> {
  return new Promise((resolve, reject) => {
    const w = new Worker(new URL('../feedback/worker.ts', import.meta.url), { type: 'module' })
    w.onmessage = (e: MessageEvent<{ result?: EngineResult; error?: string }>) => {
      w.terminate()
      if (e.data.result) resolve(e.data.result)
      else reject(new Error(e.data.error))
    }
    w.onerror = (e) => {
      w.terminate()
      reject(new Error(e.message))
    }
    w.postMessage(input)
  })
}

/**
 * Whether the take followed this ayah at all. It only decides if the engine's reading applies (the engine reads a
 * take as this one ayah, start to stop). It never marks a word: only the engine does.
 */
export function followedAyah(heard: number[], units: number[]): boolean {
  const a = heard.filter((u) => u > 1)
  const b = units.filter((u) => u > 1)
  let row = new Array<number>(b.length + 1).fill(0)
  for (const x of a) {
    const next = [0]
    for (let j = 1; j <= b.length; j++) next[j] = x === b[j - 1] ? row[j - 1] + 1 : Math.max(row[j], next[j - 1])
    row = next
  }
  return row[b.length] >= b.length / 2
}
