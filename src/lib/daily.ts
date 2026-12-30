// The daily tasks and their points. Everything is worked out from what was done, so the child's phone and the
// parent's phone always show the same numbers. Points are for doing the work: automatic marks never take any away.

/** Ayat in each surah. */
export const AYAT = [7,286,200,176,120,165,206,75,129,109,123,111,43,52,99,128,111,110,98,135,112,78,118,64,77,227,93,88,69,60,34,30,73,54,45,83,182,88,75,85,54,53,89,59,37,35,38,29,18,45,60,49,62,55,78,96,29,22,24,13,14,11,11,18,12,12,30,52,52,44,28,28,20,56,40,31,50,40,46,42,29,19,36,25,22,17,19,26,30,20,15,21,11,8,8,19,5,8,8,11,11,8,3,9,5,4,7,3,6,3,5,4,5,6]

export interface Plan {
  /** Surahs the child already knows. */
  known: number[]
  /** The surah being memorised. */
  surah: number
  /** New ayat a day. */
  fresh: number
  /** Ayat to review a day. */
  review: number
  t: number
}
export interface Tasks {
  fresh: string[]
  review: string[]
  t: number
}
export interface Quiz {
  kind: 'next' | 'tajwid'
  points: number
  right: number
  asked: number
  total: number
}
export interface Day {
  tasks?: Tasks
  listened?: Record<string, 1>
  read?: Record<string, 1>
  quiz?: Record<string, Quiz>
  /** The tajwid rules this day's lesson shows. */
  lesson?: string[]
  /** The ones of them that were read. */
  tajwid?: string[]
}
export interface AyahRecord {
  /** Last time it was read and checked. */
  t: number
  times: number
  /** How many of those times had a marked word, and how many words were marked the last time. */
  marked: number
  last: number
}
export interface Kid {
  name: string
  plan: Plan
  days: Record<string, Day>
  ayat: Record<string, AyahRecord>
  /** What the parent decided after listening. */
  surahs: Record<string, { grade: 'ok' | 'again' | ''; t: number }>
}

export const newKid = (): Kid => ({
  name: '',
  plan: { known: [1], surah: 114, fresh: 3, review: 10, t: 0 },
  days: {},
  ayat: {},
  surahs: {},
})

export const dateKey = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
export function addDays(date: string, n: number): string {
  const [y, m, d] = date.split('-').map(Number)
  return dateKey(new Date(y, m - 1, d + n))
}

const surahKeys = (s: number) => Array.from({ length: AYAT[s - 1] }, (_, i) => `${s}:${i + 1}`)

/** Every ayah the child has memorised: the surahs of the plan, and the new ayat read on their day. */
export function learned(kid: Kid): Set<string> {
  const out = new Set(kid.plan.known.flatMap(surahKeys))
  for (const day of Object.values(kid.days)) for (const k of day.tasks?.fresh ?? []) if (day.read?.[k]) out.add(k)
  return out
}

/** Juz 30 is memorised from An-Nas back to An-Naba, the rest of the Quran forwards. */
const following = (s: number) => (s > 78 ? s - 1 : s < 77 ? s + 1 : 0)

export function freshAyat(kid: Kid, known: Set<string>): string[] {
  for (let s = kid.plan.surah, n = 0; s && n < 114; s = following(s), n++) {
    // An ayah the checker could not follow comes back, together with new ones, so that it never blocks the way.
    const left = surahKeys(s).filter((k) => !known.has(k))
    if (left.length) return left.slice(0, kid.plan.fresh)
  }
  return []
}

const DAY = 86_400_000

/** Surahs up to this long are reviewed whole: every surah of juz 30, and most of juz 29. */
const WHOLE = 60

/**
 * Whole surahs: the ones read longest ago, sooner when words were marked or the parent asked. The first is given even
 * when it is longer than the ayat a day of the plan; others are added only while they fit in it. Longer surahs come in
 * passages of the plan's size.
 */
