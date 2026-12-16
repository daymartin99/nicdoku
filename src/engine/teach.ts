// The "Why?" lessons: every hint, slowed down into a few frames that play on the board,
// so she can see the reasoning and not just the answer. Pure: a hint + the board in,
// frames out. The Game screen and the Moves page both play them.
//
// Added 16 Dec 2026: David uses the hints but "sometimes I don't get why that's right
// and I'm not getting better". The one-line hint text stays as it was; this is the
// "explain it" layer on top.

import { attackSet, contradictionTrail, makeBoard, type Board, type UnitRef } from './logic'
import { M_EMPTY, M_PIECE, knowledgeState, type Hint, type HintKind } from './hints'
import type { Puzzle } from './types'
import { neighbors8 } from './types'

export type Frame = {
  /** what this frame says, one or two short sentences */
  say: string
  /** rows, columns and colours in play; the rest of the board dims */
  units: UnitRef[]
  /** cells to pulse */
  glow: number[]
  /** imagined pieces ("picture a piece here") */
  ghostPiece: number[]
  /** imagined crosses, dropped in one after another */
  ghostX: number[]
  /** a real piece the frame is about (ringed, not dimmed) */
  source?: number
}

export type Lesson = {
  kind: HintKind
  /** the move's name, so it can be recognised next time */
  name: string
  /** the move in one line */
  rule: string
  /** how to spot it yourself */
  tip: string
  frames: Frame[]
}

/** Names and one-line rules for every move, in the order the solver tries them (easiest first). */
export const MOVES: { kind: HintKind; name: string; rule: string; tip: string }[] = [
  {
    kind: 'around',
    name: 'Clear around',
    rule: 'A piece rules out its row, its column, its colour and every cell touching it.',
    tip: 'Each time you place a piece, cross out its row, column, colour and the ring around it. Tidy does this in one tap.',
  },
  {
    kind: 'single',
    name: 'Last spot',
    rule: 'When a row, column or colour has one open cell left, the piece goes there.',
    tip: 'Hunt for the colour, row or column with the fewest open cells. Small colours are often a free piece.',
  },
  {
    kind: 'confine',
    name: 'Squeezed into a line',
    rule: "When a colour only fits in one row (or column), that line's piece belongs to the colour. Or the other way round.",
    tip: 'Look for long thin colours, or colours that your crosses have squeezed into a single row or column.',
  },
  {
    kind: 'pigeonhole',
    name: 'Locked group',
    rule: 'If 2 colours only fit in the same 2 rows, they fill those rows. The same works for 3 and 3.',
    tip: 'Find two small colours sharing the same two rows or columns. Everything else in those lines is out.',
  },
  {
    kind: 'blocking',
    name: 'Would block',
    rule: 'A cell is out if a piece there would cross out every open cell of some row, column or colour.',
    tip: "Check the cells right next to a tiny colour or a nearly-full row: a piece there often smothers it.",
  },
  {
    kind: 'contradiction',
    name: 'What if?',
    rule: 'Imagine a piece in a cell and follow the moves it forces. If the puzzle breaks, that cell is out.',
    tip: 'The hardest move. Try it on a cell between two small colours, and follow the chain one step at a time.',
  },
  {
    kind: 'wrongX',
    name: 'Stray X',
    rule: 'An X means "proven: no piece here". A guessed X can hide the answer.',
    tip: 'If no move seems to work, check your crosses. One X in the wrong place jams every rule.',
  },
]

export const moveInfo = (kind: HintKind) => MOVES.find((m) => m.kind === kind)!

const word = (u: UnitRef) => (u.type === 'row' ? 'row' : u.type === 'col' ? 'column' : 'colour')
const words = (u: UnitRef) => (u.type === 'row' ? 'rows' : u.type === 'col' ? 'columns' : 'colours')
const NUM = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten']
const num = (k: number) => NUM[k] ?? String(k)
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

function cellsOf(b: Board, u: UnitRef): number[] {
  return u.type === 'row' ? b.rows[u.index] : u.type === 'col' ? b.cols[u.index] : b.regs[u.index]
}

const frame = (f: Partial<Frame> & { say: string }): Frame => ({ units: [], glow: [], ghostPiece: [], ghostX: [], ...f })

