import { useEffect, useState } from 'react'
import { prepareOffline } from '../lib/offline'
import type { OfflineState } from '../lib/offline'

let running = false

/** One line that says whether the app already works without a connection. */
export default function Offline() {
  const [state, setState] = useState<OfflineState | null>(null)
  useEffect(() => {
    const go = () => {
      if (running) return
      running = true
      prepareOffline(setState).finally(() => (running = false))
    }
    go()
    addEventListener('online', go)
    return () => removeEventListener('online', go)
  }, [])
  if (!state || !import.meta.env.PROD) return null
  if (state.step === 'ready') return <p className="muted">✓ Bisa dipakai tanpa internet</p>
  if (state.step === 'failed') return <p className="muted">Belum siap dipakai tanpa internet. Buka lagi saat ada sambungan.</p>
  return (
    <p className="muted">
      Menyiapkan pemakaian tanpa internet: {state.step === 'text' ? `teks surat ${state.done}/${state.total}` : 'model bacaan (sekitar 56 MB)'}…
    </p>
  )
}
