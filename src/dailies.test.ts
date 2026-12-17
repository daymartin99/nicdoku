import { describe, expect, it } from 'vitest'
import { DAILY_SLOTS, TRIO_FROM, MEGA_FROM, MEGA_N, classicSeed, classicSpec, dailyLineup, dailyPlan, isMegaDay, megaIndex, slotOf } from './dailies'
import { MEGA } from './data/mega'
import { decodeMega, megaPuzzle } from './data/megaPuzzles'
import { findSolutions } from './engine/solver'
import { neighbors8 } from './engine/types'
import { generatePuzzle } from './engine/generate'
import { minDistance, widenPalette } from './engine/colours'
import { PALETTES } from './themes/palettes'
import { NEON } from './power/palette'
import { addDays } from './stats/metrics'

describe('three dailies', () => {
  it('days before the switch keep the single classic daily, same puzzle as before', () => {
    const day = addDays(TRIO_FROM, -3)
    const lineup = dailyLineup(day)
    expect(lineup).toHaveLength(1)
    expect(lineup[0]).toMatchObject({ slot: 'special', kind: 'classic', seed: classicSeed(day), ...classicSpec(day) })
  })

  it('from the switch: Calm, Wild and a wildcard, each its own puzzle', () => {
    const lineup = dailyLineup(TRIO_FROM)
    expect(lineup.map((p) => p.slot)).toEqual(DAILY_SLOTS)
    expect(new Set(lineup.map((p) => p.seed)).size).toBe(3)
  })

  it('the wildcard covers giant, mini, stripes and classic through a week', () => {
    const kinds = Array.from({ length: 7 }, (_, k) => dailyPlan(addDays(TRIO_FROM, k), 'special').kind)
    expect(new Set(kinds)).toEqual(new Set(['giant', 'mini', 'stripes', 'classic']))
    const giants = Array.from({ length: 7 }, (_, k) => dailyPlan(addDays(TRIO_FROM, k), 'special')).filter((p) => p.kind === 'giant')
    for (const g of giants) expect(g.n).toBeGreaterThanOrEqual(12)
  })

  it('a classic wildcard is the exact puzzle the old daily would have been', () => {
    const wed = '2026-11-11' // a Wednesday
    const p = dailyPlan(wed, 'special')
    expect(p.kind).toBe('classic')
    expect(p.seed).toBe(classicSeed(wed))
  })

  it('old solves without a slot count as the wildcard', () => {
    expect(slotOf({})).toBe('special')
    expect(slotOf({ dailySlot: 'calm' })).toBe('calm')
  })

  it('every daily in a week builds a puzzle of the right size', () => {
    for (let k = 0; k < 7; k++) {
      for (const plan of dailyLineup(addDays(TRIO_FROM, k))) {
        const p = generatePuzzle(plan.n, plan.seed, { difficulty: plan.difficulty, style: plan.style, maxAttempts: plan.maxAttempts })
        expect(p.regions.length, `${plan.day} ${plan.slot}`).toBe(plan.n * plan.n)
        expect(new Set(p.regions).size).toBe(plan.n)
      }
    }
  }, 120_000)

  it('the old classic generator is unchanged by the new styles', () => {
    const a = generatePuzzle(8, 'same-seed', { difficulty: 'medium' })
    const b = generatePuzzle(8, 'same-seed', { difficulty: 'medium', style: 'classic' })
    expect(b.regions).toEqual(a.regions)
    expect(b.id).toBe(a.id)
  })
})

describe('colours for giant boards', () => {
  it('every palette tops up to 13 distinct colours', () => {
    for (const [name, pal] of Object.entries({ ...PALETTES, neon: NEON })) {
      const wide = widenPalette(pal, 13)
      expect(wide, name).toHaveLength(13)
      expect(new Set(wide).size, name).toBe(13)
      expect(wide.slice(0, pal.length)).toEqual(pal)
      expect(minDistance(wide), name).toBeGreaterThan(8)
    }
  })
})

describe('Mega: a pre-made 16x16 Wildcard on one random day a week', () => {
  const weekOf = (monday: string) => Array.from({ length: 7 }, (_, k) => addDays(monday, k))

  it('never before it started', () => {
    for (let k = 1; k <= 60; k++) expect(isMegaDay(addDays(MEGA_FROM, -k))).toBe(false)
  })

  it('exactly one a week, on different days of the week, the next puzzle each week', () => {
    const firstMonday = '2026-12-21'
    const days: string[] = []
    for (let w = 0; w < 52; w++) {
      const megas = weekOf(addDays(firstMonday, 7 * w)).filter(isMegaDay)
      expect(megas, `week of ${addDays(firstMonday, 7 * w)}`).toHaveLength(1)
      days.push(megas[0])
    }
    expect(new Set(days.map((d) => new Date(d + 'T12:00:00').getDay())).size).toBeGreaterThan(4)
    expect(days.map(megaIndex)).toEqual(days.map((_, w) => w + 1))
  })

  it('takes the Wildcard slot only; Calm and Wild are untouched', () => {
    const day = weekOf('2026-12-21').find(isMegaDay)!
    const [calm, wild, special] = dailyLineup(day)
    expect(special).toMatchObject({ kind: 'mega', n: MEGA_N, mega: megaIndex(day) })
    expect(calm.kind).toBe('calm')
    expect(wild.kind).toBe('wild')
  })

  it('every shipped puzzle is a proper one: 16 colours, one piece per row, column and colour, none touching', () => {
    expect(MEGA.length).toBeGreaterThanOrEqual(52) // a year before any repeats
    for (const code of MEGA) {
      const { regions, solution } = decodeMega(code, MEGA_N)
      expect(regions).toHaveLength(MEGA_N * MEGA_N)
      expect(new Set(regions).size).toBe(MEGA_N)
      expect(new Set(solution).size).toBe(MEGA_N)
      const cells = solution.map((c, r) => r * MEGA_N + c)
      expect(new Set(cells.map((i) => regions[i])).size).toBe(MEGA_N)
      for (const i of cells) for (const j of neighbors8(MEGA_N, i)) expect(cells).not.toContain(j)
    }
  })

  it('a shipped puzzle has exactly one answer, and loads by week', () => {
    const p = megaPuzzle(1, 'x', MEGA_N)
    expect(findSolutions(MEGA_N, p.regions, 2)).toHaveLength(1)
    expect(megaPuzzle(1 + MEGA.length, 'x', MEGA_N).regions).toEqual(p.regions) // wraps round after the list
  }, 60_000)
})
