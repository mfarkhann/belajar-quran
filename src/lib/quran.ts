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

async function getJson<T>(url: string): Promise<T> {
  const r = await fetch(url)
  if (!r.ok) throw new Error(`Gagal memuat data (${r.status})`)
  return r.json()
}

let chaptersCache: Chapter[] | null = null
export async function getChapters(): Promise<Chapter[]> {
  if (chaptersCache) return chaptersCache
  const d = await getJson<{ chapters: Chapter[] }>(`${API}/chapters?language=id`)
  chaptersCache = d.chapters
  return chaptersCache
}

interface ApiVerse {
  verse_key: string
  page_number: number
  words: { text_uthmani: string; char_type_name: string }[]
}

async function fetchVerses(path: string): Promise<Verse[]> {
  const out: Verse[] = []
  let page = 1
  while (page) {
    const d = await getJson<{ verses: ApiVerse[]; pagination: { next_page: number | null } }>(
      `${API}/${path}?words=true&word_fields=text_uthmani&per_page=50&page=${page}`,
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
}

export const versesByChapter = (n: number) => fetchVerses(`verses/by_chapter/${n}`)
export const versesByPage = (n: number) => fetchVerses(`verses/by_page/${n}`)

export async function versesByAyah(surah: number, from: number, to = from): Promise<Verse[]> {
  const all = await versesByChapter(surah)
  return all.filter((v) => {
    const n = Number(v.key.split(':')[1])
    return n >= from && n <= to
  })
}

export const RECITERS = [
  { id: 'Alafasy_128kbps', name: 'Mishary Alafasy' },
  { id: 'Husary_Muallim_128kbps', name: 'Al-Husary (Mode Guru)' },
  { id: 'Husary_128kbps', name: 'Al-Husary' },
  { id: 'Minshawy_Murattal_128kbps', name: 'Al-Minshawi' },
  { id: 'Abdul_Basit_Murattal_192kbps', name: 'Abdul Basit' },
]

export function audioUrl(reciter: string, key: string): string {
  const [s, a] = key.split(':').map(Number)
  const p = (n: number) => String(n).padStart(3, '0')
  return `https://everyayah.com/data/${reciter}/${p(s)}${p(a)}.mp3`
}
