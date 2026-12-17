import { describe, expect, test } from 'vitest'
import { upright, rideTracker } from './spin'

describe('upright', () => {
  test('undoes the board turn so a piece ends the right way up', () => {
    expect(upright({ deg: 0, mirror: false }, 0, false).style['--upright']).toBe('scaleX(1) rotate(0deg)')
    expect(upright({ deg: 90, mirror: false }, 90, true).style['--upright']).toBe('scaleX(1) rotate(-90deg)')
    expect(upright({ deg: 450, mirror: true }, 90, true).style['--upright']).toBe('scaleX(-1) rotate(-450deg)')
  })
  test('only rolls when the last turn moved the board', () => {
    expect(upright({ deg: 90, mirror: false }, 90, true).rolling).toBe(true)
    expect(upright({ deg: 90, mirror: false }, 90, false).rolling).toBe(false)
    expect(upright({ deg: 90, mirror: false }, 0, true).rolling).toBe(false) // a rock or wobble
    expect(upright({ deg: 360, mirror: false }, 360, true).rolling).toBe(false) // a full spin lands upright
  })
})

describe('rideTracker', () => {
  test('remembers how far the latest turn carried the board', () => {
    const ride = rideTracker()
    expect(ride({ deg: 0, pulse: null })).toBe(0)
    expect(ride({ deg: 90, pulse: { t: 1 } })).toBe(90)
    expect(ride({ deg: 90, pulse: { t: 1 } })).toBe(90) // re-render, same turn
    expect(ride({ deg: 180, pulse: { t: 2 } })).toBe(90)
    expect(ride({ deg: 180, pulse: { t: 3 } })).toBe(0) // a wobble: no turn
    expect(ride({ deg: 0, pulse: null })).toBe(0)
  })
})