export function reviewAyat(kid: Kid, known: Set<string>): string[] {
  const units = new Map<string, string[]>()
  for (const k of known) {
    const [s, a] = k.split(':').map(Number)
    const id = AYAT[s - 1] <= WHOLE ? `${s}` : `${s}:${Math.floor((a - 1) / kid.plan.review)}`
    units.set(id, [...(units.get(id) ?? []), k])
  }
  const at = (k: string) => k.split(':').map(Number)
  const order = [...units.values()]
    .map((keys) => {
      const records = keys.map((k) => kid.ayat[k])
      // Two thirds read count as reviewed, as for the points: a few ayat that were never followed do not bring the
      // surah back every day.
      let due = records.map((r) => r?.t ?? 0).sort((x, y) => x - y)[Math.floor(records.length / 3)]
      if (records.some((r) => r?.last)) due -= 3 * DAY
      if (kid.surahs[keys[0].split(':')[0]]?.grade === 'again') due -= 30 * DAY
      return { keys: keys.sort((x, y) => at(x)[1] - at(y)[1]), due, begun: records.filter(Boolean).length / keys.length }
    })
    // Among those never reviewed, one that was begun is finished first.
    .sort((x, y) => x.due - y.due || y.begun - x.begun || at(y.keys[0])[0] - at(x.keys[0])[0] || at(x.keys[0])[1] - at(y.keys[0])[1])
  const out: string[] = []
  for (const { keys } of order) if (!out.length || out.length + keys.length <= kid.plan.review) out.push(...keys)
  return out
}

/**
 * A day begun with an earlier version may hold pieces of surahs. Unless its review is finished, the longest of them is
 * given whole instead, with the day's whole surahs that still fit.
 */
function uncut(kid: Kid, date: string, tasks: Tasks, now: number): Tasks {
  const read = kid.days[date]?.read ?? {}
  if (tasks.review.filter((k) => read[k]).length >= (tasks.review.length * 2) / 3) return tasks
  // What was known this morning: today's new ayat do not make a surah look cut.
  const known = learned({ ...kid, days: { ...kid.days, [date]: {} } })
  const surahs = [...new Set(tasks.review.map((k) => Number(k.split(':')[0])))].map((s) => {
    const all = surahKeys(s).filter((k) => known.has(k))
    return { s, all, cut: AYAT[s - 1] <= WHOLE && all.some((k) => !tasks.review.includes(k)) }
  })
  const lead = surahs.filter((x) => x.cut).sort((x, y) => y.all.length - x.all.length)[0]
  if (!lead) return tasks
  const review = [...lead.all]
  for (const x of surahs) if (!x.cut && review.length + x.all.length <= kid.plan.review) review.push(...x.all)
  return { ...tasks, review, t: now }
}

/** Today's tasks. They stay as they are once begun; a plan changed before that makes new ones. */
export function tasksFor(kid: Kid, date: string, now: number): Tasks {
  const day = kid.days[date]
  const old = day?.tasks
  if (old) {
    const begun = [...old.fresh, ...old.review].some((k) => day.read?.[k] || day.listened?.[k])
    if (begun || kid.plan.t <= old.t) return uncut(kid, date, old, now)
  }
  const known = learned(kid)
  return { fresh: freshAyat(kid, known), review: reviewAyat(kid, known), t: now }
}

/** The ayat of a task in parts of one surah each, every part without gaps. */
export function parts(keys: string[]): string[][] {
  const surahs = new Map<string, number[]>()
  for (const k of keys) {
    const [s, a] = k.split(':')
    surahs.set(s, [...(surahs.get(s) ?? []), Number(a)])
  }
  const out: string[][] = []
  for (const [s, ayat] of surahs)
    ayat.sort((x, y) => x - y).forEach((a, i) => {
      if (i && ayat[i - 1] === a - 1) out[out.length - 1].push(`${s}:${a}`)
      else out.push([`${s}:${a}`])
    })
  return out
}

export type Step = 'listen' | 'fresh' | 'review' | 'next' | 'tajwid'
export const MAX = { listen: 30, fresh: 60, review: 50, next: 50, tajwid: 40, bonus: 30, extra: 40 }
export const QUESTIONS = { next: 5, tajwid: 10 }
/** What a right answer to "continue the ayah" gives: less when the surah was shown, half when words were. */
export const nextPoints = (place: boolean, words: boolean) => 10 - (place ? 2 : 0) - (words ? 5 : 0)
export const toListen = (t: Tasks) => (t.fresh.length ? t.fresh : t.review)

export interface Score {
  /** Points of each task the day has. */
  steps: Partial<Record<Step, { points: number; done: boolean }>>
  bonus: number
  extra: number
  total: number
}

