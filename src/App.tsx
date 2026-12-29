import { useEffect, useState } from 'react'
import Listen from './components/Listen'
import Privacy from './components/Privacy'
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
  // The privacy page has an address of its own: /belajar-quran/#privasi
  const [privacy, setPrivacy] = useState(location.hash === '#privasi')
  useEffect(() => {
    const onHash = () => setPrivacy(location.hash === '#privasi')
    addEventListener('hashchange', onHash)
    return () => removeEventListener('hashchange', onHash)
  }, [])
  return (
    <div className="app">
      <header>
        <h1>🌙 Hafalan Quran</h1>
        <div className="stats">⭐ {s.stars} · 🔥 {s.streak} hari · ✅ {s.sessions} sesi</div>
      </header>
      {privacy ? (
        <Privacy />
      ) : (
        <>
          <nav className="tabs">
            <button className={tab === 'listen' ? 'on' : ''} onClick={() => setTab('listen')}>🎧 Dengar</button>
            <button className={tab === 'recite' ? 'on' : ''} onClick={() => setTab('recite')}>🧠 Hafalan</button>
          </nav>
          {tab === 'listen' ? <Listen /> : <Recite onSaved={() => setS(stats(loadProgress()))} />}
        </>
      )}
      <footer className="muted">
        <a href={privacy ? '#' : '#privasi'}>{privacy ? '← Kembali' : 'Kebijakan privasi'}</a>
      </footer>
    </div>
  )
}
