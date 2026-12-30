// The tajwid lesson and quiz. The coloured parts come from quran-tajweed by Collin Fair (CC BY 4.0), as in the munaqosyah app.
export interface Rule {
  name: string
  /** How it is read, in one line: also an answer in the quiz. */
  how: string
  /** The lesson: how to recognise it, and what else to know. */
  see: string
  letters?: string
  tip?: string
}

/** In the order they are taught. */
export const RULES: Record<string, Rule> = {
  ghunnah: {
    name: 'Ghunnah musyaddadah',
    how: 'Nun atau mim bertasydid ditahan dengan dengung sekitar 2 harakat.',
    see: 'Cari huruf nun atau mim yang bertasydid.',
    letters: 'نّ مّ',
    tip: 'Dengung keluar dari hidung. Coba tutup hidungmu: suaranya akan tertahan.',
  },
  qalqalah: {
    name: 'Qalqalah',
    how: 'Huruf ق ط ب ج د yang sukun dibaca memantul.',
    see: 'Cari salah satu dari lima huruf qalqalah yang sukun, atau yang menjadi sukun karena berhenti di akhir ayat.',
    letters: 'ق ط ب ج د',
    tip: 'Di tengah bacaan pantulannya ringan. Saat berhenti di akhir ayat pantulannya lebih kuat.',
  },
  lam_shamsiyyah: {
    name: 'Alif lam syamsiyah',
    how: 'Lam tidak dibaca dan lebur ke huruf berikutnya.',
    see: 'Cari alif lam ( ٱل ) yang diikuti huruf syamsiyah. Huruf sesudah lam itu bertasydid.',
    letters: 'ت ث د ذ ر ز س ش ص ض ط ظ ل ن',
    tip: 'Lam tetap ditulis, tetapi yang terdengar langsung huruf sesudahnya.',
  },
  madd_2: {
    name: "Mad thabi'i",
    how: 'Dibaca panjang 2 harakat.',
    see: 'Cari alif sesudah fathah, ya sukun sesudah kasrah, atau wau sukun sesudah dammah, tanpa hamzah atau sukun sesudahnya. Pada contoh di sini alifnya kecil dan ditulis di atas.',
    letters: 'ا و ي',
    tip: 'Panjangnya sama terus: 2 harakat, tidak lebih dan tidak kurang.',
  },
  madd_246: {
    name: "Mad 'aridh lissukun",
    how: 'Huruf mad sebelum huruf yang disukunkan karena berhenti: 2, 4, atau 6 harakat.',
    see: 'Lihat akhir ayat: ada huruf mad, lalu satu huruf terakhir yang menjadi sukun karena kita berhenti.',
    letters: 'ا و ي',
    tip: 'Pilih satu panjang, lalu pakai panjang yang sama di semua ayat.',
  },
  ikhfa: {
    name: 'Ikhfa haqiqi',
    how: 'Nun sukun atau tanwin dibaca samar dan berdengung.',
    see: 'Cari nun sukun atau tanwin yang bertemu salah satu dari 15 huruf ini.',
    letters: 'ت ث ج د ذ ز س ش ص ض ط ظ ف ق ك',
    tip: 'Lidah belum menempel di langit-langit: siapkan mulut untuk huruf berikutnya sambil berdengung.',
  },
  idghaam_ghunnah: {
    name: 'Idgham bighunnah',
    how: 'Nun sukun atau tanwin masuk ke ي ن م و dengan dengung.',
    see: 'Cari nun sukun atau tanwin di akhir kata, lalu ي ن م atau و di awal kata berikutnya.',
    letters: 'ي ن م و',
    tip: 'Kalau bertemunya dalam satu kata, seperti ٱلدُّنْيَا, nun tetap dibaca jelas.',
  },
  idghaam_no_ghunnah: {
    name: 'Idgham bilaghunnah',
    how: 'Nun sukun atau tanwin masuk ke ل ر tanpa dengung.',
    see: 'Cari nun sukun atau tanwin yang bertemu lam atau ra di kata berikutnya.',
    letters: 'ل ر',
    tip: 'Nun tidak terdengar sama sekali: langsung ke lam atau ra.',
  },
  iqlab: {
    name: 'Iqlab',
    how: 'Nun sukun atau tanwin berubah menjadi bunyi mim berdengung sebelum ب.',
    see: 'Cari nun sukun atau tanwin yang bertemu ba. Di mushaf ada mim kecil ( ۢ ) sebagai tanda.',
    letters: 'ب',
    tip: 'Bibir merapat ringan sambil berdengung, lalu baca ba.',
  },
  ikhfa_shafawi: {
    name: 'Ikhfa syafawi',
    how: 'Mim sukun bertemu ب, dibaca samar dan berdengung.',
    see: 'Cari mim sukun di akhir kata, lalu ba di awal kata berikutnya.',
    letters: 'ب',
    tip: 'Syafawi artinya bibir, karena mim keluar dari bibir.',
  },
  idghaam_shafawi: {
    name: 'Idgham mimi',
    how: 'Mim sukun bertemu mim, dilebur dengan dengung.',
    see: 'Cari mim sukun di akhir kata, lalu mim di awal kata berikutnya.',
    letters: 'م',
    tip: 'Dua mim dibaca seperti satu mim bertasydid.',
  },
  madd_muttasil: {
    name: 'Mad wajib muttashil',
    how: 'Huruf mad bertemu hamzah dalam satu kata: 4 atau 5 harakat.',
    see: 'Cari huruf mad dan hamzah ( ء ) di dalam kata yang sama. Di atas huruf mad ada tanda panjang ( ~ ).',
    letters: 'ء',
    tip: 'Muttashil artinya bersambung: mad dan hamzah ada di satu kata.',
  },
  madd_munfasil: {
    name: 'Mad jaiz munfashil',
    how: 'Huruf mad bertemu hamzah di kata berikutnya: 4 atau 5 harakat.',
    see: 'Cari huruf mad di akhir kata, lalu hamzah di awal kata berikutnya.',
    letters: 'ء',
    tip: 'Munfashil artinya terpisah: mad dan hamzah ada di dua kata.',
  },
  madd_6: {
    name: 'Mad lazim',
    how: 'Huruf mad bertemu tasydid atau sukun asli: 6 harakat.',
    see: 'Cari huruf mad yang langsung diikuti huruf bertasydid di kata yang sama.',
    tip: 'Ini mad yang paling panjang.',
  },
}
const family = (r: string) => (r.startsWith('madd') ? 'madd' : ['qalqalah', 'lam_shamsiyyah'].includes(r) ? 'other' : 'nun')

