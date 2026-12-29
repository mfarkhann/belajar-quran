import { useState } from 'react'
import { newKid } from '../lib/daily'
import { change, getState, newId, replaceKid, setDevice, useStore } from '../lib/store'
import type { Child } from '../lib/cloud'

const cloud = () => import('../lib/cloud')

/** Connects this phone with the family code of the other apps, and says whose phone it is. */
export default function Family() {
  const { kid, device, sync } = useStore()
  const [code, setCode] = useState('')
  const [name, setName] = useState(kid.name)
  const [found, setFound] = useState<{ family: string; children: Child[] } | null>(null)
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  const search = async () => {
    setBusy(true)
    setMessage('')
    setFound(null)
    try {
      const f = await (await cloud()).findFamily(code)
      if (f) setFound(f)
      else setMessage('Kode keluarga tidak ditemukan. Pakai kode yang sama dengan aplikasi matematika dan munaqosyah.')
    } catch (e) {
      const text = await cloud().then((c) => c.cloudError(e)).catch(() => 'Belum ada internet. Coba lagi nanti.')
      setMessage(text)
    }
    setBusy(false)
  }
  const use = async (id: string, childName: string) => {
    // The parent's phone shows the child's record alone. A child's phone brings along what it already has, unless
    // that belongs to another child.
    const other = !!device.lastKid && device.lastKid !== id
    const practised = Object.values(kid.days).some((d) => d.read || d.listened || d.quiz)
    if (practised && (other || device.role === 'parent') && device.lastKid !== id && !confirm(`Data latihan yang ada di HP ini akan diganti dengan data ${childName}. Lanjutkan?`)) return
    if (other || device.role === 'parent') replaceKid({ ...newKid(), name: childName })
    else change(() => ({ name: childName }))
    setDevice({ family: found!.family, kidId: id, lastKid: id })
    setFound(null)
    setCode('')
    ;(await cloud()).connect()
  }
  const leave = async () => {
    if (!confirm('Putuskan sinkron di HP ini? Data di HP ini tetap ada.')) return
    ;(await cloud()).disconnect()
    setDevice({ family: undefined, kidId: undefined })
  }
  const role = (r: 'child' | 'parent') => {
    if (r === device.role) return
    if (r === 'child' && getState().device.kidId && !confirm('Pakai HP ini untuk latihan anak? Latihan di HP ini akan tercatat atas nama anak.')) return
    setDevice({ role: r })
  }

  return (
    <div className="card">
      <h2>Keluarga</h2>
      <p>HP ini dipakai oleh:</p>
      <div className="actions">
        <button className={device.role === 'child' ? 'on' : ''} aria-pressed={device.role === 'child'} onClick={() => role('child')}>👧 Anak</button>
        <button className={device.role === 'parent' ? 'on' : ''} aria-pressed={device.role === 'parent'} onClick={() => role('parent')}>👨‍👩‍👧 Orang tua</button>
      </div>
      {device.kidId ? (
        <>
          <p>
            Tersambung sebagai <b>{kid.name}</b>.{' '}
            {sync.state === 'ok' ? '✅ Tersinkron' : sync.state === 'failed' ? <span className="err">{sync.error}</span> : 'Menghubungkan…'}
          </p>
          <div className="actions">
            <button onClick={async () => (await cloud()).connect()}>Sinkron sekarang</button>
            <button onClick={leave}>Putuskan</button>
          </div>
        </>
      ) : (
        <>
          <p className="muted">Masukkan kode keluarga di HP anak dulu, lalu di HP orang tua. Kodenya sama dengan aplikasi matematika dan munaqosyah.</p>
          <div className="actions">
            <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="kode keluarga" aria-label="Kode keluarga" autoCapitalize="none" autoComplete="off" spellCheck={false} />
            <button className="primary" onClick={search} disabled={busy || code.trim().length < 4}>{busy ? 'Mencari…' : 'Hubungkan'}</button>
          </div>
          {message && <p className="err">{message}</p>}
          {found && (
            <>
              <p><b>Pilih anak:</b></p>
              <div className="actions">
                {/* A parent can only follow a child who already practised here. */}
                {found.children.filter((c) => c.here || device.role === 'child').map((c) => (
                  <button key={c.id} onClick={() => use(c.id, c.name)}>{c.name}</button>
                ))}
              </div>
              {device.role === 'child' ? (
                <div className="actions quiz-actions">
                  <input value={name} onChange={(e) => setName(e.target.value)} maxLength={20} placeholder="nama panggilan" aria-label="Nama panggilan" />
                  <button onClick={() => use('h' + newId(), name.trim())} disabled={!name.trim()}>Tambah anak baru</button>
                </div>
              ) : (
                !found.children.some((c) => c.here) && <p className="muted">Belum ada data anak. Hubungkan HP anak dulu.</p>
              )}
            </>
          )}
        </>
      )}
    </div>
  )
}
