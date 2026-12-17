// Moves between sessions, puzzles and screens.

import { signal } from '@preact/signals'
import { requestPuzzle } from './worker/client'
import { go } from './router'
import { startGame, clearFinishedGame, game } from './state/game'
import {
  progress, patchProgress, startSession, finishSession, sessionSeed, planSession, dailyResult,
  restingToday,
  powerWaiting,
  inCooldown,
} from './state/progress'
import { theme } from './state/theme'
import { localDay } from './db'
import { dailyPlan, dailyLineup, type DailyPlan, type DailySlot } from './dailies'
import { ARCHIVE_PER_DAY, SESSION_SIZE, sizeForLevel } from './config'

export const loading = signal(false)

async function launch(fn: () => Promise<void>) {
  // nothing starts while resting (after a Power run, or once today's Power minutes are used)
  if (loading.value || restingToday() || powerWaiting()) return
  loading.value = true
  try {
    await fn()
    go('game')
  } finally {
    loading.value = false
  }
}

/** Warm the worker cache for the upcoming puzzles of a session. */
function prefetch(fromIndex: number) {
  const pr = progress.value
  const s = pr.session
  if (!s) return
  for (let k = fromIndex; k < s.plan.length; k++) {
    const level = s.levelAtStart + k
    requestPuzzle(s.plan[k].n, sessionSeed(pr, level), s.plan[k].difficulty).catch(() => {})
  }
}

async function playSessionPuzzle() {
  const pr = progress.value
  const s = pr.session!
  const spec = s.plan[s.index]
  const level = s.levelAtStart + s.index
  const puzzle = await requestPuzzle(spec.n, sessionSeed(pr, level), spec.difficulty)
  startGame({ puzzle, mode: 'session', level, sessionId: s.id, themeId: theme.value.id })
  prefetch(s.index + 1)
}

export function startBreak() {
  const s = progress.value.session
  // app was closed on the last win screen: wrap the break up properly
  if (s && !s.finishedAt && s.index >= SESSION_SIZE) {
    finishSession()
    clearFinishedGame()
    go('session-done')
    return
  }
  // a new break waits for the cooldown (an open one can always be resumed)
  if ((!s || s.finishedAt) && inCooldown()) return
  return launch(async () => {
    const pr = progress.value
    if (!pr.session || pr.session.finishedAt) startSession()
    await playSessionPuzzle()
  })
}

export function nextPuzzle() {
  const g = game.value
  const mode = g?.mode
  const s = progress.value.session
  if (mode === 'session' && s && s.id === g?.sessionId) {
    // the last win already finished the session (at the real solve time)
    if (s.index >= SESSION_SIZE) {
      if (!s.finishedAt) finishSession()
      clearFinishedGame()
      go('session-done')
      return
    }
    // keep the finished board + overlay up until the next puzzle is ready (no flash)
    if (!s.finishedAt) return launch(playSessionPuzzle)
  }
  clearFinishedGame()
  go(mode === 'replay' ? 'archive' : 'home')
}

function fetchDaily(plan: DailyPlan) {
  if (plan.kind === 'mega') return import('./data/megaPuzzles').then((m) => m.megaPuzzle(plan.mega ?? 0, plan.seed, plan.n))
  return requestPuzzle(plan.n, plan.seed, plan.difficulty, { style: plan.style, maxAttempts: plan.maxAttempts })
}

export function startDaily(slot: DailySlot) {
  return launch(async () => {
    const plan = dailyPlan(localDay(), slot)
    const puzzle = await fetchDaily(plan)
    startGame({
      puzzle, mode: 'daily', dailySlot: slot, dailyKind: plan.kind, level: progress.value.level, themeId: theme.value.id,
    })
  })
}

/** Replays of past dailies left today. */
export function archiveLeft(day = localDay()): number {
  const pr = progress.value
  return ARCHIVE_PER_DAY - (pr.archiveDay === day ? pr.archiveUsed ?? 0 : 0)
}

/** Replay a past daily from the archive (counts against today's replays when it starts). */
export function startReplay(day: string, slot: DailySlot = 'special') {
  if (archiveLeft() <= 0) return
  return launch(async () => {
    const plan = dailyPlan(day, slot)
    const puzzle = await fetchDaily(plan)
    const today = localDay()
    const pr = progress.value
    patchProgress({ archiveDay: today, archiveUsed: (pr.archiveDay === today ? pr.archiveUsed ?? 0 : 0) + 1 })
    startGame({
      puzzle, mode: 'replay', replayOf: day, dailySlot: slot, dailyKind: plan.kind, level: pr.level, themeId: theme.value.id,
    })
  })
}

/** "Just one more" during a cooldown: never counted in stats. */
export function startExtra() {
  return launch(async () => {
    const pr = progress.value
    const n = sizeForLevel(pr.level)
    const puzzle = await requestPuzzle(n, `extra:${pr.salt}:${Date.now()}`, 'medium')
    startGame({ puzzle, mode: 'extra', level: pr.level, themeId: theme.value.id })
  })
}

export function continueGame() {
  if (game.value) go('game')
}

/** Warm the first puzzle of the next break so Start is instant. */
export function warmUp() {
  const pr = progress.value
  const plan = pr.session && !pr.session.finishedAt ? pr.session.plan : planSession(pr.level, pr.skill)
  const idx = pr.session && !pr.session.finishedAt ? pr.session.index : 0
  const level = pr.session && !pr.session.finishedAt ? pr.session.levelAtStart + idx : pr.level
  if (plan[idx]) requestPuzzle(plan[idx].n, sessionSeed(pr, level), plan[idx].difficulty).catch(() => {})
  const today = localDay()
  for (const plan of dailyLineup(today)) {
    if (!dailyResult(plan.slot, today)) fetchDaily(plan).catch(() => {})
  }
}

export function setStartLevel(level: number) {
  patchProgress({ level: Math.max(1, Math.min(2000, Math.round(level))) })
}
