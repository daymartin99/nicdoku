// The Moves page: every hint is one of seven moves. Each has a small worked board that plays the
// move frame by frame, the rule in one line, how to spot it, and how often she has asked for it.
// Added 16 Dec 2026 alongside the "Why?" lessons, so the moves can be learnt away from a live puzzle.

import { useMemo, useState } from 'preact/hooks'
import { signal } from '@preact/signals'
import { go, type Route } from '../router'
import { MOVES, lessonFor } from '../engine/teach'
import { computeHint, type HintKind } from '../engine/hints'
import { exampleFor } from '../engine/examples'
import { progress } from '../state/progress'
import { useAutoplay } from '../state/teach'
import { LessonBoard } from '../components/LessonBoard'
import { BackIcon } from '../components/Icons'
import { StepDots } from '../components/StepDots'
import './moves.css'

const back = signal<Route>('home')
const opened = signal<HintKind>('around')

/** Open the Moves page, optionally on one move, and come back to `from`. */
export function openMoves(from: Route, kind?: HintKind) {
  back.value = from
  if (kind) opened.value = kind
  go('moves')
}

export function MovesScreen() {
  const counts = progress.value.moves ?? {}
  const most = MOVES.reduce<HintKind | null>((best, m) => ((counts[m.kind] ?? 0) > (best ? counts[best] ?? 0 : 0) ? m.kind : best), null)
  return (
    <div class="screen moves fade-in">
      <div class="topbar">
        <button class="round-btn" onClick={() => go(back.value)} aria-label="Back">
          <BackIcon />
        </button>
        <h1>The moves</h1>
        <span style={{ width: 52 }} />
      </div>
      <p class="moves-intro">
        Every hint is one of these moves. Watch each one play out, then try spotting it before you tap Hint.
      </p>
      {MOVES.map((m, k) => {
        const open = opened.value === m.kind
        const asked = counts[m.kind] ?? 0
        return (
          <div key={m.kind} class={`card move-card${open ? ' open' : ''}`}>
            <button
              class="move-head"
              aria-expanded={open}
              onClick={(e) => {
                opened.value = m.kind
                // the card above folds away as this one opens, so bring this one's head to the top
                const el = e.currentTarget as HTMLElement
                requestAnimationFrame(() => el.scrollIntoView({ block: 'start', behavior: 'smooth' }))
              }}
            >
              <span class="move-num">{k + 1}</span>
              <span class="move-name">{m.name}</span>
              {m.kind === most && <span class="move-badge">your most asked</span>}
              {asked > 0 && <span class="move-count">{asked}×</span>}
            </button>
            {open && <MovePlayer kind={m.kind} />}
          </div>
        )
      })}
    </div>
  )
}

function MovePlayer({ kind }: { kind: HintKind }) {
  const info = MOVES.find((m) => m.kind === kind)!
  const { puzzle, marks, lesson } = useMemo(() => {
    const ex = exampleFor(kind)
    return { ...ex, lesson: lessonFor(ex.puzzle, ex.marks, computeHint(ex.puzzle, ex.marks)!) }
  }, [kind])
  const [ix, setIx] = useState(0)
  const play = useAutoplay(lesson.frames, ix, setIx)
  const frame = lesson.frames[ix]
  return (
    <div class="move-body fade-in">
      <p class="move-rule">{info.rule}</p>
      <LessonBoard puzzle={puzzle} marks={marks} frame={frame} prev={ix > 0 ? lesson.frames[ix - 1] : null} />
      <p key={ix} class="move-say fade-in" aria-live="polite">{frame.say}</p>
      <StepDots count={lesson.frames.length} ix={ix} playing={play.playing} onStep={play.step} onReplay={play.replay} />
      <p class="move-tip"><b>Spot it:</b> {info.tip}</p>
    </div>
  )
}
