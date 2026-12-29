// Quran Lab's published engine vectors, offline: https://sdk.quranlab.ai/docs/engine#prove-it-the-vectors
// A failure is a fault in the engine. Never loosen the tolerance and never edit the fixture.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { compareCase, decodeHeads } from '../src/feedback/vectors.ts'

const bytes = readFileSync(new URL('./fixtures/engine-vectors-v4.0.json', import.meta.url))
const file = JSON.parse(bytes)

test('the fixture is the published file', () => {
  assert.equal(createHash('sha256').update(bytes).digest('hex'), 'b4a4f6b9b78cfd11d91009ef5f953de97adba03f8f4eae6c1860ba2d337199a2')
})

const cases = file.cases.filter((c) => c.heads || c.heads_from)
test('there are cases to run', () => assert.ok(cases.length > 0))
for (const c of cases)
  test(`engine vectors: ${c.id}`, () => {
    const raw = c.heads ?? file.cases.find((x) => x.id === c.heads_from).heads
    assert.deepEqual(compareCase(file, c, decodeHeads(raw), file.calibration), [])
  })
