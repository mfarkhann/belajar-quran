import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/amiri-quran/arabic.css' // has every sign of the text; not every phone's own font does
import './index.css'
import App from './App.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

// Development only: http://localhost:5173/belajar-quran/?quranlab-sample plays the model's own clips.
if (import.meta.env.DEV && new URLSearchParams(location.search).has('quranlab-sample')) import('./dev/sample')
