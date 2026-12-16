import { describe, expect, it } from 'vitest'
import { generatePuzzle } from './generate'
import { computeHint, M_EMPTY, M_PIECE, M_X, type HintKind } from './hints'
import { lessonFor, MOVES } from './teach'

/** Plays a puzzle hint by hint and checks every lesson along the way. */
function walk(n: number, seed: string, seen: Set<HintKind>, sabotage = false) {
  const p = generatePuzzle(n, seed)
  const marks = new Array(n * n).fill(M_EMPTY)
  if (sabotage) marks[p.solution[0]] = M_X
  for (let guard = 0; guard < 500; guard++) {
    if (marks.filter((m) => m === M_PIECE).length === n) break
    const h = computeHint(p, marks)!
    const lesson = lessonFor(p, marks, h)
    seen.add(lesson.kind)
    expect(lesson.name.length).toBeGreaterThan(3)
    expect(lesson.frames.length).toBeGreaterThanOrEqual(2)
    for (const f of lesson.frames) {
      expect(f.say.length).toBeGreaterThan(10)
      // no row/column numbers on the board, so never make her count
      expect(f.say).not.toMatch(/(row|column)s? \d/)
      for (const i of [...f.glow, ...f.ghostPiece, ...f.ghostX]) expect(i >= 0 && i < n * n).toBe(true)
    }
    // the last frame shows exactly what "Do it for me" will do
    const last = lesson.frames[lesson.frames.length - 1]
    if (h.kind !== 'wrongX') {
      expect(new Set(last.ghostX)).toEqual(new Set(h.apply.cross))
      expect(new Set(last.ghostPiece)).toEqual(new Set(h.apply.place))
    }
    marks.forEach((_, i) => {
      if (h.apply.clear.includes(i)) marks[i] = M_EMPTY
      if (h.apply.cross.includes(i) && marks[i] === M_EMPTY) marks[i] = M_X
      if (h.apply.place.includes(i)) marks[i] = M_PIECE
    })
  }
}

describe('lessons', () => {
  it('every hint on the way through a puzzle has a lesson that ends on the hint itself', () => {
    const seen = new Set<HintKind>()
    for (const n of [6, 8, 9, 10]) for (let k = 0; k < 6; k++) walk(n, `teach-${n}-${k}`, seen)
    walk(8, 'teach-sabotage', seen, true)
    // the sweep reaches the common moves; harder ones are checked by the examples test
    for (const k of ['around', 'single', 'confine', 'wrongX'] as HintKind[]) expect(seen.has(k)).toBe(true)
  })

  it('names every move once', () => {
    expect(new Set(MOVES.map((m) => m.kind)).size).toBe(MOVES.length)
  })
})

describe('worked examples', () => {
  it('each example board plays the move it is filed under', async () => {
    const { exampleFor } = await import('./examples')
    for (const m of MOVES) {
      const { puzzle, marks } = exampleFor(m.kind)
      const h = computeHint(puzzle, marks)!
      expect(h.kind).toBe(m.kind)
      expect(lessonFor(puzzle, marks, h).frames.length).toBeGreaterThanOrEqual(3)
    }
  })
})