/** The frames for one hint on this board. Never changes the board; frames are only pictures. */
export function lessonFor(p: Puzzle, marks: ArrayLike<number>, hint: Hint): Lesson {
  const info = moveInfo(hint.kind)
  const base = { kind: hint.kind, name: info.name, rule: info.rule, tip: info.tip }
  const b = makeBoard(p.n, p.regions)
  const open = (cells: number[]) => cells.filter((i) => marks[i] === M_EMPTY)
  const step = hint.step

  if (hint.kind === 'wrongX' || !step) {
    const i = hint.focus[0]
    return {
      ...base,
      frames: [
        frame({ say: 'This X is sitting on a cell that needs a piece.', glow: [i] }),
        frame({ say: 'An X should mean "proven: no piece here". A guessed one can hide the answer and jam every other move.', glow: [i] }),
        frame({ say: "Clear it, and only cross a cell once a move has ruled it out.", glow: [i] }),
      ],
    }
  }

  switch (step.kind) {
    case 'around': {
      const c = step.cell!
      const n = p.n
      const row: UnitRef = { type: 'row', index: (c / n) | 0 }
      const col: UnitRef = { type: 'col', index: c % n }
      const reg: UnitRef = { type: 'region', index: p.regions[c] }
      const elim = new Set(step.eliminate)
      const inLines = [...cellsOf(b, row), ...cellsOf(b, col)].filter((i) => elim.has(i))
      const inColour = cellsOf(b, reg).filter((i) => elim.has(i) && !inLines.includes(i))
      const ring = neighbors8(n, c).filter((i) => elim.has(i) && !inLines.includes(i) && !inColour.includes(i))
      const frames = [
        frame({ say: 'You have a piece here. Every row, column and colour gets exactly one piece.', source: c, glow: [c] }),
        frame({ say: 'So nothing else in its row or column can be a piece.', source: c, units: [row, col], ghostX: inLines }),
      ]
      if (inColour.length) {
        frames.push(frame({
          say: 'Same for its colour: it already has its piece.',
          source: c, units: [row, col, reg], ghostX: [...inLines, ...inColour],
        }))
      }
      if (ring.length) {
        frames.push(frame({
          say: 'And pieces can never touch, not even corner to corner.',
          source: c, units: [row, col, reg], glow: ring, ghostX: [...inLines, ...inColour, ...ring],
        }))
      }
      frames.push(frame({ say: 'Cross all of those out.', source: c, ghostX: step.eliminate }))
      return { ...base, frames }
    }

    case 'single': {
      const u = step.sources[0]
      const cell = step.place[0]
      const crossed = cellsOf(b, u).filter((i) => i !== cell && marks[i] !== M_EMPTY)
      return {
        ...base,
        frames: [
          frame({ say: `This ${word(u)} needs one piece.`, units: [u] }),
          frame({ say: 'Every other cell in it is already crossed out.', units: [u], glow: crossed }),
          frame({ say: 'Only one cell is left, so the piece must go there.', units: [u], glow: [cell], ghostPiece: [cell] }),
        ],
      }
    }

    case 'confine': {
      const src = step.sources[0], tgt = step.targets[0]
      const srcOpen = open(cellsOf(b, src))
      if (src.type === 'region') {
        return {
          ...base,
          frames: [
            frame({ say: "Look at where this colour's piece could still go.", units: [src], glow: srcOpen }),
            frame({ say: `Every one of those cells is in the same ${word(tgt)}.`, units: [src, tgt], glow: srcOpen }),
            frame({
              say: `So wherever its piece lands, it takes this ${word(tgt)}'s one piece.`,
              units: [src, tgt], glow: srcOpen,
            }),
            frame({ say: `No other colour can have a piece in this ${word(tgt)}. Cross those out.`, units: [tgt], ghostX: step.eliminate }),
          ],
        }
      }
      return {
        ...base,
        frames: [
          frame({ say: `Look at the open cells in this ${word(src)}.`, units: [src], glow: srcOpen }),
          frame({ say: "They're all the same colour.", units: [src, tgt], glow: srcOpen }),
          frame({ say: `So this ${word(src)}'s piece is also this colour's piece.`, units: [src, tgt], glow: srcOpen }),
          frame({ say: `The rest of the colour, outside this ${word(src)}, can't have a piece.`, units: [tgt], ghostX: step.eliminate }),
        ],
      }
    }

    case 'pigeonhole': {
      const k = step.sources.length
      const s0 = step.sources[0], t0 = step.targets[0]
      const srcOpen = open(step.sources.flatMap((u) => cellsOf(b, u)))
      const K = num(k)
      if (s0.type === 'region') {
        return {
          ...base,
          frames: [
            frame({ say: `These ${K} colours each need a piece.`, units: step.sources, glow: srcOpen }),
            frame({ say: `All their open cells sit inside these ${K} ${words(t0)}.`, units: [...step.sources, ...step.targets], glow: srcOpen }),
            frame({
              say: `${cap(K)} colours need ${K} pieces, and ${K} ${words(t0)} only hold ${K}. So these colours fill those ${words(t0)}.`,
              units: [...step.sources, ...step.targets], glow: srcOpen,
            }),
            frame({ say: `Nothing else in those ${words(t0)} can be a piece.`, units: step.targets, ghostX: step.eliminate }),
          ],
        }
      }
      return {
        ...base,
        frames: [
          frame({ say: `These ${K} ${words(s0)} each need a piece.`, units: step.sources, glow: srcOpen }),
          frame({ say: `Their open cells only come in these ${K} colours.`, units: [...step.sources, ...step.targets], glow: srcOpen }),
          frame({
            say: `${cap(K)} ${words(s0)} need ${K} pieces, and they can only come from these ${K} colours. So those colours are used up here.`,
            units: [...step.sources, ...step.targets], glow: srcOpen,
          }),
          frame({ say: `The rest of those colours, outside these ${words(s0)}, can't have a piece.`, units: step.targets, ghostX: step.eliminate }),
        ],
      }
    }

    case 'blocking': {
      const c = step.cell!
      const u = step.targets[0]
      const hits = [...attackSet(b, c)].filter((i) => marks[i] === M_EMPTY)
      const victims = open(cellsOf(b, u))
      return {
        ...base,
        frames: [
          frame({ say: 'Imagine a piece in this cell.', glow: [c], ghostPiece: [c] }),
          frame({ say: 'It would cross out its row, its column, its colour and every cell touching it.', ghostPiece: [c], ghostX: hits }),
          frame({
            say: `Now look at this ${word(u)}: every open cell it has would be gone.`,
            units: [u], ghostPiece: [c], ghostX: hits, glow: victims,
          }),
          frame({ say: `That leaves this ${word(u)} nowhere for its piece, so a piece here is impossible.`, units: [u], ghostPiece: [c], ghostX: hits }),
          frame({ say: "So this cell can't hold a piece. Cross it out.", ghostX: [c] }),
        ],
      }
    }

    case 'contradiction': {
      const c = step.cell!
      const s = knowledgeState(p, marks)
      const trail = contradictionTrail(b, s, c)
      const firstHits = [...attackSet(b, c)].filter((i) => marks[i] === M_EMPTY)
      const allX = [...new Set([...firstHits, ...trail.crosses])]
      const frames = [
        frame({ say: 'Imagine a piece in this cell.', glow: [c], ghostPiece: [c] }),
        frame({ say: 'It would cross out its row, its column, its colour and its neighbours.', ghostPiece: [c], ghostX: firstHits }),
      ]
      if (trail.pieces.length) {
        frames.push(frame({
          say: trail.pieces.length === 1
            ? 'That forces another piece: the last spot left somewhere.'
            : `That forces ${num(trail.pieces.length)} more pieces, each one the last spot left somewhere.`,
          ghostPiece: [c, ...trail.pieces], glow: trail.pieces, ghostX: allX,
        }))
      }
      const br = trail.broken
      const ghosts = [c, ...trail.pieces]
      if (br?.unit) {
        const u = br.unit
        const doubled = cellsOf(b, u).filter((i) => ghosts.includes(i) || marks[i] === M_PIECE).length > 1
        frames.push(frame({
          say: doubled ? `Now this ${word(u)} would have two pieces.` : `Now this ${word(u)} has no open cell left at all.`,
          units: [u], ghostPiece: ghosts, ghostX: allX, glow: cellsOf(b, u),
        }))
      } else if (br?.touching) {
        frames.push(frame({ say: 'Now two pieces would be touching.', ghostPiece: ghosts, ghostX: allX, glow: br.touching }))
      }
      frames.push(frame({ say: "One piece here breaks the puzzle, so this cell can't hold one. Cross it out.", ghostX: [c] }))
      return { ...base, frames }
    }
  }
  return { ...base, frames: [frame({ say: hint.text, glow: hint.focus, units: hint.units })] }
}

/** Every cell a frame wants seen; everything else dims when the frame names any units or cells. */
export function frameSpotlight(n: number, regions: ArrayLike<number>, f: Frame): Set<number> {
  const out = new Set<number>([...f.glow, ...f.ghostPiece, ...f.ghostX])
  if (f.source !== undefined) out.add(f.source)
  for (const u of f.units) {
    for (let i = 0; i < n * n; i++) {
      const hit = u.type === 'row' ? ((i / n) | 0) === u.index : u.type === 'col' ? i % n === u.index : regions[i] === u.index
      if (hit) out.add(i)
    }
  }
  return out
}