export function score(day: Day | undefined): Score {
  const steps: Score['steps'] = {}
  const t = day?.tasks
  const count = (keys: string[], got?: Record<string, 1>) => keys.filter((k) => got?.[k]).length
  const add = (step: Step, keys: string[], got: Record<string, 1> | undefined, share: number) => {
    if (!keys.length) return
    const n = count(keys, got)
    steps[step] = { points: Math.round((MAX[step] * n) / keys.length), done: n >= keys.length * share }
  }
  if (t) {
    add('listen', toListen(t), day?.listened, 1)
    // The checker does not always follow a child's voice, so two thirds are enough to finish.
    add('fresh', t.fresh, day?.read, 2 / 3)
    add('review', t.review, day?.read, 2 / 3)
  }
  const quizzes = Object.values(day?.quiz ?? {})
  let extra = 0
  for (const kind of ['next', 'tajwid'] as const) {
    const mine = quizzes.filter((q) => q.kind === kind).sort((a, b) => b.points - a.points)
    // Passing over the questions finishes nothing: at least half of them need an answer that was right.
    const finished = mine.filter((q) => q.asked >= q.total)
    const good = finished.filter((q) => q.right >= q.total / 2).length
    if (t || mine.length) steps[kind] = { points: Math.min(MAX[kind], mine[0]?.points ?? 0), done: (kind === 'tajwid' ? finished.length : good) > 0 }
    extra += 10 * Math.max(0, good - 1)
  }
  const given = new Set([...(t?.fresh ?? []), ...(t?.review ?? [])])
  extra = Math.min(MAX.extra, extra + 2 * Object.keys(day?.read ?? {}).filter((k) => !given.has(k)).length)
  const all = Object.values(steps)
  const bonus = t && all.length && all.every((s) => s.done) ? MAX.bonus : 0
  return { steps, bonus, extra, total: all.reduce((n, s) => n + s.points, 0) + bonus + extra }
}

export const pointsOn = (kid: Kid, date: string) => score(kid.days[date]).total

/** The days of a week, Monday first; `back` counts the weeks before this one. */
export function weekDates(today: string, back = 0): string[] {
  const [y, m, d] = today.split('-').map(Number)
  const monday = addDays(today, -((new Date(y, m - 1, d).getDay() + 6) % 7) - 7 * back)
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i))
}
export const weekPoints = (kid: Kid, today: string, back = 0) => weekDates(today, back).reduce((n, d) => n + pointsOn(kid, d), 0)

/** Days in a row with points, up to today or yesterday. `before` holds the days practised in earlier versions. */
export function streak(kid: Kid, today: string, before: Set<string>): number {
  const active = (d: string) => before.has(d) || pointsOn(kid, d) > 0
  let d = active(today) ? today : addDays(today, -1)
  let n = 0
  for (; active(d); d = addDays(d, -1)) n++
  return n
}

/** Brings two copies together: nothing that was done on either phone is lost. */
export function merge(a: Kid, b: Partial<Kid>): Kid {
  const newer = <T extends { t: number }>(x: Record<string, T>, y: Record<string, T> = {}) => {
    const out = { ...x }
    for (const [k, v] of Object.entries(y)) if (!out[k] || v.t > out[k].t) out[k] = v
    return out
  }
  const days = { ...a.days }
  for (const [d, r] of Object.entries(b.days ?? {})) {
    const l = days[d] ?? {}
    const quiz = { ...l.quiz }
    for (const [id, q] of Object.entries(r.quiz ?? {})) if (!quiz[id] || q.asked > quiz[id].asked) quiz[id] = q
    const tajwid = [...new Set([...(l.tajwid ?? []), ...(r.tajwid ?? [])])]
    days[d] = {
      listened: { ...l.listened, ...r.listened },
      read: { ...l.read, ...r.read },
      quiz,
      ...(tajwid.length ? { tajwid } : {}),
      ...(l.lesson || r.lesson ? { lesson: l.lesson ?? r.lesson } : {}),
      ...(l.tasks || r.tasks ? { tasks: !r.tasks || (l.tasks && l.tasks.t >= r.tasks.t) ? l.tasks : r.tasks } : {}),
    }
  }
  return {
    name: a.name || b.name || '',
    plan: b.plan && b.plan.t > a.plan.t ? b.plan : a.plan,
    days,
    ayat: newer(a.ayat, b.ayat),
    surahs: newer(a.surahs, b.surahs),
  }
}

/** Pairs of ayat for "continue the ayah": both memorised, and the first one found only once among them. */
export function nextPairs(known: Set<string>, text: Map<string, string>): [string, string][] {
  const seen = new Map<string, number>()
  for (const k of known) seen.set(text.get(k) ?? '', (seen.get(text.get(k) ?? '') ?? 0) + 1)
  const out: [string, string][] = []
  for (const k of known) {
    const [s, a] = k.split(':').map(Number)
    const next = `${s}:${a + 1}`
    if (known.has(next) && text.has(k) && text.has(next) && seen.get(text.get(k)!) === 1) out.push([k, next])
  }
  return out
}
