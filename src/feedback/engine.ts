// The documented Quran Lab feedback engine: https://sdk.quranlab.ai/docs/engine
// It reads the heads of one whole take (one ayah, start to stop) and says where what was heard differs from
// what the ayah has. Every threshold comes from the loaded model's calibration, never from this file.
// Proof: tests/engine.test.mjs runs Quran Lab's published vectors against it.

export interface Head {
  frames: number
  classes: number
  values: ArrayLike<number>
}
export type HeadName = 'log_probs' | 'inter1_log_probs' | 'timing_log_probs' | 'attr_qalqalah' | 'gem'
export const HEAD_NAMES: HeadName[] = ['log_probs', 'inter1_log_probs', 'timing_log_probs', 'attr_qalqalah', 'gem']

export interface Lengthening {
  unit: number // position in the units without word bars
  class: string
  scoring: number[]
}
export interface EngineInput {
  heads: Record<HeadName, Head>
  calibration: string // model.calibration.text
  context: string
  units: number[] // model.reference units, word bars included
  words: number[]
  lengthening?: Lengthening[]
  geminate?: number[]
  optIn?: string[] // checks chosen beyond `validated`
  preset?: string
  wordPreset?: string
}
export interface Evidence {
  alternative: number[]
  llrA: number
  llrB: number
  fused: number
}
export interface Site {
  i: number
  window: number[]
  word: number
  classes: Record<string, Evidence>
  flagged: string[]
  siteClass: string | null
}
export interface WordReading {
  word: number
  fused: number | null
  alternative: number[] | null
  class: string | null
  flagged: boolean
}
export interface MaddItem {
  i: number
  class: string
  scoring: number[]
  aaredAtStop: boolean
  ratio: number | null
  count: number | null
  flagged: boolean
}
export interface Reading {
  i: number
  p: number | null
  flagged: boolean
}
export interface EngineResult {
  path: number[]
  pathWord: number[]
  sites: Site[]
  words: WordReading[]
  spans: [number, number, number][]
  shortVowelMedian: number | null
  madd: MaddItem[]
  qalqalah: Reading[]
  gemination: Reading[]
}

// Token ids of the model's vocabulary.
const BLANK = 0
const BAR = 1
const IKHFA = 30
const QALQALAH = new Set([3, 6, 9, 17, 22])
const isConsonant = (u: number) => u >= 2 && u <= 29
const isVowel = (u: number) => u >= 31 && u <= 36
const isShort = (u: number) => u >= 31 && u <= 33
const isLong = (u: number) => u >= 34 && u <= 36

type Matrix = { T: number; C: number; v: Float64Array }

function logAdd(a: number, b: number): number {
  if (a < b) [a, b] = [b, a]
  return b === -Infinity ? a : a + Math.log1p(Math.exp(b - a))
}

function matrix(h: Head, foldBar: boolean): Matrix {
  const v = Float64Array.from(h.values)
  if (foldBar)
    for (let o = 0; o < v.length; o += h.classes) {
      v[o + BLANK] = logAdd(v[o + BLANK], v[o + BAR])
      v[o + BAR] = -Infinity
    }
  return { T: h.frames, C: h.classes, v }
}

// Forward row of a prefix: at frame t, `n` holds the mass of the paths on the prefix's last unit, `b` on the
// blank after it. The empty prefix has only `b`; `start` lets a first unit begin at frame 0.
interface Row {
  n: Float64Array
  b: Float64Array
  last: number
  start: boolean
}

function emptyRow(m: Matrix): Row {
  const n = new Float64Array(m.T).fill(-Infinity)
  const b = new Float64Array(m.T)
  let s = 0
  for (let t = 0; t < m.T; t++) b[t] = s += m.v[t * m.C + BLANK]
  return { n, b, last: -1, start: true }
}

function extend(m: Matrix, row: Row, unit: number): Row {
  const { T, C, v } = m
  const n = new Float64Array(T)
  const b = new Float64Array(T)
  const repeat = row.last === unit
  let pn = -Infinity
  let pb = -Infinity
  for (let t = 0; t < T; t++) {
    let enter = t === 0 ? (row.start ? 0 : -Infinity) : row.b[t - 1]
    if (t > 0 && !repeat) enter = logAdd(enter, row.n[t - 1])
    const cn = logAdd(pn, enter) + v[t * C + unit]
    const cb = logAdd(pb, pn) + v[t * C + BLANK]
    n[t] = pn = cn
    b[t] = pb = cb
  }
  return { n, b, last: unit, start: false }
}

