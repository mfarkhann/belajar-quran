// Follows the learner's place in the text: which ayah, and whether its end was reached. It decides when one take
// ends and the next begins, and which part of the audio is the recitation. It never marks a word as wrong or
// right: only the engine (src/feedback) does, on the take that this module cuts out.

export interface Heard {
  id: number
  firstMs: number
  lastMs: number
}
export interface Place {
  /** Units of the text reached, counted from the text's start. */
  reached: number
  /** Differences per heard unit: 0 is a perfect match. */
  misfit: number
  /** Where in the take the recitation starts: 0, or the end of a pause (an opening basmalah, a second try). */
  startMs: number
}

/** Above this the text was not followed. It gates whether a take is read at all, never a word. */
export const MAX_MISFIT = 0.45

const sounds = (ids: number[]) => ids.filter((u) => u > 1)

/** Where the sounds start again after a gap: a pause, or a long vowel, which then never fits better as a start. */
export function restarts(heard: Heard[]): number[] {
  const out: number[] = []
  for (let i = 1; i < heard.length; i++) {
    const gap = heard[i].firstMs - heard[i - 1].lastMs
    if (gap >= 600) out.push(heard[i].firstMs - Math.min(500, gap / 2))
  }
  return out
}

/** The prefix of `text` closest to all of `heard`. */
function closestPrefix(heard: number[], text: number[]): { reached: number; differences: number } {
  let row = Array.from({ length: text.length + 1 }, (_, j) => j)
  for (let i = 1; i <= heard.length; i++) {
    const next = [i]
    for (let j = 1; j <= text.length; j++)
      next[j] = Math.min(row[j - 1] + (heard[i - 1] === text[j - 1] ? 0 : 1), row[j] + 1, next[j - 1] + 1)
    row = next
  }
  let reached = 0
  for (let j = 1; j < row.length; j++) if (row[j] < row[reached]) reached = j
  return { reached, differences: row[reached] }
}

export function follow(heard: Heard[], text: number[]): Place {
  const target = sounds(text)
  let best: Place = { reached: 0, misfit: 1, startMs: 0 }
  for (const startMs of [0, ...restarts(heard).slice(-6)]) {
    const ids = sounds(heard.filter((h) => h.firstMs >= startMs).map((h) => h.id))
    if (!ids.length) continue
    const p = closestPrefix(ids, target.slice(0, ids.length * 2 + 8))
    const misfit = p.differences / ids.length
    // A later start must fit clearly better: going on after a pause is the usual case.
    if (startMs === 0 || misfit < best.misfit - 0.15) best = { reached: p.reached, misfit, startMs }
  }
  return best
}

/** How many ayat ended where the learner stopped: 0 when they stopped inside one. */
export function ayatFinished(place: Place, lengths: number[]): number {
  if (place.misfit > MAX_MISFIT) return 0
  let end = 0
  for (let n = 0; n < lengths.length; n++) {
    end += lengths[n]
    if (Math.abs(place.reached - end) <= Math.min(2, Math.floor(lengths[n] / 4))) return n + 1
  }
  return 0
}

export const unitCount = (units: number[]) => sounds(units).length

export interface Stop {
  /** Ayat passed over before the ones heard. */
  skipped: number
  finished: number
  place: Place
}

/** Where the learner stopped: at the end of the expected ayah or, when they passed over some, of a later one. */
export function findStop(heard: Heard[], texts: number[][]): Stop | null {
  const lengths = texts.map(unitCount)
  for (let skipped = 0; skipped < texts.length; skipped++) {
    const place = follow(heard, texts.slice(skipped).flat())
    const finished = ayatFinished(place, lengths.slice(skipped))
    // Passing over an ayah is unusual: a later one must fit clearly.
    if (finished && (skipped === 0 || place.misfit <= 0.3)) return { skipped, finished, place }
  }
  return null
}

export interface Spot {
  /** Which of the texts the learner is in. */
  ayah: number
  /** Words of it said so far. */
  words: number
}

/** The words said so far, so that their text can open. It says nothing about how they were said. */
export function wordsSaid(heard: Heard[], texts: { units: number[]; words: number[] }[]): Spot | null {
  const place = follow(heard, texts.flatMap((t) => t.units))
  if (place.misfit > MAX_MISFIT) return null
  let left = place.reached
  let spot: Spot | null = null
  for (let ayah = 0; ayah < texts.length && left > 0; ayah++) {
    const words = texts[ayah].words.filter((_, i) => texts[ayah].units[i] > 1)
    // A word is said once its last sound is: the next sound, if there is one, belongs to another word.
    const said = left >= words.length ? words[words.length - 1] + 1 : words[left] === words[left - 1] ? words[left - 1] : words[left - 1] + 1
    if (said > 0) spot = { ayah, words: said }
    left -= words.length
  }
  return spot
}
