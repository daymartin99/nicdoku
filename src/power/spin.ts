import { signal } from '@preact/signals'
import type { SpinKind } from './timeline'

/** How the board is turned right now (Power Hour only). `pulse` is a short-lived rock/wobble animation. */
export const spin = signal<{ deg: number; mirror: boolean; pulse: { kind: SpinKind; t: number } | null }>({
  deg: 0,
  mirror: false,
  pulse: null,
})

/** When the last Wild colour swap landed (drives a short glitch on the board). */
export const swapPulse = signal(0)

/**
 * Pieces ride a board turn, then roll back the right way up with a little rock once the board
 * has settled (David, 17 Dec 2026: "they roll with the change and animate themselves back right
 * … with a little rocking motion"). `--upright` is the inverse of the board's
 * `rotate(deg) scaleX(m)`; `--ride` is how far the last turn carried them, which the roll
 * animation starts from. A turn remounts the board (spin-inner is keyed on the pulse), so the
 * animation plays once per turn; `rolling` is only on for a moment so a piece placed later
 * just appears upright.
 */
export function upright(s: { deg: number; mirror: boolean }, ride: number, rolling: boolean): {
  style: Record<string, string>
  rolling: boolean
} {
  return {
    style: { '--upright': `scaleX(${s.mirror ? -1 : 1}) rotate(${-s.deg}deg)`, '--ride': `${ride}deg` },
    rolling: rolling && ride % 360 !== 0,
  }
}

/** Degrees the board turned at the latest pulse, remembered between renders. */
export function rideTracker() {
  let t = 0, deg = 0, ride = 0
  return (s: { deg: number; pulse: { t: number } | null }) => {
    const pt = s.pulse?.t ?? 0
    if (pt !== t) {
      ride = pt ? s.deg - deg : 0
      t = pt
    }
    deg = s.deg
    return ride
  }
}

export function resetSpin() {
  spin.value = { deg: 0, mirror: false, pulse: null }
}

/**
 * Map a screen point back to board coordinates when the board is rotated/mirrored.
 * Board transform is `rotate(deg) scaleX(m)` about its centre, so the inverse is scaleX(m)·rotate(−deg).
 */
export function unspinPoint(x: number, y: number, rect: DOMRect): { x: number; y: number } {
  const { deg, mirror } = spin.value
  if (!deg && !mirror) return { x, y }
  const cx = rect.left + rect.width / 2, cy = rect.top + rect.height / 2
  const a = (-deg * Math.PI) / 180
  let dx = (x - cx) * Math.cos(a) - (y - cy) * Math.sin(a)
  const dy = (x - cx) * Math.sin(a) + (y - cy) * Math.cos(a)
  if (mirror) dx = -dx
  return { x: cx + dx, y: cy + dy }
}
