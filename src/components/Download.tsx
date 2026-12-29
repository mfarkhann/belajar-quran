import { useEffect } from 'react'
import { ALL, JUZ30, download, hasAll, look, removeDownloads, sizeOf, stopDownload, useDownloads } from '../lib/audio'

const mb = (n: number | null) => (n === null ? '' : n >= 1000 ? ` (${(n / 1000).toFixed(1).replace('.', ',')} GB)` : ` (${n < 10 ? n.toFixed(1).replace('.', ',') : Math.round(n)} MB)`)

/** Keeps the chosen reciter on the device. */
export default function Download({ reciter, name, surah, surahName }: { reciter: string; name: string; surah: number; surahName: string }) {
  const d = useDownloads()
  useEffect(() => {
    look(reciter)
  }, [reciter])
  const kept = d.kept[reciter]?.size ?? 0
  const run = d.running
  const sets: [string, number[]][] = [[surahName, [surah]], ['Juz 30', JUZ30], ['Seluruh Al-Qur’an', ALL]]
  return (
    <details className="card download">
      <summary>⬇️ Unduh suara {name} untuk didengar tanpa internet</summary>
      {run ? (
        <>
          <progress max={run.total || 1} value={run.done} aria-label="Unduhan" />
          <p className="muted">{run.done} dari {run.total} ayat. Biarkan aplikasi terbuka sampai selesai.</p>
          <button onClick={stopDownload}>⏸ Hentikan dulu</button>
        </>
      ) : (
        <div className="actions">
          {sets.map(([label, surahs]) =>
            hasAll(d, reciter, surahs) ? (
              <span key={label} className="kept">✓ {label} tersimpan</span>
            ) : (
              <button key={label} onClick={() => download(reciter, surahs)}>{label}{mb(sizeOf(reciter, surahs))}</button>
            ),
          )}
        </div>
      )}
      {d.error && <p className="err">{d.error}</p>}
      {kept > 0 && !run && (
        <p className="muted">
          {kept} ayat {name} tersimpan di perangkat ini.{' '}
          <button className="small" onClick={() => confirm(`Hapus semua suara ${name} yang diunduh?`) && removeDownloads(reciter)}>Hapus</button>
        </p>
      )}
      <p className="muted">Sebaiknya pakai Wi-Fi. Unduhan yang terhenti bisa dilanjutkan dengan menekan tombolnya lagi.</p>
    </details>
  )
}
