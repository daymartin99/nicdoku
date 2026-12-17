// Joins the maker's shards into src/data/mega.ts: only puzzles that solved by logic with one answer.
// Usage: node scripts/mega/write-mega.mjs <dir with shard*.jsonl>
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const dir = process.argv[2]
const rows = readdirSync(dir).filter((f) => f.endsWith('.jsonl'))
  .flatMap((f) => readFileSync(join(dir, f), 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l)))
  .filter((r) => r.ok)
  .sort((a, b) => a.k - b.k)
const code = (r) => [...r.regions, ...r.solution].map((v) => v.toString(36)).join('') + ':' + Math.max(1, r.grade)
const body = rows.map((r) => `  '${code(r)}',`).join('\n')
writeFileSync('src/data/mega.ts', `// The pre-made 16x16 Mega dailies, made by scripts/mega (npm run mega:make). Do not edit by hand.
// Each: 256 region digits, then 16 solution columns (base 36), then ':' and its grade.
export const MEGA: string[] = [
${body}
]
`)
console.log(`wrote ${rows.length} puzzles`)
