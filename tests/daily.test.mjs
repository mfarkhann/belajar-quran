import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import * as D from '../src/lib/daily.ts'
import { RULES, questions } from '../src/lib/tajwid.ts'

const did = (keys) => Object.fromEntries(keys.map((k) => [k, 1]))
const quiz = (kind, points, total = kind === 'next' ? 5 : 10, asked = total) => ({ kind, points, right: Math.floor(points / 10), asked, total })
const kid = (plan = {}) => ({ ...D.newKid(), plan: { ...D.newKid().plan, ...plan } })
const full = (tasks) => ({
  tasks, listened: did(D.toListen(tasks)), read: did([...tasks.fresh, ...tasks.review]), quiz: { a: quiz('next', 50), b: { ...quiz('tajwid', 40), right: 10 } },
})

test('the Quran has 6236 ayat', () => assert.equal(D.AYAT.reduce((a, b) => a + b), 6236))

test('the first day: new ayat of An-Nas, review of Al-Fatihah', () => {
  const t = D.tasksFor(kid(), '2026-12-30', 1)
  assert.deepEqual(t.fresh, ['114:1', '114:2', '114:3'])
  assert.deepEqual(t.review, ['1:1', '1:2', '1:3', '1:4', '1:5', '1:6', '1:7'])
})

test('new ayat go on from the ones that were read, then to the surah before', () => {
  const k = kid()
  k.days['2026-12-29'] = full(D.tasksFor(k, '2026-12-29', 1))
  assert.deepEqual(D.tasksFor(k, '2026-12-30', 2).fresh, ['114:4', '114:5', '114:6'])
  k.days['2026-12-30'] = full(D.tasksFor(k, '2026-12-30', 2))
  assert.deepEqual(D.tasksFor(k, '2026-12-31', 3).fresh, ['113:1', '113:2', '113:3'])
})

test('outside juz 30 the next surah follows, and all of juz 30 can be known', () => {
  const juz30 = Array.from({ length: 37 }, (_, i) => 78 + i)
  assert.equal(D.tasksFor(kid({ known: juz30, surah: 67 }), 'x', 1).fresh[0], '67:1')
  assert.equal(D.tasksFor(kid({ known: [...juz30, 67], surah: 67 }), 'x', 1).fresh[0], '68:1')
  assert.deepEqual(D.tasksFor(kid({ known: juz30, surah: 114 }), 'x', 1).fresh, [])
})

test('review: longest ago first, marked passages and the parent\'s wish sooner', () => {
  const k = kid({ known: [112, 113, 114], review: 5 })
  const set = (s, t, last = 0) => { for (let a = 1; a <= D.AYAT[s - 1]; a++) k.ayat[`${s}:${a}`] = { t, times: 1, marked: 0, last } }
  const day = 86400000
  set(112, 10 * day); set(113, 8 * day); set(114, 9 * day)
  const first = () => D.reviewAyat(k, D.learned(k))[0]
  assert.equal(first(), '113:1')
  set(112, 10 * day, 1)
  assert.equal(first(), '112:1')
  k.surahs[114] = { grade: 'again', t: 1 }
  assert.equal(first(), '114:1')
})

test('every ayah of a long surah comes up for review', () => {
  const k = kid({ known: [78], review: 5 })
  const seen = new Set()
  for (let d = 1; d <= 8; d++) for (const key of D.reviewAyat(k, D.learned(k))) { seen.add(key); k.ayat[key] = { t: d, times: 1, marked: 0, last: 0 } }
  assert.equal(seen.size, 40)
})

test('an ayah that could not be followed comes back with new ones', () => {
  const k = kid()
  k.days.a = { tasks: D.tasksFor(k, 'a', 1), read: did(['114:1', '114:3']) }
  assert.deepEqual(D.tasksFor(k, 'b', 2).fresh, ['114:2', '114:4', '114:5'])
})

test('a full day is 260, extra practice brings at most 300', () => {
  const day = full(D.tasksFor(kid(), 'x', 1))
  assert.equal(D.score(day).total, 260)
  for (let i = 0; i < 9; i++) day.quiz['e' + i] = quiz('next', 50)
  assert.equal(D.score(day).total, 300)
})

test('a day with no right tajwid answer, or without new ayat, still reaches 200', () => {
  const day = full(D.tasksFor(kid(), 'x', 1))
  day.quiz.b = quiz('tajwid', 10)
  assert.equal(D.score(day).total, 230)
  const none = full(D.tasksFor(kid({ known: Array.from({ length: 37 }, (_, i) => 78 + i) }), 'x', 1))
  assert.equal(D.score(none).total, 200)
})

