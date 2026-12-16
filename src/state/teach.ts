// The open "Why?" lesson on the game board, and the hint counts per move that the Moves page shows.

import { computed, effect, signal } from '@preact/signals'
import { useEffect, useState } from 'preact/hooks'
import type { Frame, Lesson } from '../engine/teach'
import type { HintKind } from '../engine/hints'
import { activeHint } from './game'
import { progress, patchProgress } from './progress'
import { spin } from '../power/spin'

export const lesson = signal<Lesson | null>(null)
export const frameIx = signal(0)
export const currentFrame = computed<Frame | null>(() => lesson.value?.frames[frameIx.value] ?? null)
/** the frame before this one, so only crosses new to this frame drop in */
export const previousFrame = computed<Frame | null>(() => (frameIx.value > 0 ? lesson.value?.frames[frameIx.value - 1] ?? null : null))

export function openLesson(l: Lesson) {
  frameIx.value = 0
  lesson.value = l
}

export function closeLesson() {
  lesson.value = null
}

// a hint that closes (followed by hand, undone, "Do it for me") takes its lesson with it
effect(() => {
  if (!activeHint.value) lesson.value = null
})

/** One more hint asked for on this move (the Moves page shows which ones she leans on). */
export function countHint(kind: HintKind) {
  const moves = progress.value.moves ?? {}
  patchProgress({ moves: { ...moves, [kind]: (moves[kind] ?? 0) + 1 } })
}

/** How long a frame stays up: long enough to read it twice. */
export const dwellMs = (f: Frame) => 1500 + f.say.length * 42

/** Plays frames one after another, stopping on the last; any manual step stops the autoplay. */
export function useAutoplay(frames: Frame[] | null, ix: number, setIx: (i: number) => void) {
  const [playing, setPlaying] = useState(true)
  useEffect(() => {
    if (!frames || !playing) return
    if (ix >= frames.length - 1) {
      setPlaying(false)
      return
    }
    const t = setTimeout(() => setIx(ix + 1), dwellMs(frames[ix]))
    return () => clearTimeout(t)
  }, [frames, ix, playing])
  return {
    playing,
    step: (to: number) => {
      setPlaying(false)
      setIx(Math.max(0, Math.min((frames?.length ?? 1) - 1, to)))
    },
    replay: () => {
      setIx(0)
      setPlaying(true)
    },
  }
}

/**
 * Words follow what she sees: once the board is turned a quarter, a highlighted row runs up the
 * screen, so the text says "column" (and the other way round). Mirroring doesn't swap them.
 */
export const quarterTurned = computed(() => Math.round(spin.value.deg / 90) % 2 !== 0)

export function asSeen(text: string, turned = quarterTurned.value): string {
  if (!turned) return text
  return text.replace(/\b([Rr]ow|[Cc]olumn)(s?)\b/g, (_, w: string, s: string) => {
    const swap = w.toLowerCase() === 'row' ? 'column' : 'row'
    return (w[0] === w[0].toUpperCase() ? swap[0].toUpperCase() + swap.slice(1) : swap) + s
  })
}
