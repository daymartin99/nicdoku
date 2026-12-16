// A small, untappable board that plays one lesson frame: the Moves page's worked examples.

import { M_PIECE, M_WRONG, M_X } from '../engine/hints'
import type { Frame } from '../engine/teach'
import type { Puzzle } from '../engine/types'
import { assignColours } from '../engine/colours'
import { theme, pieceArt } from '../state/theme'
import { settings } from '../state/settings'
import { Piece } from './Piece'
import { XMark, frameCell, frameView } from './marks'

export function LessonBoard({ puzzle, marks, frame, prev }: { puzzle: Puzzle; marks: number[]; frame: Frame; prev: Frame | null }) {
  const { n, regions } = puzzle
  const palette = theme.value.palette
  const colourOf = assignColours(n, regions, palette)
  const view = frameView(n, regions, frame, prev)
  const art = () => <Piece art={pieceArt.value} />
  return (
    <div class="board-card lesson-board">
      <div
        class="board"
        style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))`, gridTemplateRows: `repeat(${n}, minmax(0, 1fr))`, gap: '5px', '--n': n } as never}
        aria-hidden="true"
      >
        {Array.from({ length: n * n }, (_, i) => {
          const m = marks[i]
          const bits = frameCell(view, i, m, art)
          const cls = ['cell', ...bits.cls]
          if (settings.value.patterns) cls.push(`pat-${regions[i] % 6}`)
          return (
            <div key={i} class={cls.join(' ')} style={{ background: palette[colourOf[regions[i]]] }}>
              {m === M_X && <XMark />}
              {m === M_WRONG && <XMark wrong />}
              {m === M_PIECE && art()}
              {bits.extra}
            </div>
          )
        })}
      </div>
    </div>
  )
}
