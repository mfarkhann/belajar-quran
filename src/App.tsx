import { useEffect, useState } from 'react'
import Listen from './components/Listen'
import Offline from './components/Offline'
import Parent from './components/Parent'
import Privacy from './components/Privacy'
import Recite from './components/Recite'
import Today from './components/Today'
import { dateKey, pointsOn, streak } from './lib/daily'
import { earlierDays } from './lib/progress'
import { useStore } from './lib/store'

type Tab = 'today' | 'listen' | 'recite' | 'parent'
const TABS: [Tab, string][] = [['today', '🏠 Hari ini'], ['listen', '🎧 Dengar'], ['recite', '🧠 Hafalan'], ['parent', '👨‍👩‍👧 Orang tua']]

export default function App() {
  const { kid, device } = useStore()
  const parent = device.role === 'parent'
  const [tab, setTab] = useState<Tab>(parent ? 'parent' : 'today')
  useEffect(() => {
    if (device.kidId) import('./lib/cloud').then((c) => c.connect()).catch(() => {}) // tried again at the next start
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  // The privacy page has an address of its own: /belajar-quran/#privasi
  const [privacy, setPrivacy] = useState(location.hash === '#privasi')
  useEffect(() => {
    const onHash = () => setPrivacy(location.hash === '#privasi')
    addEventListener('hashchange', onHash)
    return () => removeEventListener('hashchange', onHash)
  }, [])
  const today = dateKey()
  // Practice on the parent's phone would count as the child's.
  const tabs = parent ? TABS.filter(([t]) => t === 'parent' || t === 'listen') : TABS
  const shown = tabs.some(([t]) => t === tab) ? tab : 'parent'
  return (
    <div className="app">
      <header>
        <h1>🌙 Hafalan Quran</h1>
        <div className="stats">⭐ {pointsOn(kid, today)} poin · 🔥 {streak(kid, today, earlierDays())} hari</div>
      </header>
      {privacy ? (
        <Privacy />
      ) : (
        <>
          <nav className="tabs">
            {tabs.map(([t, label]) => (
              <button key={t} className={shown === t ? 'on' : ''} onClick={() => setTab(t)}>{label}</button>
            ))}
          </nav>
          {shown === 'today' && <Today />}
          {shown === 'listen' && <Listen />}
          {shown === 'recite' && <Recite />}
          {shown === 'parent' && <Parent />}
        </>
      )}
      <footer className="muted">
        <Offline />
        <a href={privacy ? '#' : '#privasi'}>{privacy ? '← Kembali' : 'Kebijakan privasi'}</a>
      </footer>
    </div>
  )
}
