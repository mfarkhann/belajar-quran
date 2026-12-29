import assert from 'node:assert/strict'
import { test } from 'node:test'
import { ayatFinished, findStop, follow, wordsSaid } from '../src/lib/follow.ts'

// Three made-up ayat of 12, 8 and 10 units, with word bars (1) between words.
const A = [3, 32, 13, 25, 32, 1, 24, 34, 27, 32, 11, 31, 7]
const B = [5, 33, 9, 31, 1, 14, 35, 26, 33]
const C = [22, 33, 24, 27, 33, 1, 28, 31, 2, 31, 9]
const text = [...A, 1, ...B, 1, ...C]
const lengths = [12, 8, 10]
const say = (ids, at = 0) => ids.filter((u) => u > 1).map((id, i) => ({ id, firstMs: at + i * 100, lastMs: at + i * 100 + 20 }))
const finished = (heard) => ayatFinished(follow(heard, text), lengths)

test('one ayah to its end', () => assert.equal(finished(say(A)), 1))
test('a stop inside an ayah is not its end', () => assert.equal(finished(say(A.slice(0, 7))), 0))
test('two ayat in one breath', () => assert.equal(finished(say([...A, ...B])), 2))
test('a stop inside the second ayah', () => assert.equal(finished(say([...A, ...B.slice(0, 4)])), 0))
test('a changed sound does not stop the following', () => {
  const wrong = [...A]
  wrong[3] = 9
  assert.equal(finished(say(wrong)), 1)
})
test('a pause inside an ayah, then the rest', () => {
  const heard = [...say(A.slice(0, 7)), ...say(A.slice(7), 3000)]
  assert.deepEqual([finished(heard), follow(heard, text).startMs], [1, 0])
})
test('an opening before the ayah is left out', () => {
  const heard = [...say([17, 36, 8, 34, 20, 31, 6, 32, 19, 31]), ...say(A, 3000)]
  assert.deepEqual([finished(heard), follow(heard, text).startMs], [1, 2500])
})
test('a second try from the start is the one that is read', () => {
  const heard = [...say(A.slice(0, 9)), ...say(A, 3000)]
  assert.deepEqual([finished(heard), follow(heard, text).startMs], [1, 2500])
})
test('other sounds follow nothing', () => assert.equal(finished(say([17, 36, 8, 36, 17, 36, 8, 36, 17, 36])), 0))

const stop = (heard) => {
  const s = findStop(heard, [A, B, C])
  return s && [s.skipped, s.finished]
}
test('an ayah that was passed over', () => {
  assert.deepEqual(stop(say(A)), [0, 1])
  assert.deepEqual(stop(say(B)), [1, 1])
  assert.deepEqual(stop(say([...B, ...C])), [1, 2])
  assert.equal(stop(say(B.slice(0, 4))), null)
})

// Two ayat of three and two words; 1 is the bar between words.
const texts = [
  { units: [3, 32, 13, 25, 1, 32, 24, 34, 27, 1, 32, 11, 31, 7], words: [0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 2, 2, 2, 2] },
  { units: [5, 33, 9, 31, 1, 14, 35, 26, 33], words: [0, 0, 0, 0, 0, 1, 1, 1, 1] },
]
const [P, Q] = texts.map((t) => t.units.filter((u) => u > 1))
const words = (ids) => {
  const s = wordsSaid(say(ids), texts)
  return s && [s.ayah, s.words]
}
test('a word opens once its last sound is said', () => {
  assert.equal(words([]), null)
  assert.equal(words(P.slice(0, 3)), null)
  assert.deepEqual(words(P.slice(0, 4)), [0, 1])
  assert.deepEqual(words(P.slice(0, 7)), [0, 1])
  assert.deepEqual(words(P.slice(0, 8)), [0, 2])
  assert.deepEqual(words(P), [0, 3])
})
test('joined ayat open one after the other', () => {
  assert.deepEqual(words([...P, ...Q.slice(0, 3)]), [0, 3])
  assert.deepEqual(words([...P, ...Q.slice(0, 4)]), [1, 1])
})
test('other sounds do not open the next word', () => {
  assert.deepEqual(words([...P.slice(0, 8), 17, 36, 8, 36]), [0, 2])
  assert.equal(words([17, 36, 8, 36]), null)
})
