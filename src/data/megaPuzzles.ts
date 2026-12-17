// Decodes the pre-made Mega dailies (src/data/mega.ts, written by scripts/mega). Loaded on
// demand, so the puzzles only download on a Mega day.
import type { Puzzle } from '../engine/types'
import { DIFFICULTY_BY_GRADE } from '../engine/types'
import { MEGA } from './mega'

/** One shipped puzzle: n*n region digits then n solution columns, base 36, plus its grade. */
export function decodeMega(code: string, n: number): { regions: number[]; solution: number[]; grade: number } {
  const [cells, grade] = code.split(':')
  const digits = [...cells].map((c) => parseInt(c, 36))
  return { regions: digits.slice(0, n * n), solution: digits.slice(n * n), grade: Number(grade) }
}

export function encodeMega(regions: number[], solution: number[], grade: number): string {
  return [...regions, ...solution].map((v) => v.toString(36)).join('') + ':' + grade
}

export function megaPuzzle(index: number, id: string, n: number): Puzzle {
  const { regions, solution, grade } = decodeMega(MEGA[((index % MEGA.length) + MEGA.length) % MEGA.length], n)
  return { id, n, regions, solution, grade, difficulty: DIFFICULTY_BY_GRADE[grade] }
}