// Backward: N[k*T + t] is the mass of frames t..T-1 when unit k of the path is entered or held at frame t.
function backward(m: Matrix, path: number[]): Float64Array {
  const { T, C, v } = m
  const N = new Float64Array(path.length * T)
  for (let k = path.length - 1; k >= 0; k--) {
    const u = path[k]
    const lastUnit = k === path.length - 1
    const same = !lastUnit && path[k + 1] === u
    let nNext = -Infinity // unit k at t + 1
    let bNext = -Infinity // blank after unit k at t + 1
    for (let t = T - 1; t >= 0; t--) {
      const on = lastUnit || t === T - 1 ? -Infinity : N[(k + 1) * T + t + 1]
      const end = t === T - 1 && lastUnit ? 0 : -Infinity
      const nCur = v[t * C + u] + logAdd(logAdd(logAdd(nNext, bNext), same ? -Infinity : on), end)
      const bCur = v[t * C + BLANK] + logAdd(logAdd(bNext, on), end)
      N[k * T + t] = nCur
      nNext = nCur
      bNext = bCur
    }
  }
  return N
}

// Total likelihood of the row's units followed by path[next..].
function join(m: Matrix, row: Row, N: Float64Array, path: number[], next: number): number {
  const { T } = m
  if (next >= path.length) return logAdd(row.n[T - 1], row.b[T - 1])
  let z = row.start ? N[next * T] : -Infinity
  const same = row.last === path[next]
  for (let t = 0; t + 1 < T; t++) {
    const out = same ? row.b[t] : logAdd(row.n[t], row.b[t])
    z = logAdd(z, out + N[next * T + t + 1])
  }
  return z
}

interface Edit {
  replace: number[] // what unit k becomes
  cls: string
  llr: number[] // per head
  fused: number
}

function editsOf(path: number[], k: number): { replace: number[]; cls: string }[] {
  const u = path[k]
  const out: { replace: number[]; cls: string }[] = []
  if (isVowel(u)) {
    for (let v = 31; v <= 36; v++)
      if (v !== u) out.push({ replace: [v], cls: v === u + 3 ? 'short_to_long' : v === u - 3 ? 'long_to_short' : 'vowel_sub' })
    out.push({ replace: [], cls: 'vowel_del' })
  } else if (isConsonant(u) || u === IKHFA) {
    for (let c = 2; c <= IKHFA; c++) if (c !== u) out.push({ replace: [c], cls: 'cons_sub' })
    out.push({ replace: [], cls: 'cons_del' })
    if (k + 1 >= path.length || !isVowel(path[k + 1]))
      for (let v = 31; v <= 36; v++) out.push({ replace: [u, v], cls: 'vowel_ins' })
  }
  return out
}

/* eslint-disable-next-line @typescript-eslint/no-explicit-any */
type Json = any

function scoreEdits(input: EngineInput, path: number[], fusion: Json): Edit[][] {
  const table: Edit[][] = path.map((_, k) => editsOf(path, k).map((e) => ({ ...e, llr: [], fused: 0 })))
  const heads = [matrix(input.heads.log_probs, false), matrix(input.heads.inter1_log_probs, true)]
  for (const m of heads) {
    const N = backward(m, path)
    let row = emptyRow(m)
    const base = join(m, row, N, path, 0)
    for (let k = 0; k < path.length; k++) {
      let kept: Row | null = null
      for (const e of table[k]) {
        let r = row
        for (const u of e.replace) {
          if (u === path[k] && r === row) r = kept ??= extend(m, row, u)
          else r = extend(m, r, u)
        }
        e.llr.push(join(m, r, N, path, k + 1) - base)
      }
      row = kept ?? extend(m, row, path[k])
    }
  }
  const [lo, hi] = fusion.clip
  for (const edits of table)
    for (const e of edits) {
      const a = fusion.a[e.cls] ?? fusion.a.default
      let f = a * e.llr[0] + (1 - a) * e.llr[1]
      if (Number.isNaN(f)) f = -30
      e.fused = Math.min(hi, Math.max(lo, f))
    }
  return table
}