test('partly done tasks give part of the points and no bonus', () => {
  const tasks = D.tasksFor(kid(), 'x', 1)
  const s = D.score({ tasks, read: did(['114:1']) })
  assert.deepEqual(s.steps.fresh, { points: 20, done: false })
  assert.equal(s.bonus, 0)
  assert.equal(D.score({ tasks, quiz: { a: quiz('next', 30, 5, 3) } }).steps.next.done, false)
  assert.equal(D.score(undefined).total, 0)
})

test('questions that were only passed over finish nothing and bring nothing', () => {
  const tasks = D.tasksFor(kid(), 'x', 1)
  const s = D.score({ tasks, quiz: { a: quiz('next', 0), b: quiz('next', 0), c: quiz('next', 20) } })
  assert.deepEqual([s.steps.next, s.extra], [{ points: 20, done: false }, 0])
})

test('a changed plan makes new tasks only before they are begun', () => {
  const k = kid()
  k.days.x = { tasks: D.tasksFor(k, 'x', 5) }
  k.plan = { ...k.plan, surah: 112, t: 9 }
  assert.equal(D.tasksFor(k, 'x', 10).fresh[0], '112:1')
  k.days.x.read = { '114:1': 1 }
  assert.equal(D.tasksFor(k, 'x', 10).fresh[0], '114:1')
})

test('two phones: nothing done on either is lost, the newer decision stays', () => {
  const a = kid(), b = kid({ surah: 100, t: 7 })
  a.days.x = { read: { '1:1': 1 }, quiz: { q: quiz('next', 20, 5, 2) } }
  b.days.x = { read: { '1:2': 1 }, quiz: { q: quiz('next', 50) } }
  a.ayat['1:1'] = { t: 5, times: 2, marked: 1, last: 0 }
  b.ayat['1:1'] = { t: 3, times: 1, marked: 1, last: 1 }
  b.surahs[1] = { grade: 'ok', t: 1 }
  const strip = (k) => JSON.parse(JSON.stringify(k))
  const m = D.merge(a, b)
  assert.deepEqual([m.days.x.read, m.days.x.quiz.q.points, m.ayat['1:1'].times, m.plan.surah, m.surahs[1].grade], [{ '1:1': 1, '1:2': 1 }, 50, 2, 100, 'ok'])
  assert.deepEqual(strip(D.merge(b, a)), strip(m))
  assert.deepEqual(strip(D.merge(m, b)), strip(m))
})

test('the streak counts back from today or yesterday, over the new year', () => {
  const k = kid()
  for (const d of ['2026-12-31', '2027-01-01']) k.days[d] = { read: { '1:1': 1 } }
  assert.equal(D.streak(k, '2027-01-01', new Set(['2026-12-30'])), 3)
  assert.equal(D.streak(k, '2027-01-02', new Set()), 2)
  assert.equal(D.streak(k, '2027-01-03', new Set()), 0)
})

test('continue the ayah: never an ayah whose words come twice', () => {
  const known = new Set(['109:1', '109:2', '109:3', '109:4', '109:5', '109:6'])
  const text = new Map([...known].map((k) => [k, k === '109:5' ? 't109:3' : 't' + k]))
  assert.deepEqual(D.nextPairs(known, text).map((p) => p[0]), ['109:1', '109:2', '109:4'])
})

test('tajwid questions: one right answer, a part that matches it', () => {
  const data = JSON.parse(readFileSync(new URL('../src/data/tajwid-juz30.json', import.meta.url)))
  for (let n = 0; n < 300; n++) {
    const list = questions(data, new Set([112, 113]), 10)
    assert.equal(list.length, 10)
    for (const q of list) {
      assert.equal(new Set(q.options).size, 4)
      assert.ok(q.explain.includes(q.options[q.right]))
      if (!q.text) continue
      const [s, a] = q.key.split(':').map(Number)
      const d = data.find((x) => x[0] === s && x[1] === a)
      assert.equal(q.text.join(''), d[2])
      const at = [q.text[0].length, q.text[0].length + q.text[1].length]
      const here = d[3].filter((p) => p[0] < at[1] && at[0] < p[1]).map((p) => RULES[p[2]].name)
      assert.deepEqual(q.options.filter((o) => here.includes(o)), [q.options[q.right]])
    }
  }
})
