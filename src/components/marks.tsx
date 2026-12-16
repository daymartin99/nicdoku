// Marks drawn on a cell, shared by the game board and the Moves page's worked examples.

import type { ComponentChildren } from 'preact'
import { M_EMPTY, M_PIECE } from '../engine/hints'
import { frameSpotlight, type Frame } from '../engine/teach'

const X_PATH = 'M4.7 4.7l14.6 14.6M19.3 4.7 4.7 19.3'

/** White X; `wrong` = red X with a dark outline (readable on orange/coral); `draft` = pencil/preview; `ghost` = a lesson's imagined X. */
export const XMark = ({ wrong = false, draft = false, ghost = false, delay = 0 }: { wrong?: boolean; draft?: boolean; ghost?: boolean; delay?: number }) => (
  <svg
    class={`xmark${draft ? ' draft' : ''}${wrong ? ' wrong' : ''}${ghost ? ' ghost' : ''}`}
    viewBox="0 0 24 24"
    aria-hidden="true"
    style={ghost ? ({ '--d': `${delay}ms` } as never) : undefined}
  >
    {wrong && <path d={X_PATH} stroke="#5C1D2A" stroke-width={6.2} stroke-linecap="round" fill="none" />}
    <path
      class="x-main"
      d={X_PATH}
      stroke={wrong ? '#FF4F4F' : '#fff'}
      stroke-width={draft || ghost ? 3 : 3.85}
      stroke-linecap="round"
      fill="none"
    />
  </svg>
)

export type FrameView = {
  frame: Frame
  spot: Set<number>
  glow: Set<number>
  ghostPiece: Set<number>
  /** imagined crosses new to this frame → their drop-in delay; ones carried over show at once */
  ghostX: Map<number, number>
}

/** Precomputes what a lesson frame paints on a board. */
export function frameView(n: number, regions: ArrayLike<number>, frame: Frame, prev: Frame | null): FrameView {
  const before = new Set(prev?.ghostX ?? [])
  const fresh = frame.ghostX.filter((i) => !before.has(i))
  const gap = fresh.length ? Math.min(70, 700 / fresh.length) : 0
  const ghostX = new Map<number, number>()
  for (const i of frame.ghostX) ghostX.set(i, before.has(i) ? -1 : Math.round(fresh.indexOf(i) * gap))
  return {
    frame,
    spot: frameSpotlight(n, regions, frame),
    glow: new Set(frame.glow),
    ghostPiece: new Set(frame.ghostPiece),
    ghostX,
  }
}

/** Classes and overlays a lesson frame adds to one cell. */
export function frameCell(v: FrameView, i: number, mark: number, piece: () => ComponentChildren) {
  const cls: string[] = []
  if (v.glow.has(i)) cls.push('teach-glow')
  if (v.frame.source === i) cls.push('source')
  if (v.spot.size && !v.spot.has(i)) cls.push('dim')
  const extra: ComponentChildren[] = []
  if (v.ghostPiece.has(i) && mark !== M_PIECE) {
    extra.push(<span key="gp" class="ghost-piece">{piece()}</span>)
  }
  const d = v.ghostX.get(i)
  if (d !== undefined && mark === M_EMPTY && !v.ghostPiece.has(i)) {
    extra.push(<XMark key="gx" ghost delay={Math.max(0, d)} />)
  }
  return { cls, extra }
}
