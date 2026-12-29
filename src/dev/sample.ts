// Development only: plays the model's sample clips with no microphone, runs the engine's live check against
// Quran Lab's vectors, and writes the result to the page and the console.
import { HEAD_NAMES } from '../feedback/engine'
import { compareCase } from '../feedback/vectors'
import { getClient, getModel, takeHeads } from '../lib/tajweed'

const pre = document.createElement('pre')
pre.id = 'quranlab-sample'
document.body.append(pre)
const log = (line: string) => {
  pre.textContent += line + '\n'
  console.log(line)
}

/* eslint-disable @typescript-eslint/no-explicit-any */
async function main() {
  const model = await getModel()
  log(`model ${model.id} ${model.version} build ${model.build} backend ${model.backend.kind}`)
  const first = await model.listen({ from: model.sampleClips[0] })
  let text = ''
  for await (const chunk of first.chunks) if (chunk.decoded.isFinal) text = chunk.decoded.text
  await first.finish()
  log(`heard ${model.sampleClips[0].name}: ${text}`)

  const url = new URL('../../tests/fixtures/engine-vectors-v4.0.json', import.meta.url)
  const file: any = await (await fetch(url)).json()
  if (!model.calibration || !model.reference) log('No calibration or reference: the app judges nothing.')
  else if (model.calibration.sha256 !== file.model.calibration_sha256)
    log(`No engine vectors for calibration ${model.calibration.sha256} yet.`)
  else {
    await model.reference.fetch()
    let passed = 0
    let failed = 0
    for (const context of file.model.contexts)
      for (const clip of model.sampleClips) {
        const cases = file.cases.filter((c: any) => c.context === context && c.clip === clip.name)
        if (!cases.length) continue
        const s = await model.listen({ from: clip, context, heads: HEAD_NAMES, backend: 'cpu', pace: 'fast' })
        for await (const chunk of s.chunks) void chunk // to the clip's end: finish() alone would cut it short
        const heads = takeHeads(await s.finish())
        for (const c of cases) {
          const ref = await model.reference.units(c.ayah[0], c.ayah[1])
          const units = [...ref.units]
          if (c.mutation) {
            let n = -1
            units.forEach((u, i) => {
              if (u !== 1 && ++n === c.mutation.unit) units[i] = c.mutation.to
            })
          }
          const diffs = compareCase(file, { ...c, input: { ...c.input, units, words: ref.words } }, heads, model.calibration.text)
          if (diffs.length) log(`FAIL ${c.id}: ${diffs.slice(0, 3).join(' | ')}`)
          if (diffs.length) failed++
          else passed++
        }
      }
    log(`engine live check: ${passed} passed, ${failed} failed`)
  }
  log(`diagnose ${JSON.stringify(await (await getClient()).diagnose())}`)
}

main()
  .catch((e) => log(`ERROR ${e.code ?? ''} ${e.message} ${e.fix ?? ''} ${JSON.stringify(e.errorCause ?? null)}`))
  .finally(() => log('DONE'))
