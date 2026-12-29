// Earlier versions kept a list of practice sessions. Their days still count for the streak.
export function earlierDays(): Set<string> {
  try {
    const list = JSON.parse(localStorage.getItem('hafalan-progress-v1') || '[]') as { date: string }[]
    return new Set(list.map((r) => r.date))
  } catch {
    return new Set()
  }
}
