const DIACRITICS = /[\u0640\u064B-\u065F\u0670\u06D6-\u06ED\u08D3-\u08FF]/g

export function normalize(s: string): string {
  return s
    .replace(DIACRITICS, '')
    .replace(/[\u0622\u0623\u0625\u0671]/g, '\u0627')
    .replace(/\u0649/g, '\u064A')
    .replace(/\u0629/g, '\u0647')
    .replace(/\u0624/g, '\u0648')
    .replace(/\u0626/g, '\u064A')
    .replace(/[^\u0621-\u064A]/g, '')
}

export function tokenize(s: string): string[] {
  return s
    .split(/\s+/)
    .map(normalize)
    .filter(Boolean)
}

function levenshtein(a: string, b: string): number {
  const dp = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)])
  for (let j = 1; j <= b.length; j++) dp[0][j] = j
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++)
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1),
      )
  return dp[a.length][b.length]
}

export function similarity(a: string, b: string): number {
  if (!a || !b) return 0
  return 1 - levenshtein(a, b) / Math.max(a.length, b.length)
}

// Short words must match exactly; longer words tolerate small STT errors.
export function isMatch(spoken: string, expected: string): boolean {
  if (spoken === expected) return true
  if (expected.length <= 3) return false
  return similarity(spoken, expected) >= 0.75
}
