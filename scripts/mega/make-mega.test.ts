// Makes the pre-made 16x16 Mega dailies (David, 17 Dec 2026). Too slow to build on a phone
// (80–120 s each on the laptop), so they're made here and shipped in src/data/mega.ts.
// Run: npm run mega:make  (shards across cores; then mega:write joins them into the data file)
import { test } from 'vitest'
import { appendFileSync } from 'node:fs'
import { generatePuzzle } from '../../src/engine/generate'
import { solveLogically } from '../../src/engine/logic'
import { findSolutions } from '../../src/engine/solver'

const N = 16
const from = Number(process.env.MEGA_FROM ?? 0)
const to = Number(process.env.MEGA_TO ?? 1)
const out = process.env.MEGA_OUT ?? 'mega.jsonl'

test('make mega puzzles', () => {
  for (let k = from; k < to; k++) {
    const t = Date.now()
    const p = generatePuzzle(N, `nicdoku:mega:${k}`, { maxAttempts: 40 })
    const logic = solveLogically(N, p.regions)
    const unique = findSolutions(N, p.regions, 2).length === 1
    appendFileSync(out, JSON.stringify({ k, ok: logic.solved && unique, grade: logic.maxLevel, ms: Date.now() - t, regions: p.regions, solution: p.solution }) + '\n')
  }
}, 24 * 3600_000)
