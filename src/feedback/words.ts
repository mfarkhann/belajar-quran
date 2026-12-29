// Turns the engine's flags into what the screen shows: per word, what was heard against what the ayah has.
import type { EngineResult } from './engine'

export interface WordFlag {
  word: number
  notes: string[]
}

const VOWELS: Record<number, string> = {
  31: 'a pendek',
  32: 'i pendek',
  33: 'u pendek',
  34: 'a panjang',
  35: 'i panjang',
  36: 'u panjang',
}

export function wordFlags(r: EngineResult, tokenName: (id: number) => string | null): WordFlag[] {
  const name = (u: number) => VOWELS[u] ?? (u === 30 ? 'dengung ikhfa' : (tokenName(u) ?? '?'))
  const say = (units: number[]) => (units.length ? units.map(name).join(' + ') : 'tidak terdengar')
  const out = new Map<number, string[]>()
  const add = (word: number, note: string) => out.set(word, [...(out.get(word) ?? []), note])
  for (const s of r.sites)
    if (s.siteClass) add(s.word, `Terdengar ${say(s.classes[s.siteClass].alternative)}, di ayat ${say(s.window)}`)
  for (const w of r.words) if (w.flagged && !out.has(w.word)) add(w.word, 'Kata ini terdengar berbeda dari ayat')
  return [...out].sort((a, b) => a[0] - b[0]).map(([word, notes]) => ({ word, notes }))
}
