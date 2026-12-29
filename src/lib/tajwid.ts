// The tajwid quiz. The coloured parts come from quran-tajweed by Collin Fair (CC BY 4.0), as in the munaqosyah app.
export const RULES: Record<string, { name: string; how: string }> = {
  ghunnah: { name: 'Ghunnah musyaddadah', how: 'Nun atau mim bertasydid ditahan dengan dengung sekitar 2 harakat.' },
  idghaam_ghunnah: { name: 'Idgham bighunnah', how: 'Nun sukun atau tanwin masuk ke ي ن م و dengan dengung.' },
  idghaam_no_ghunnah: { name: 'Idgham bilaghunnah', how: 'Nun sukun atau tanwin masuk ke ل ر tanpa dengung.' },
  ikhfa: { name: 'Ikhfa haqiqi', how: 'Nun sukun atau tanwin dibaca samar dan berdengung.' },
  iqlab: { name: 'Iqlab', how: 'Nun sukun atau tanwin berubah menjadi bunyi mim berdengung sebelum ب.' },
  ikhfa_shafawi: { name: 'Ikhfa syafawi', how: 'Mim sukun bertemu ب, dibaca samar dan berdengung.' },
  idghaam_shafawi: { name: 'Idgham mimi', how: 'Mim sukun bertemu mim, dilebur dengan dengung.' },
  madd_2: { name: "Mad thabi'i", how: 'Dibaca panjang 2 harakat.' },
  madd_246: { name: "Mad 'aridh lissukun", how: 'Huruf mad sebelum huruf yang disukunkan karena berhenti: 2, 4, atau 6 harakat.' },
  madd_muttasil: { name: 'Mad wajib muttashil', how: 'Huruf mad bertemu hamzah dalam satu kata: 4 atau 5 harakat.' },
  madd_munfasil: { name: 'Mad jaiz munfashil', how: 'Huruf mad bertemu hamzah di kata berikutnya: 4 atau 5 harakat.' },
  madd_6: { name: 'Mad lazim', how: 'Huruf mad bertemu tasydid atau sukun asli: 6 harakat.' },
  qalqalah: { name: 'Qalqalah', how: 'Huruf ق ط ب ج د yang sukun dibaca memantul.' },
  lam_shamsiyyah: { name: 'Alif lam syamsiyah', how: 'Lam tidak dibaca dan lebur ke huruf berikutnya.' },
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

/** A quiz: every third question asks how a rule is read, the others which rule a part has. */
export function questions(data: Marked[], surahs: Set<number>, n: number, random = Math.random): Question[] {
  const mine = data.filter((d) => surahs.has(d[0]))
  const uses = (list: Marked[], rule: string) => list.flatMap((d) => d[3].filter((p) => p[2] === rule).map((p) => ({ d, p })))
  // Each rule once before any comes back, so that rare ones are asked as often as common ones.
  const order: string[] = []
  while (order.length < n) order.push(...shuffle(Object.keys(RULES), random))
  return order.slice(0, n).map((rule, i) => {
    const mineOf = uses(mine, rule)
    const { d, p } = shuffle(mineOf.length ? mineOf : uses(data, rule), random)[0]
    // A rule that also applies to the same letters would be right as well: never offer it.
    const also = new Set(d[3].filter((x) => x !== p && x[0] < p[1] && p[0] < x[1]).map((x) => x[2]))
    const rest = Object.keys(RULES).filter((r) => r !== rule && !also.has(r))
    const wrong = [
      ...shuffle(rest.filter((r) => family(r) === family(rule)), random),
      ...shuffle(rest.filter((r) => family(r) !== family(rule)), random),
    ].slice(0, 3)
    const options = shuffle([rule, ...wrong], random)
    const right = options.indexOf(rule)
    const explain = `${RULES[rule].name}: ${RULES[rule].how}`
    if (i % 3 === 2) return { ask: `Bagaimana cara membaca ${RULES[rule].name}?`, options: options.map((r) => RULES[r].how), right, explain }
    return {
      ask: 'Hukum tajwid pada bagian berwarna adalah… (berhenti di akhir ayat)',
      text: [d[2].slice(0, p[0]), d[2].slice(p[0], p[1]), d[2].slice(p[1])],
      key: `${d[0]}:${d[1]}`,
      options: options.map((r) => RULES[r].name),
      right,
      explain,
    }
  })
}
