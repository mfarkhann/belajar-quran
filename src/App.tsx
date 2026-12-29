import { useEffect, useState } from 'react'
import Listen from './components/Listen'
import Recite from './components/Recite'
import { loadProgress, stats } from './lib/progress'
import { getClient } from './lib/tajweed'

export default function App() {
  const [tab, setTab] = useState<'listen' | 'recite'>('listen')
  const [s, setS] = useState(() => stats(loadProgress()))
  // Downloads the model (about 56 MB, once) ahead of the first recitation.
  useEffect(() => {
    getClient().then((c) => c.prefetch()).catch(() => {}) // the recitation screen says what went wrong
  }, [])
  return (
    <div className="app">
      <header>
        <h1>🌙 Hafalan Quran</h1>
        <div className="stats">⭐ {s.stars} · 🔥 {s.streak} hari · ✅ {s.sessions} sesi</div>
      </header>
      <nav className="tabs">
        <button className={tab === 'listen' ? 'on' : ''} onClick={() => setTab('listen')}>🎧 Dengar</button>
        <button className={tab === 'recite' ? 'on' : ''} onClick={() => setTab('recite')}>🧠 Hafalan</button>
      </nav>
      {tab === 'listen' ? <Listen /> : <Recite onSaved={() => setS(stats(loadProgress()))} />}
    </div>
  )
}