function viterbiSpans(h: Head, path: number[], pathWord: number[]): [number, number, number][] {
  const state: number[] = [-1] // index into path, -1 for a blank
  path.forEach((_, i) => {
    if (i > 0 && pathWord[i] !== pathWord[i - 1]) state.push(-1)
    state.push(i)
  })
  state.push(-1)
  const S = state.length
  const T = h.frames
  const back = new Uint8Array(S * T) // 0 stay, 1 move, 2 jump
  const emit = (s: number, t: number) => h.values[t * h.classes + (state[s] < 0 ? BLANK : path[state[s]])]
  let cur = new Float64Array(S).fill(-Infinity)
  cur[0] = emit(0, 0)
  cur[1] = emit(1, 0)
  for (let t = 1; t < T; t++) {
    const next = new Float64Array(S)
    for (let s = 0; s < S; s++) {
      let best = cur[s]
      let how = 0
      if (s >= 1 && cur[s - 1] > best) [best, how] = [cur[s - 1], 1]
      if (s >= 2 && state[s - 1] < 0 && cur[s - 2] > best) [best, how] = [cur[s - 2], 2]
      next[s] = best + emit(s, t)
      back[s * T + t] = how
    }
    cur = next
  }
  let s = cur[S - 1] >= cur[S - 2] ? S - 1 : S - 2
  if (cur[s] === -Infinity) return []
  const spans: [number, number, number][] = path.map((_, i) => [i, -1, -1])
  for (let t = T - 1; t >= 0; t--) {
    const u = state[s]
    if (u >= 0) {
      if (spans[u][2] < 0) spans[u][2] = t + 1
      spans[u][1] = t
    }
    if (t > 0) s -= back[s * T + t]
  }
  return spans
}

function mean(h: Head, from: number, to: number, classes: number[]): number {
  let s = 0
  for (let t = from; t < to; t++) for (const c of classes) s += h.values[t * h.classes + c]
  return s / (to - from)
}

