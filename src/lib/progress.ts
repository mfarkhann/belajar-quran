export interface SessionRecord {
  date: string
  scope: string
  accuracy: number
}
const KEY = 'hafalan-progress-v1'

export function loadProgress(): SessionRecord[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) || '[]')
  } catch {
    return []
  }
}

export function saveSession(r: SessionRecord) {
  const all = loadProgress()
  all.push(r)
  localStorage.setItem(KEY, JSON.stringify(all.slice(-500)))
}

export function stats(all: SessionRecord[]) {
  const days = new Set(all.map((r) => r.date))
  let streak = 0
  const d = new Date()
  if (!days.has(d.toISOString().slice(0, 10))) d.setDate(d.getDate() - 1)
  while (days.has(d.toISOString().slice(0, 10))) {
    streak++
    d.setDate(d.getDate() - 1)
  }
  const stars = all.reduce((n, r) => n + (r.accuracy >= 0.9 ? 3 : r.accuracy >= 0.7 ? 2 : 1), 0)
  return { sessions: all.length, streak, stars }
}
