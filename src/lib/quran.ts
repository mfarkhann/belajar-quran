export interface Chapter {
  id: number
  name_arabic: string
  name_simple: string
  verses_count: number
  pages: [number, number]
}
export interface Word {
  key: string // verse_key
  text: string
  norm: string
  verseEnd?: boolean
}
export interface Verse {
  key: string
  page: number
  words: string[]
}

const API = 'https://api.quran.com/api/v4'

// The text is kept on the device, one surah at a time, so that it opens without a connection.
const STORE = 'teks-quran-v1'
const stored = (name: string) => new URL(`${import.meta.env.BASE_URL}teks/${name}`, location.href).href

/** From the device, or else from quran.com and then kept. A browser that keeps nothing still gets the text. */
async function kept<T>(name: string, load: () => Promise<T>): Promise<T> {
  const cache = await globalThis.caches?.open(STORE).catch(() => undefined)
  const hit = await cache?.match(stored(name))
  if (hit) return hit.json()
  const data = await load()
  await cache?.put(stored(name), Response.json(data)).catch(() => {})
  return data
}

async function getJson<T>(url: string): Promise<T> {
  const r = await fetch(url).catch(() => {
    throw new Error('Teks ini belum tersimpan di perangkat. Sambungkan ke internet, lalu coba lagi.')
  })
  if (!r.ok) throw new Error(`Gagal memuat data (${r.status})`)
  return r.json()
}

/** One load for all who ask at the same time; a failed one is forgotten. */
const loads = new Map<string, Promise<unknown>>()
function once<T>(name: string, load: () => Promise<T>): Promise<T> {
  let p = loads.get(name) as Promise<T> | undefined
  if (!p) {
    p = kept(name, load)
    loads.set(name, p)
    p.catch(() => loads.delete(name))
  }
  return p
}

export const getChapters = () =>
  once('surat', async () => (await getJson<{ chapters: Chapter[] }>(`${API}/chapters?language=id`)).chapters)

interface ApiVerse {
  verse_key: string
  page_number: number
  words: { text_uthmani: string; char_type_name: string }[]
}

export const versesByChapter = (n: number) =>
  once(`surat-${n}`, async () => {
    const out: Verse[] = []
    let page = 1
    while (page) {
      const d = await getJson<{ verses: ApiVerse[]; pagination: { next_page: number | null } }>(
        `${API}/verses/by_chapter/${n}?words=true&word_fields=text_uthmani&per_page=50&page=${page}`,
      )
      for (const v of d.verses)
        out.push({
          key: v.verse_key,
          page: v.page_number,
          words: v.words.filter((w) => w.char_type_name === 'word').map((w) => w.text_uthmani),
        })
      page = d.pagination.next_page ?? 0
    }
    return out
  })

export async function versesByPage(n: number): Promise<Verse[]> {
  const on = (await getChapters()).filter((c) => c.pages[0] <= n && n <= c.pages[1])
  return (await Promise.all(on.map((c) => versesByChapter(c.id)))).flat().filter((v) => v.page === n)
}

/** Keeps the whole text on the device, the short surahs at the end first. */
export async function keepAllText(onProgress: (done: number, total: number) => void): Promise<void> {
  const all = [...(await getChapters())].reverse()
  let next = 0
  let done = 0
  const lane = async () => {
    while (next < all.length) {
      await versesByChapter(all[next++].id)
      onProgress(++done, all.length)
    }
  }
  await Promise.all([lane(), lane()])
}

export async function versesByAyah(surah: number, from: number, to = from): Promise<Verse[]> {
  const all = await versesByChapter(surah)
  return all.filter((v) => {
    const n = Number(v.key.split(':')[1])
    return n >= from && n <= to
  })
}

/** The text of these ayat, in this order. */
export async function versesByKey(keys: string[]): Promise<Verse[]> {
  const surahs = [...new Set(keys.map((k) => Number(k.split(':')[0])))]
  const all = new Map((await Promise.all(surahs.map(versesByChapter))).flat().map((v) => [v.key, v]))
  return keys.flatMap((k) => all.get(k) ?? [])
}

/** "Al-Ikhlas 1–4, An-Nas 1" */
export function describe(keys: string[], chapters: Chapter[]): string {
  const parts: { s: number; from: number; to: number }[] = []
  for (const k of keys) {
    const [s, a] = k.split(':').map(Number)
    const last = parts[parts.length - 1]
    if (last && last.s === s && last.to === a - 1) last.to = a
    else parts.push({ s, from: a, to: a })
  }
  let before = 0
  return parts
    .map(({ s, from, to }) => {
      const name = s === before ? '' : (chapters.find((c) => c.id === s)?.name_simple ?? `Surat ${s}`) + ' '
      before = s
      return name + (from === to ? from : `${from}–${to}`)
    })
    .join(', ')
}

export const RECITERS = [
  { id: 'Alafasy_128kbps', name: 'Mishary Alafasy' },
  { id: 'Husary_Muallim_128kbps', name: 'Al-Husary (Mode Guru)' },
  { id: 'Husary_128kbps', name: 'Al-Husary' },
  { id: 'Minshawy_Murattal_128kbps', name: 'Al-Minshawi' },
  { id: 'Abdul_Basit_Murattal_192kbps', name: 'Abdul Basit' },
]

export const AUDIO_FAILED = 'Audio gagal dimuat. Tanpa internet, hanya ayat yang sudah diunduh atau pernah diputar yang bisa didengar.'

export function audioUrl(reciter: string, key: string): string {
  const [s, a] = key.split(':').map(Number)
  const p = (n: number) => String(n).padStart(3, '0')
  return `https://everyayah.com/data/${reciter}/${p(s)}${p(a)}.mp3`
}
