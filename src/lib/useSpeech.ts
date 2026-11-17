import { useCallback, useEffect, useRef, useState } from 'react'

/* eslint-disable @typescript-eslint/no-explicit-any */
const Ctor: any =
  typeof window !== 'undefined' ? (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition : null

export const speechSupported = !!Ctor

// onTokens receives the full transcript of the current recognition session
// and whether its last part is still interim (may still change).
export function useSpeech(onTranscript: (text: string, finalPart: boolean) => void, onSessionStart: () => void) {
  const [listening, setListening] = useState(false)
  const [error, setError] = useState('')
  const rec = useRef<any>(null)
  const wanted = useRef(false)
  const cb = useRef(onTranscript)
  const startCb = useRef(onSessionStart)
  cb.current = onTranscript
  startCb.current = onSessionStart

  const begin = useCallback(() => {
    const r = new Ctor()
    r.lang = 'ar-SA'
    r.continuous = true
    r.interimResults = true
    r.onstart = () => startCb.current()
    r.onresult = (e: any) => {
      let text = ''
      let lastFinal = true
      for (let i = 0; i < e.results.length; i++) {
        text += ' ' + e.results[i][0].transcript
        lastFinal = e.results[i].isFinal
      }
      cb.current(text.trim(), lastFinal)
    }
    r.onerror = (e: any) => {
      if (e.error === 'no-speech' || e.error === 'aborted') return
      wanted.current = false
      setError(e.error === 'not-allowed' ? 'Izin mikrofon ditolak.' : `Error mikrofon: ${e.error}`)
    }
    r.onend = () => {
      if (wanted.current) begin()
      else setListening(false)
    }
    rec.current = r
    r.start()
  }, [])

  const start = useCallback(() => {
    if (!Ctor || wanted.current) return
    setError('')
    wanted.current = true
    setListening(true)
    begin()
  }, [begin])

  const stop = useCallback(() => {
    wanted.current = false
    rec.current?.stop()
    setListening(false)
  }, [])

  useEffect(() => () => {
    wanted.current = false
    rec.current?.abort()
  }, [])

  return { listening, error, start, stop }
}