export function runEngine(input: EngineInput): EngineResult {
  const calibration: Json = JSON.parse(input.calibration)
  const ctx: Json = calibration.contexts[input.context]
  if (!ctx) throw new Error(`No calibration for context ${input.context}`)
  const preset = input.preset ?? 'strict'
  const chosen = new Set(input.optIn ?? [])
  const mayShow = (status: string | undefined, name: string) =>
    status === 'validated' || ((status === 'experimental' || status === 'unverified') && chosen.has(name))

  const path: number[] = []
  const pathWord: number[] = []
  input.units.forEach((u, i) => {
    if (u === BAR) return
    path.push(u)
    pathWord.push(input.words[i])
  })
  const edits = scoreEdits(input, path, ctx.fusion)

  const sites: Site[] = []
  path.forEach((u, i) => {
    if (!isConsonant(u)) return
    const len = i + 1 < path.length && isVowel(path[i + 1]) ? 2 : 1
    const window = path.slice(i, i + len)
    const classes: Record<string, Evidence> = {}
    for (let k = i; k < i + len; k++)
      for (const e of edits[k]) {
        if (classes[e.cls] && !(e.fused > classes[e.cls].fused)) continue
        const alternative = [...path.slice(i, k), ...e.replace, ...path.slice(k + 1, i + len)]
        classes[e.cls] = { alternative, llrA: e.llr[0], llrB: e.llr[1], fused: e.fused }
      }
    const flagged = (calibration.classes as string[]).filter((c) => {
      const s = ctx.sites[c]
      return classes[c] && s && mayShow(s.status, c) && classes[c].fused > s.thresholds[preset]
    })
    let siteClass: string | null = null
    for (const c of flagged) if (!siteClass || classes[c].fused > classes[siteClass].fused) siteClass = c
    sites.push({ i, window, word: pathWord[i], classes, flagged, siteClass })
  })

  const words: WordReading[] = []
  if (ctx.word) {
    const p = ctx.word.presets[input.wordPreset ?? 'strict']
    const cut = Math.max(p.tau, ctx.word.floor)
    for (let i = 0; i < path.length; ) {
      let j = i
      while (j < path.length && pathWord[j] === pathWord[i]) j++
      const w: WordReading = { word: pathWord[i], fused: null, alternative: null, class: null, flagged: false }
      for (let k = i; k < j; k++)
        for (const e of edits[k]) {
          if (j - i === 1 && e.replace.length === 0) continue
          if (w.fused !== null && !(e.fused > w.fused)) continue
          w.fused = e.fused
          w.class = e.cls
          w.alternative = [...path.slice(i, k), ...e.replace, ...path.slice(k + 1, j)]
        }
      w.flagged = w.fused !== null && mayShow(ctx.word.status, 'word') && w.fused >= cut
      words.push(w)
      i = j
    }
  }

  const spans = viterbiSpans(input.heads.timing_log_probs, path, pathWord)
  const shorts = spans.filter(([i]) => isShort(path[i])).map(([, a, b]) => b - a).sort((a, b) => a - b)
  const mid = shorts.length >> 1
  const enough = shorts.length > 0 && shorts.length >= ctx.madd.min_short_vowels
  const median = !enough ? null : shorts.length % 2 ? shorts[mid] : (shorts[mid - 1] + shorts[mid]) / 2

  const madd: MaddItem[] = []
  if (input.lengthening) {
    const entries = new Map(input.lengthening.map((l) => [l.unit, { ...l, aared: false }]))
    const stop = path.length - 2
    if (stop >= 0 && isLong(path[stop]) && isConsonant(path[stop + 1])) {
      const e = entries.get(stop)
      if (!e || e.class === 'fixed2') entries.set(stop, { unit: stop, class: 'free', scoring: [2, 4, 6], aared: true })
    }
    const cutsOf = (cls: string) =>
      ctx.madd.preset_cuts?.[preset]?.[cls] ?? ctx.madd.cuts[cls] ?? ctx.madd.preset_cuts?.[preset]?.free ?? ctx.madd.cuts.free
    for (const e of [...entries.values()].sort((a, b) => a.unit - b.unit)) {
      const span = spans[e.unit]
      const ratio = median && span ? (span[2] - span[1]) / median : null
      const cuts = cutsOf(e.class)
      const low = cuts['2|4']
      const high = cuts['4|6'] > low ? cuts['4|6'] : low
      const count = ratio === null ? null : ratio < low ? 2 : ratio < high ? 4 : 6
      const shows =
        mayShow(ctx.madd.status, 'madd') && (e.class !== 'lazim' || mayShow(ctx.madd.cuts.lazim?.status, 'lazim'))
      madd.push({
        i: e.unit,
        class: e.class,
        scoring: e.scoring,
        aaredAtStop: e.aared,
        ratio,
        count,
        flagged: shows && count !== null && !e.scoring.includes(count),
      })
    }
  }

  const qalqalah: Reading[] = []
  if (ctx.qalqalah && spans.length)
    path.forEach((u, i) => {
      if (!QALQALAH.has(u) || (i + 1 < path.length && isVowel(path[i + 1]))) return
      const h = input.heads.attr_qalqalah
      const from = spans[i][2] + 2
      const p = from < h.frames ? mean(h, from, Math.min(from + 12, h.frames), [1, 2]) : null
      const tau = ctx.qalqalah.preset_tau?.[preset] ?? ctx.qalqalah.tau
      qalqalah.push({ i, p, flagged: p !== null && p < tau && mayShow(ctx.qalqalah.status, 'qalqalah') })
    })

  const gemination: Reading[] = []
  if (ctx.gemination && spans.length)
    for (const i of input.geminate ?? []) {
      const h = input.heads.gem
      const [, from, to] = spans[i]
      const p = mean(h, from, Math.min(h.frames, Math.max(from + 1, to)), [1])
      const tau = ctx.gemination.preset_tau?.[preset] ?? ctx.gemination.tau
      gemination.push({ i, p, flagged: p < tau && mayShow(ctx.gemination.status, 'gemination') })
    }

  return { path, pathWord, sites, words, spans, shortVowelMedian: median, madd, qalqalah, gemination }
}
