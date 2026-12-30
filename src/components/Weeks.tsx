import { addDays, dateKey, pointsOn, weekDates, weekPoints } from '../lib/daily'
import type { Kid } from '../lib/daily'

const DAYS = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min']
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des']
const num = (n: number) => n.toLocaleString('id-ID')
const short = (date: string) => `${Number(date.slice(8))} ${MONTHS[Number(date.slice(5, 7)) - 1]}`

/** Today, this week and the week before, in three numbers. */
export function PointStats({ kid }: { kid: Kid }) {
  const today = dateKey()
  const now = weekPoints(kid, today)
  const before = weekPoints(kid, today, 1)
  return (
    <>
      <div className="stat-row">
        <div><b>⭐ {num(pointsOn(kid, today))}</b><span>hari ini</span></div>
        <div><b>📆 {num(now)}</b><span>minggu ini</span></div>
        <div><b>{num(before)}</b><span>minggu lalu</span></div>
      </div>
      <p className="muted">
        {!now && !before
          ? 'Ayo kumpulkan poin pertama minggu ini!'
          : !before
            ? 'Minggu ini sudah mulai mengumpulkan poin. Hebat!'
            : now > before
              ? `Naik ${num(now - before)} poin dari minggu lalu. Masya Allah! 🚀`
              : now === before
                ? 'Sudah sama dengan minggu lalu. Sedikit lagi lewat! 💪'
                : `${num(before - now)} poin lagi untuk menyamai minggu lalu. Ayo! 💪`}
      </p>
    </>
  )
}

/** The points of each day of this week, Monday to Sunday. */
export function WeekChart({ kid }: { kid: Kid }) {
  const today = dateKey()
  const days = weekDates(today).map((d) => ({ d, points: pointsOn(kid, d) }))
  return (
    <div className="week">
      {days.map(({ d, points }, i) => (
        <div key={d} className={d === today ? 'now' : ''}>
          <small>{points || ''}</small>
          <i style={{ height: `${Math.max(points ? 6 : 2, (80 * points) / 300)}px` }} />
          <small>{DAYS[i]}</small>
        </div>
      ))}
    </div>
  )
}

/** The points of the last eight weeks, this one first. */
export function EightWeeks({ kid }: { kid: Kid }) {
  const today = dateKey()
  const weeks = Array.from({ length: 8 }, (_, w) => ({ from: weekDates(today, w)[0], points: weekPoints(kid, today, w) }))
  const most = Math.max(1, ...weeks.map((w) => w.points))
  return (
    <div className="weeks">
      {weeks.map(({ from, points }, w) => (
        <div key={from}>
          <span>{w === 0 ? 'Minggu ini' : w === 1 ? 'Minggu lalu' : `${short(from)} – ${short(addDays(from, 6))}`}</span>
          <div className="bar"><i style={{ width: `${(100 * points) / most}%` }} /></div>
          <small>{num(points)}</small>
        </div>
      ))}
    </div>
  )
}
