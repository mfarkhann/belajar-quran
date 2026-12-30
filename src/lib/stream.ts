// Plays many short files as one long sound. A phone with its screen off soon puts a page to sleep once it is silent,
// and between two files it is: one stream that never ends in between keeps going. It needs Media Source for MP3;
// without it (iPhone), the player in Listen.tsx goes from file to file.
const TYPE = 'audio/mpeg'
const AHEAD = 120 // seconds kept ready, for a slow connection while the screen is off
const BEHIND = 20 // seconds kept after they were heard; a browser holds only a few MB

export const canStream = () => typeof MediaSource !== 'undefined' && MediaSource.isTypeSupported(TYPE)

export interface Source<T> {
  /** The file after this one, or null at the end. */
  next: (at: T) => T | null
  url: (at: T) => string
  /** Another file is heard now. */
  onChange: (at: T) => void
  onEnd: () => void
  onError: () => void
}

/** Makes the player ready to play from the given file on. Returns what stops it. */
export function stream<T>(audio: HTMLAudioElement, first: T, source: Source<T>): () => void {
  const media = new MediaSource()
  const address = URL.createObjectURL(media)
  const parts: { start: number; at: T }[] = []
  let todo: T | null = first
  let heard: T | null = null
  let busy = false
  let over = false
  let retryAt = 0
  let buffer: SourceBuffer | undefined
  const end = () => (buffer?.buffered.length ? buffer.buffered.end(buffer.buffered.length - 1) : 0)
  const silent = () => audio.readyState < HTMLMediaElement.HAVE_FUTURE_DATA // nothing left to play
  const idle = (b: SourceBuffer, change: () => void) =>
    new Promise<void>((resolve, reject) => {
      b.addEventListener('updateend', () => resolve(), { once: true })
      b.addEventListener('error', () => reject(new Error('This file is not MP3.')), { once: true })
      change()
    })
  const fill = async () => {
    if (busy || over || !buffer || Date.now() < retryAt) return
    busy = true
    try {
      while (todo && !over && end() - audio.currentTime < AHEAD) {
        const r = await fetch(source.url(todo))
        if (!r.ok) throw new Error(`HTTP ${r.status}`)
        const bytes = await r.arrayBuffer()
        if (over) return
        const old = audio.currentTime - BEHIND
        if (buffer.buffered.length && buffer.buffered.start(0) < old) await idle(buffer, () => buffer!.remove(0, old))
        if (over) return
        const start = end()
        await idle(buffer, () => buffer!.appendBuffer(bytes))
        if (over) return
        buffer.abort() // forgets an unfinished frame at the end of the file
        parts.push({ start, at: todo })
        todo = source.next(todo)
        tell()
      }
      if (!todo && !over && media.readyState === 'open') media.endOfStream()
    } catch {
      // What is ready goes on playing, and this file is tried again. Only silence is an error.
      retryAt = Date.now() + 3000
      if (!over && silent()) source.onError()
    } finally {
      busy = false
    }
  }
  const tell = () => {
    while (parts.length > 1 && parts[1].start <= audio.currentTime + 0.05) parts.shift()
    if (parts.length && parts[0].at !== heard) source.onChange((heard = parts[0].at))
  }
  const tick = () => {
    tell()
    void fill()
  }
  const dry = () => {
    if (retryAt && todo && !busy) {
      retryAt = 0 // the last chance before it is an error
      void fill()
    }
  }
  const ended = () => source.onEnd()
  const failed = () => source.onError()
  media.addEventListener('sourceopen', () => {
    if (over) return
    URL.revokeObjectURL(address)
    buffer = media.addSourceBuffer(TYPE)
    buffer.mode = 'sequence'
    void fill()
  }, { once: true })
  audio.addEventListener('timeupdate', tick)
  audio.addEventListener('waiting', dry)
  audio.addEventListener('ended', ended)
  audio.addEventListener('error', failed)
  audio.src = address
  return () => {
    over = true
    audio.removeEventListener('timeupdate', tick)
    audio.removeEventListener('waiting', dry)
    audio.removeEventListener('ended', ended)
    audio.removeEventListener('error', failed)
  }
}
