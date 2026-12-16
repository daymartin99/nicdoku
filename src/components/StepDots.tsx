// Back · one dot per frame · next (or replay at the end): the lesson player's controls.

export function StepDots({ count, ix, playing, onStep, onReplay }: {
  count: number
  ix: number
  playing: boolean
  onStep: (to: number) => void
  onReplay: () => void
}) {
  const atEnd = ix >= count - 1
  return (
    <div class="step-dots">
      <button class="step-btn" onClick={() => onStep(ix - 1)} disabled={ix === 0} aria-label="Previous step">‹</button>
      <span class="dots" aria-label={`Step ${ix + 1} of ${count}`}>
        {Array.from({ length: count }, (_, i) => (
          <button key={i} class={`dot${i === ix ? ' now' : i < ix ? ' done' : ''}${i === ix && playing ? ' playing' : ''}`} onClick={() => onStep(i)} aria-label={`Step ${i + 1}`} />
        ))}
      </span>
      {atEnd ? (
        <button class="step-btn" onClick={onReplay} aria-label="Play again">↻</button>
      ) : (
        <button class="step-btn" onClick={() => onStep(ix + 1)} aria-label="Next step">›</button>
      )}
    </div>
  )
}
