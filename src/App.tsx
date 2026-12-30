import { useEffect, useState } from 'react'
import About from './components/About'
import Achievements from './components/Achievements'
import Listen from './components/Listen'
import Offline from './components/Offline'
import Privacy from './components/Privacy'
import Recite from './components/Recite'
import Settings from './components/Settings'
import Today from './components/Today'
import { dateKey, pointsOn, streak } from './lib/daily'
import { earlierDays } from './lib/progress'
import { useStore } from './lib/store'
import { LATEST, VERSIONS, markSeen, seenLatest } from './lib/versions'

type Tab = 'today' | 'listen' | 'recite' | 'mine' | 'settings'
const TABS: [Tab, string][] = [['today', '🏠 Hari ini'], ['listen', '🎧 Dengar'], ['recite', '🧠 Hafalan'], ['mine', '🏅 Prestasiku'], ['settings', '⚙️ Pengaturan']]
const PARENT_TABS: [Tab, string][] = [['mine', '🏅 Prestasi anak'], ['listen', '🎧 Dengar'], ['settings', '⚙️ Pengaturan']]

export default function App() {
  const { kid, device } = useStore()
  const parent = device.role === 'parent'
  const [tab, setTab] = useState<Tab>(!parent ? 'today' : device.kidId ? 'mine' : 'settings')
  useEffect(() => {
    if (device.kidId) import('./lib/cloud').then((c) => c.connect()).catch(() => {}) // tried again at the next start
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  // Two pages have an address of their own: /belajar-quran/#privasi and /belajar-quran/#tentang
  const [page, setPage] = useState(location.hash)
  const [seen, setSeen] = useState(seenLatest)
  useEffect(() => {
    const onHash = () => {
      setPage(location.hash)
      setSeen(seenLatest())
      scrollTo({ top: 0 })
    }
    addEventListener('hashchange', onHash)
    return () => removeEventListener('hashchange', onHash)
  }, [])
  const about = page === '#tentang'
  const privacy = page === '#privasi'
  const today = dateKey()
  // Practice on the parent's phone would count as the child's.
  const tabs = parent ? PARENT_TABS : TABS
  const shown = tabs.some(([t]) => t === tab) ? tab : 'settings'
  return (
    <div className="app">
      <header>
        <h1>🌙 Hafalan Al-Qur'an</h1>
        <div className="stats">⭐ {pointsOn(kid, today)} poin · 🔥 {streak(kid, today, earlierDays())} hari</div>
      </header>
      {privacy ? (
        <Privacy />
      ) : about ? (
        <About />
      ) : (
        <>
          {!seen && (
            <div className="card news">
              <span>✨ <b>Versi {LATEST}</b> sudah hadir.</span>
              <a href="#tentang" onClick={() => markSeen()}>{VERSIONS[0].features ? 'Lihat fiturnya' : 'Lihat yang baru'}</a>
              <button className="small" onClick={() => { markSeen(); setSeen(true) }}>Tutup</button>
            </div>
          )}
          <nav className="tabs">
            {tabs.map(([t, label]) => (
              <button key={t} className={shown === t ? 'on' : ''} onClick={() => setTab(t)}>{label}</button>
            ))}
          </nav>
          {shown === 'today' && <Today />}
          {shown === 'listen' && <Listen />}
          {shown === 'recite' && <Recite />}
          {shown === 'mine' && <Achievements />}
          {shown === 'settings' && <Settings />}
        </>
      )}
      <footer className="muted">
        <Offline />
        {privacy || about ? (
          <a href="#">← Kembali</a>
        ) : (
          <><a href="#tentang">Tentang · Versi {LATEST}</a> · <a href="#privasi">Kebijakan privasi</a></>
        )}
      </footer>
    </div>
  )
}