/** Surah, ayah, text, and the parts of it: start, end, rule. */
export type Marked = [number, number, string, [number, number, string][]]

export interface Question {
  ask: string
  /** The ayah in three pieces, the asked part in the middle. */
  text?: [string, string, string]
  key?: string
  options: string[]
  right: number
  explain: string
}

export function shuffle<T>(list: T[], random = Math.random): T[] {
  const out = [...list]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

/** One place where a rule applies. */
export interface Example {
  rule: string
  key: string
  /** The ayah in three pieces, the marked part in the middle. */
  text: [string, string, string]
  /** Rules on the same letters: these would be right as well. */
  also: string[]
}

export function examples(data: Marked[]): Example[] {
  return data.flatMap(([s, a, text, marks]) =>
    marks.flatMap((p): Example[] => {
      const [start, to, rule] = p
      // A small alif sits on the letter before it and has no width of its own: colour that letter with it.
      let from = start
      while (from > 0 && /\p{M}/u.test(text[from])) from--
      // The source puts these under the plain mad rules, but they are taught under names of their own:
      // mad shilah (the small wau and ya after a pronoun) and mad lin (wau or ya after a fathah).
      const shilah = /[\u06E5\u06E6]/.test(text.slice(start, to))
      const lin = rule === 'madd_246' && /[وي]/.test(text[from]) && text[from - 1] === '\u064E'
      if (!RULES[rule] || shilah || lin) return []
      const also = marks.filter((x) => x !== p && x[0] < to && from < x[1]).map((x) => x[2])
      return [{ rule, key: `${s}:${a}`, text: [text.slice(0, from), text.slice(from, to), text.slice(to)], also }]
    }),
  )
}

/** New rules a day: two, until this many were read; then one. */
export const START = 6

type Days = Record<string, { lesson?: string[]; tajwid?: string[] }>

/** What the child has read: the rules of the lessons before today, and the last day of each. */
export function taught(days: Days, today: string): Map<string, string> {
  const last = new Map<string, string>()
  for (const d of Object.keys(days).sort()) if (d < today) for (const r of days[d].tajwid ?? []) last.set(r, d)
  return last
}

/**
 * The rules of a day's lesson. Rules that were shown before and never read come back, and nothing new is given until
 * they are read. When every rule found in the child's ayat was read, the one read longest ago is repeated.
 */
export function dayLesson(found: Example[], days: Days, today: string): string[] {
  const day = days[today]
  const set = (day?.lesson ?? day?.tajwid ?? []).filter((r) => RULES[r])
  if (set.length) return set
  const before = taught(days, today)
  const shown = new Set(Object.keys(days).filter((d) => d < today).flatMap((d) => days[d].lesson ?? []))
  const all = Object.keys(RULES)
  const waiting = all.filter((r) => shown.has(r) && !before.has(r))
  if (waiting.length) return waiting.slice(0, 2)
  const here = new Set(found.map((e) => e.rule))
  const fresh = all.filter((r) => here.has(r) && !before.has(r))
  if (fresh.length) return fresh.slice(0, before.size < START ? Math.min(2, START - before.size) : 1)
  return [...before.keys()].filter((r) => RULES[r]).sort((a, b) => before.get(a)!.localeCompare(before.get(b)!)).slice(0, 1)
}

/** Examples for the lesson: ayat read last come first, each with other letters where there are any. */
export function lessonExamples(found: Example[], rule: string, readAt: (key: string) => number, n = 3): Example[] {
  const mine = found.filter((e) => e.rule === rule).sort((a, b) => readAt(b.key) - readAt(a.key))
  const out: Example[] = []
  const letter = (e: Example) => e.text[1].replace(/[\u064B-\u065F\u06D6-\u06ED]/g, '')
  for (const fits of [
    (e: Example) => out.every((o) => o.key !== e.key && letter(o) !== letter(e)),
    (e: Example) => out.every((o) => o.key !== e.key),
  ])
    for (const e of mine) if (out.length < n && !out.includes(e) && fits(e)) out.push(e)
  return out
}

/**
 * A quiz of `n` questions on rules that were taught: today's twice each, the rest from earlier lessons.
 * `found` are the examples in what the child has read; `all` helps out when there are too few of them.
 */
export function questions(found: Example[], all: Example[], today: string[], earlier: string[], n: number, random = Math.random): Question[] {
  const order = [...shuffle(today, random), ...shuffle(today, random), ...shuffle(earlier.filter((r) => !today.includes(r)), random)].slice(0, n)
  while (order.length < n) order.push(...shuffle([...new Set([...today, ...earlier])], random).slice(0, n - order.length))
  const known = new Set([...today, ...earlier])
  const used = new Set<string>()
  const askedHow = new Set<string>()
  const id = (e: Example) => `${e.key}/${e.text[0].length}`
  const pick = (list: Example[], rule: string) => shuffle(list.filter((e) => e.rule === rule && !used.has(id(e))), random)[0]
  const wrong = (rule: string, also: string[]) => {
    const rest = shuffle(Object.keys(RULES).filter((r) => r !== rule && !also.includes(r)), random)
    // Names the child has met come first, then those that are easily confused with this one.
    const near = (r: string) => (known.has(r) ? 0 : 2) + (family(r) === family(rule) ? 0 : 1)
    return rest.sort((a, b) => near(a) - near(b)).slice(0, 3)
  }
  const make = (rule: string, i: number): Question => {
    const explain = `${RULES[rule].name}: ${RULES[rule].how}`
    const e = pick(found, rule)
    if (!askedHow.has(rule) && (i % 3 === 2 || !e)) {
      askedHow.add(rule)
      const options = shuffle([rule, ...wrong(rule, [])], random)
      return { ask: `Bagaimana cara membaca ${RULES[rule].name}?`, options: options.map((r) => RULES[r].how), right: options.indexOf(rule), explain }
    }
    const shown = e ?? pick(all, rule) ?? all.find((x) => x.rule === rule)!
    used.add(id(shown))
    const options = shuffle([rule, ...wrong(rule, shown.also)], random)
    return {
      ask: 'Hukum tajwid pada bagian berwarna adalah… (berhenti di akhir ayat)',
      text: shown.text,
      key: shown.key,
      options: options.map((r) => RULES[r].name),
      right: options.indexOf(rule),
      explain,
    }
  }
  return shuffle(order, random).map(make)
}
