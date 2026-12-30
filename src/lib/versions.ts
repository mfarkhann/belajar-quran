import list from '../data/versions.json' with { type: 'json' }

export interface Feature {
  name: string
  text: string
  /** What belongs to it, shown indented. */
  items?: Feature[]
}
export interface Version {
  version: string
  date: string
  title?: string
  /** Everything the app could do in the first version; later ones list only what is new or changed. */
  features?: Feature[]
  new?: Feature[]
  changed?: Feature[]
  fixed?: Feature[]
}

/** Every version, the newest first. The README holds the same list; a test keeps them alike. */
export const VERSIONS: Version[] = list
export const LATEST = VERSIONS[0].version

const KEY = 'hafalan-versi'
/** Whether the notes of this version were opened or closed on this device. */
export function seenLatest(): boolean {
  try {
    return localStorage.getItem(KEY) === LATEST
  } catch {
    return true
  }
}
export function markSeen() {
  try {
    localStorage.setItem(KEY, LATEST)
  } catch {
    // Storage is blocked: the notice comes back at the next visit.
  }
}
