// Compares the engine with one case of Quran Lab's engine vectors. Used by the unit test and the live check.
import { runEngine } from './engine.ts'
import type { EngineInput, Head, HeadName } from './engine.ts'

/* eslint-disable @typescript-eslint/no-explicit-any */
type Json = any

export function decodeHeads(raw: Json): Record<HeadName, Head> {
  return Object.fromEntries(
    Object.entries(raw).map(([name, h]: [string, Json]) => {
      const bytes = Uint8Array.from(atob(h.float32le_base64), (c) => c.charCodeAt(0))
      return [name, { frames: h.frames, classes: h.classes, values: new Float32Array(bytes.buffer) }]
    }),
  ) as unknown as Record<HeadName, Head>
}

function changed(calibration: string, changes: Record<string, unknown>): string {
  const json = JSON.parse(calibration)
  for (const [path, value] of Object.entries(changes)) {
    const keys = path.split('.')
    const last = keys.pop()!
    keys.reduce((o, k) => o[k], json)[last] = value
  }
  return JSON.stringify(json)
}

/** Returns every difference, as text. An empty list means that the case passes. */
export function compareCase(file: Json, c: Json, heads: Record<HeadName, Head>, calibration: string): string[] {
  const tol = file.tolerance
  const out: string[] = []
  const same = (what: string, a: unknown, b: unknown) => {
    if (JSON.stringify(a) !== JSON.stringify(b)) out.push(`${what}: ${JSON.stringify(a)} instead of ${JSON.stringify(b)}`)
  }
  const near = (what: string, a: number | null, b: number | null, t: number) => {
    if (a === null || b === null) same(what, a, b)
    else if (!(Math.abs(a - b) <= t)) out.push(`${what}: ${a} instead of ${b}`)
  }
  const clip = (x: number) => Math.min(30, Math.max(-30, x))
  const input: EngineInput = {
    heads,
    calibration: changed(calibration, c.calibration_changes ?? {}),
    context: c.context,
    units: c.input.units,
    words: c.input.words,
    lengthening: c.input.lengthening,
    geminate: c.input.geminate,
    optIn: c.opt_in,
  }
  for (const preset of file.presets.sites as string[]) {
    const r = runEngine({ ...input, preset })
    same('path', r.path, c.path)
    same('path_word', r.pathWord, c.path_word)
    same('spans', r.spans, c.spans)
    same('site count', r.sites.length, c.sites.length)
    c.sites.forEach((s: Json, n: number) => {
      const g = r.sites[n]
      const at = `${preset} site ${s.i}`
      same(`${at} place`, [g.i, g.window, g.word], [s.i, s.window, s.word])
      same(`${at} classes`, Object.keys(g.classes).sort(), Object.keys(s.classes).sort())
      for (const [cls, e] of Object.entries(s.classes) as [string, Json][]) {
        const x = g.classes[cls]
        if (!x) continue
        same(`${at} ${cls} alternative`, x.alternative, e.alternative)
        near(`${at} ${cls} log_probs`, clip(x.llrA), e.llr_log_probs, tol.llr)
        near(`${at} ${cls} inter1`, clip(x.llrB), e.llr_inter1, tol.llr)
        near(`${at} ${cls} fused`, x.fused, e.fused, tol.llr)
      }
      same(`${at} flags`, { classes: g.flagged, site_class: g.siteClass }, s.flagged[preset])
    })
    same(
      `${preset} must_flag`,
      r.sites.filter((s) => s.siteClass).map((s) => [s.i, s.siteClass]),
      c.must_flag[preset],
    )
    if (!file.presets.lengthening.includes(preset)) continue
    near('median', r.shortVowelMedian, c.madd.short_vowel_median_frames, tol.ratio)
    same('madd count', r.madd.length, c.madd.items.length)
    c.madd.items.forEach((m: Json, n: number) => {
      const g = r.madd[n]
      same(`${preset} madd ${m.i}`, [g.i, g.class, g.scoring, g.aaredAtStop], [m.i, m.class, m.scoring, m.aared_at_stop])
      near(`${preset} madd ${m.i} ratio`, g.ratio, m.ratio, tol.ratio)
      same(`${preset} madd ${m.i} result`, [g.count, g.flagged], [m.count?.[preset] ?? null, m.flagged[preset]])
    })
    for (const [name, got, want, key] of [
      ['qalqalah', r.qalqalah, c.qalqalah, 'p_burst'],
      ['gemination', r.gemination, c.gemination, 'p_held'],
    ] as const) {
      same(`${name} count`, got.length, want.length)
      want.forEach((w: Json, n: number) => {
        same(`${preset} ${name} ${w.i}`, [got[n].i, got[n].flagged], [w.i, w.flagged[preset]])
        near(`${preset} ${name} ${w.i} value`, got[n].p, w[key], tol.probability)
      })
    }
  }
  for (const wordPreset of file.presets.word as string[]) {
    const r = runEngine({ ...input, wordPreset })
    same('word count', r.words.length, c.words.length)
    c.words.forEach((w: Json, n: number) => {
      const g = r.words[n]
      near(`word ${w.word} fused`, g.fused, w.fused, tol.llr)
      same(`${wordPreset} word ${w.word}`, [g.word, g.class, g.flagged], [w.word, w.class, w.flagged[wordPreset]])
    })
  }
  return out
}
