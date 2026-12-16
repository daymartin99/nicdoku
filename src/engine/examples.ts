// One small worked board per move, for the Moves page. Found by playing generated 6x6 puzzles
// hint by hint and keeping the clearest moment each move came up (16 Dec 2026). Stored as plain
// strings so a change to the generator can never quietly change what the lesson shows.

import type { HintKind } from './hints'
import type { Puzzle } from './types'

type Example = { n: number; regions: string; solution: string; marks: string }

const EXAMPLES: Record<HintKind, Example> = {
  around: { n: 6, regions: '110000155200155222555332445533455555', solution: '205314', marks: '110000011011011100110001020000010000' },
  single: { n: 6, regions: '111100331111333312333312533412533444', solution: '425130', marks: '111121000111000010000010000010000011' },
  confine: { n: 6, regions: '333330331112333222354442554442554444', solution: '524031', marks: '111112110011000001000001000001000001' },
  pigeonhole: { n: 6, regions: '011111221231222233222333444553445553', solution: '052413', marks: '211111110110100000100000100000100000' },
  blocking: { n: 6, regions: '000111020121222221332221334421334555', solution: '153024', marks: '000000010010000001001111110011111000' },
  contradiction: { n: 6, regions: '002211022113424133424435444445444555', solution: '031425', marks: '010100010010101000101101100110100000' },
  wrongX: { n: 6, regions: '111100331111333312333312533412533444', solution: '425130', marks: '000000000000000001000000000000000000' },
}

export function exampleFor(kind: HintKind): { puzzle: Puzzle; marks: number[] } {
  const e = EXAMPLES[kind]
  const digits = (s: string) => s.split('').map(Number)
  return {
    puzzle: { id: `example-${kind}`, n: e.n, regions: digits(e.regions), solution: digits(e.solution), grade: 0, difficulty: 'easy' },
    marks: digits(e.marks),
  }
}
