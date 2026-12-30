import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import * as D from '../src/lib/daily.ts'
import * as T from '../src/lib/tajwid.ts'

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

const surah = (s, from = 1, to = D.AYAT[s - 1]) => Array.from({ length: to - from + 1 }, (_, i) => `${s}:${from + i}`)
const read = (k, keys, t) => { for (const key of keys) k.ayat[key] = { t, times: 1, marked: 0, last: 0 } }

test('review gives whole surahs: a long one alone, short ones together up to the plan', () => {
  const k = kid({ known: [78, 96, 113, 114], review: 30 })
  read(k, surah(78), 1); read(k, surah(96), 2); read(k, surah(114), 3); read(k, surah(113), 4)
  assert.deepEqual(D.reviewAyat(k, D.learned(k)), surah(78))
  read(k, surah(78), 5)
  assert.deepEqual(D.reviewAyat(k, D.learned(k)), [...surah(96), ...surah(114), ...surah(113)])
})

test('review: a surah that was begun comes before ones never reviewed, two thirds finish it', () => {
  const k = kid({ known: [78, 96, 113, 114], review: 10 })
  read(k, surah(78, 11, 20), 1)
  assert.deepEqual(D.reviewAyat(k, D.learned(k)), surah(78))
  read(k, surah(78, 1, 27), 2)
  assert.equal(D.reviewAyat(k, D.learned(k))[0], '114:1')
})

test('review: over the days every surah of juz 30 comes, always whole', () => {
  const k = kid({ known: Array.from({ length: 37 }, (_, i) => 78 + i), review: 30 })
  const seen = new Set()
  let days = 0
  for (; seen.size < 564 && days < 40; days++) {
    const keys = D.reviewAyat(k, D.learned(k))
    for (const part of D.parts(keys)) assert.equal(part.length, D.AYAT[part[0].split(':')[0] - 1])
    keys.forEach((key) => seen.add(key))
    read(k, keys, days + 1)
  }
  assert.equal(seen.size, 564)
  console.log('juz 30 reviewed in', days, 'days')
})

test('a day begun with pieces of surahs gets the longest one whole, unless it is finished', () => {
  const k = kid({ known: [78, 96, 113, 114, 1], surah: 112, review: 30 })
  const old = { fresh: surah(112, 1, 3), review: [...surah(96, 11, 19), ...surah(78, 11, 20), ...surah(114), ...surah(113)], t: 5 }
  k.days.x = { tasks: old, read: did(['96:11', '78:11', '112:1']) }
  const t = D.tasksFor(k, 'x', 9)
  assert.deepEqual(t, { fresh: old.fresh, review: surah(78), t: 9 })
  assert.deepEqual(D.merge(k, { days: { x: { tasks: t } } }).days.x.tasks, t)
  k.days.x.tasks = t
  assert.equal(D.tasksFor(k, 'x', 10), t) // only once
  k.days.x = { tasks: old, read: did(old.review) }
  assert.equal(D.tasksFor(k, 'x', 9), old)
  // A surah still being memorised is whole as far as it was known this morning.
  const m = kid({ known: [1], surah: 114, review: 10 })
  m.days.a = { tasks: { fresh: surah(114, 1, 3), review: surah(1), t: 1 }, read: did(surah(114, 1, 3)) }
  m.days.b = { tasks: { fresh: surah(114, 4, 6), review: [...surah(1), ...surah(114, 1, 3)], t: 2 }, read: did(['114:4']) }
  assert.equal(D.tasksFor(m, 'b', 3), m.days.b.tasks)
})

