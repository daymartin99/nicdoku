// Makes the Mega batch: COUNT puzzles across SHARDS processes, then writes src/data/mega.ts.
// npm run mega:make -- [count=60] [shards=10]   (about 15 minutes on a 16-core laptop)
import { spawn } from 'node:child_process'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const count = Number(process.argv[2] ?? 60)
const shards = Number(process.argv[3] ?? 10)
const dir = mkdtempSync(join(tmpdir(), 'mega-'))
const per = Math.ceil(count / shards)
const runs = Array.from({ length: shards }, (_, s) => new Promise((resolve) => {
  const env = { ...process.env, MEGA_FROM: String(s * per), MEGA_TO: String(Math.min(count, (s + 1) * per)), MEGA_OUT: join(dir, `shard${s}.jsonl`) }
  spawn('npx', ['vitest', 'run', '--config', 'scripts/mega/vitest.config.ts'], { env, stdio: 'ignore', shell: true }).on('exit', resolve)
}))
await Promise.all(runs)
spawn('node', ['scripts/mega/write-mega.mjs', dir], { stdio: 'inherit', shell: true })
