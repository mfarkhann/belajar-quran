import { useState } from 'react'
import type { Kid } from '../lib/daily'
import { AUDIO_FAILED, audioUrl, describe } from '../lib/quran'
import type { Chapter } from '../lib/quran'
import { useStore } from '../lib/store'

/** The ayat that were marked most often. */
export default function MarkedAyat({ kid, chapters, title, note }: { kid: Kid; chapters: Chapter[]; title: string; note: string }) {
  const { device } = useStore()
  const [error, setError] = useState('')
  const list = Object.entries(kid.ayat).filter(([, r]) => r.marked).sort((a, b) => b[1].marked - a[1].marked || b[1].t - a[1].t).slice(0, 10)
  return (
    <div className="card">
      <h2>{title}</h2>
      {list.length ? (
        <table>
          <tbody>
            {list.map(([k, r]) => (
              <tr key={k}>
                <td>{describe([k], chapters)}<small className="muted"> ditandai {r.marked} dari {r.times} kali{r.last ? '' : ', terakhir tanpa tanda'}</small></td>
                <td><button className="small" aria-label="Dengar" onClick={() => {
                  const a = new Audio(audioUrl(device.reciter, k))
                  a.onerror = () => setError(AUDIO_FAILED)
                  a.play().catch(() => {})
                }}>🔊</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p className="muted">Belum ada ayat yang ditandai.</p>
      )}
      {error && <p className="err">{error}</p>}
      <p className="muted">{note}</p>
    </div>
  )
}
