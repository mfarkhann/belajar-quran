import list from '../data/versions.json' with { type: 'json' }

export interface Version {
  version: string
  date: string
  new?: string[]
  changed?: string[]
  fixed?: string[]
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
