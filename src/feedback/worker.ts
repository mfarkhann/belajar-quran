import { runEngine } from './engine'
import type { EngineInput } from './engine'

self.onmessage = (e: MessageEvent<EngineInput>) => {
  try {
    self.postMessage({ result: runEngine(e.data) })
  } catch (error) {
    self.postMessage({ error: error instanceof Error ? error.message : String(error) })
  }
}
