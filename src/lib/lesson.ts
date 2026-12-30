// Which tajwid rules the child is given today, worked out from what was read so far.
import { dateKey, learned } from './daily'
import type { Kid } from './daily'
import { getState, recordLesson } from './store'
import { RULES, dayLesson, examples, taught } from './tajwid'
import type { Example, Marked } from './tajwid'

export interface Material {
  all: Example[]
  /** The examples in what the child has read. */
  found: Example[]
  today: string[]
  earlier: string[]
}

const kinds = (list: Example[]) => new Set(list.map((e) => e.rule)).size

function readSoFar(all: Example[], kid: Kid, date: string): Example[] {
  const within = (keys: Set<string>) => all.filter((e) => keys.has(e.key))
  // What was read up to today; at the very start, what the child knows and today's ayat; else what the app has.
  const read = within(new Set(Object.keys(kid.ayat)))
  if (kinds(read) >= 3) return read
  const tasks = kid.days[date]?.tasks
  const known = within(new Set([...Object.keys(kid.ayat), ...learned(kid), ...(tasks?.fresh ?? []), ...(tasks?.review ?? [])]))
  return kinds(known) >= 3 ? known : all
}

/** Today's lesson. It is written down the first time, so that it stays the same all day. */
export async function prepareLesson(): Promise<Material> {
  const all = examples((await import('../data/tajwid.json')).default as unknown as Marked[])
  const { kid } = getState()
  const date = dateKey()
  const found = readSoFar(all, kid, date)
  const today = dayLesson(found, kid.days, date)
  if (!kid.days[date]?.lesson) recordLesson(today)
  return { all, found, today, earlier: [...taught(kid.days, date).keys()].filter((r) => RULES[r]) }
}