test('every ayah of a very long surah comes up for review, in passages', () => {
  const k = kid({ known: [2], review: 30 })
  const seen = new Set()
  for (let d = 1; d <= 12; d++) {
    const keys = D.reviewAyat(k, D.learned(k))
    assert.ok(keys.length <= 30)
    keys.forEach((key) => seen.add(key))
    read(k, keys, d)
  }
  assert.ok(seen.size >= 286)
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

test('continue the ayah: the surah costs 2 points, words cost 5', () => {
  assert.deepEqual([D.nextPoints(false, false), D.nextPoints(true, false), D.nextPoints(false, true), D.nextPoints(true, true)], [10, 8, 5, 3])
})

test('a task in several surahs comes in parts of one surah, in the order of the ayat', () => {
  assert.deepEqual(D.parts(['1:1', '1:2', '114:4', '114:5', '112:1', '114:1', '114:2']), [['1:1', '1:2'], ['114:1', '114:2'], ['114:4', '114:5'], ['112:1']])
  assert.deepEqual(D.parts(['78:11', '78:12', '78:9', '78:10']), [['78:9', '78:10', '78:11', '78:12']])
  assert.deepEqual(D.parts([]), [])
})

const tajwid = JSON.parse(readFileSync(new URL('../src/data/tajwid.json', import.meta.url)))
const all = T.examples(tajwid)
const inSurahs = (...s) => all.filter((e) => s.includes(Number(e.key.split(':')[0])))

test('tajwid data: every rule is explained and has examples, Al-Fatihah is in it', () => {
  assert.deepEqual([...new Set(all.map((e) => e.rule))].sort(), Object.keys(T.RULES).sort())
  assert.equal(new Set(inSurahs(1).map((e) => e.key)).size, 7)
  for (const e of all) {
    assert.equal(e.text.join(''), tajwid.find((d) => `${d[0]}:${d[1]}` === e.key)[2])
    // the coloured part starts at a letter, or nothing would be seen
    assert.ok(/^\p{L}/u.test(e.text[1]), e.key)
    // mad shilah and mad lin have names of their own
    assert.ok(!/[\u06E5\u06E6]/.test(e.text[1]))
    if (e.rule === 'madd_246' && /[وي]/.test(e.text[1])) assert.ok(!e.text[0].endsWith('\u064E'), e.key)
  }
})

test('tajwid lessons: two new rules a day up to six, then one, then the oldest again', () => {
  const found = inSurahs(1, 110, 111, 112, 113, 114)
  const here = new Set(found.map((e) => e.rule))
  const days = {}, given = []
  let n = 0
  while (T.taught(days, 'z').size < here.size) {
    assert.ok(++n < 30)
    const date = `2027-01-${String(n).padStart(2, '0')}`
    const before = T.taught(days, date)
    const rules = T.dayLesson(found, days, date)
    assert.ok(rules.every((r) => here.has(r) && !before.has(r)))
    given.push(rules.length)
    days[date] = { lesson: rules, tajwid: rules }
    assert.deepEqual(T.dayLesson(all, days, date), rules) // the same all day, also when more was read
  }
  assert.ok(here.size > 7)
  assert.deepEqual(given, [2, 2, 2, ...Array(here.size - 6).fill(1)])
  assert.deepEqual(T.dayLesson(found, days, '2027-02-01'), [days['2027-01-01'].lesson[0]])
})

test('tajwid lessons: what was shown and not read comes back before anything new', () => {
  const found = inSurahs(1, 111, 112, 113, 114)
  const days = { '2027-01-01': { lesson: ['madd_2', 'madd_246'] } }
  assert.deepEqual(T.dayLesson(found, days, '2027-01-02'), ['madd_2', 'madd_246'])
  days['2027-01-02'] = { lesson: ['madd_2', 'madd_246'], tajwid: ['madd_2'] }
  assert.deepEqual(T.dayLesson(found, days, '2027-01-05'), ['madd_246'])
  days['2027-01-05'] = { lesson: ['madd_246'], tajwid: ['madd_246'] }
  const next = T.dayLesson(found, days, '2027-01-06')
  assert.equal(next.length, 2)
  assert.ok(!next.includes('madd_2') && !next.includes('madd_246'))
  // A day begun with the version before this one keeps its three rules.
  assert.equal(T.dayLesson(found, { x: { tajwid: ['ghunnah', 'qalqalah', 'ikhfa'] } }, 'x').length, 3)
})

test('the version is the same in the app, the package and the README', () => {
  const read = (f) => readFileSync(new URL('../' + f, import.meta.url), 'utf8')
  const versions = JSON.parse(read('src/data/versions.json'))
  assert.equal(JSON.parse(read('package.json')).version, versions[0].version)
  const readme = read('README.md')
  for (const v of versions) {
    assert.ok(readme.includes(`### ${v.version} (${v.date})`), v.version)
    const check = (list, indent) => {
      for (const f of list) {
        assert.ok(readme.includes(`\n${indent}- **${f.name}:** ${f.text}\n`), f.name)
        check(f.items ?? [], indent + '  ')
      }
    }
    check(v.features ?? [], '')
    for (const line of [...(v.new ?? []), ...(v.changed ?? []), ...(v.fixed ?? [])]) assert.ok(readme.includes(`- ${line}`), line)
  }
})

test('tajwid examples: different ayat, the last read first', () => {
  const list = T.lessonExamples(inSurahs(1, 114), 'lam_shamsiyyah', (k) => (k === '114:6' ? 2 : 1))
  assert.equal(list[0].key, '114:6')
  assert.equal(new Set(list.map((e) => e.key)).size, 3)
})

test('tajwid questions: one right answer, only rules that were taught, from what was read', () => {
  const found = inSurahs(1, 111, 112, 113, 114)
  const cases = [
    [['lam_shamsiyyah', 'madd_2', 'madd_246'], []],
    [['ghunnah', 'qalqalah', 'ikhfa'], ['lam_shamsiyyah', 'madd_2', 'madd_246', 'iqlab']],
    [['madd_6'], []], // only one example was read
    [['ghunnah', 'qalqalah'], []], // the first day
    [['iqlab'], ['ghunnah', 'qalqalah', 'lam_shamsiyyah', 'madd_2', 'madd_246', 'ikhfa']],
  ]
  for (const [today, earlier] of cases)
    for (let n = 0; n < 200; n++) {
      const list = T.questions(found, all, today, earlier, 10)
      assert.equal(list.length, 10)
      const names = [...today, ...earlier].map((r) => T.RULES[r].name)
      const asked = list.map((q) => q.explain.split(':')[0])
      assert.ok(asked.every((a) => names.includes(a)))
      for (const r of today) assert.ok(asked.filter((a) => a === T.RULES[r].name).length >= 2)
      for (const r of earlier) assert.ok(asked.includes(T.RULES[r].name))
      if (today.length > 2) assert.ok(list.every((q) => !q.key || found.some((e) => e.key === q.key)))
      const texts = list.filter((q) => q.text).map((q) => q.text.join('|'))
      if (today.length > 2) assert.equal(new Set(texts).size, texts.length)
      for (const q of list) {
        assert.equal(new Set(q.options).size, 4)
        assert.ok(q.explain.includes(q.options[q.right]))
        if (!q.text) continue
        const [s, a] = q.key.split(':').map(Number)
        const d = tajwid.find((x) => x[0] === s && x[1] === a)
        const at = [q.text[0].length, q.text[0].length + q.text[1].length]
        const here = d[3].filter((p) => p[0] < at[1] && at[0] < p[1]).map((p) => T.RULES[p[2]].name)
        assert.deepEqual(q.options.filter((o) => here.includes(o)), [q.options[q.right]])
      }
    }
})

test('lessons of two phones come together', () => {
  const a = D.newKid(), b = D.newKid()
  a.days.x = { lesson: ['ikhfa', 'iqlab'], tajwid: ['ikhfa'] }
  b.days.x = { read: { '1:1': 1 } }
  assert.deepEqual(D.merge(a, b).days.x.tajwid, ['ikhfa'])
  assert.deepEqual(D.merge(b, a).days.x.tajwid, ['ikhfa'])
  assert.deepEqual(D.merge(b, a).days.x.lesson, ['ikhfa', 'iqlab'])
  assert.ok(!('tajwid' in D.merge(b, b).days.x) && !('lesson' in D.merge(b, b).days.x))
})

test('weeks run from Monday to Sunday, also over the new year', () => {
  assert.deepEqual(D.weekDates('2026-12-30'), ['2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03'])
  assert.equal(D.weekDates('2027-01-03')[0], '2026-12-28') // a Sunday
  assert.equal(D.weekDates('2027-01-04')[0], '2027-01-04') // a Monday
  assert.equal(D.weekDates('2026-12-30', 7)[0], '2026-11-09')
  const k = kid()
  for (const d of ['2026-12-27', '2026-12-28', '2027-01-03']) k.days[d] = full(D.tasksFor(kid(), d, 1))
  assert.deepEqual([D.weekPoints(k, '2026-12-30'), D.weekPoints(k, '2026-12-30', 1), D.weekPoints(k, '2026-12-30', 2)], [520, 260, 0])
})
