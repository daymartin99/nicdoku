import { useEffect, useRef, useState } from 'preact/hooks'
import { go } from '../router'
import { KIND_INFO } from '../dailies'
import {
  game, win, activeHint, status, flash, showHint, applyHint, revealPiece, tidyUp, undo, togglePencil, applyDrafts,
  resetBoard, resumeClock, pauseClock,
} from '../state/game'
import { progress } from '../state/progress'
import { SESSION_SIZE } from '../config'
import { feedback } from '../feedback'
import { Board } from '../components/Board'
import { Header, Tracker, Rules, Timer } from '../components/Hud'
import { WinOverlay } from '../components/WinOverlay'
import { BulbIcon, WandIcon, BroomIcon } from '../components/ToolIcons'
import { UndoIcon, PencilIcon, ResetIcon, CloseIcon } from '../components/Icons'
import { PowerDriver, PowerHeader, ComboPill, StageBar, GhostBar, Burst, TimeSlam, Breathe, powerStyle, stageClass } from '../power/PowerHud'
import { powerPhase } from '../power/state'
import { spin, swapPulse, resetSpin, upright, rideTracker } from '../power/spin'
import { lessonFor, moveInfo } from '../engine/teach'
import { lesson, frameIx, openLesson, closeLesson, countHint, useAutoplay, asSeen } from '../state/teach'
import { StepDots } from '../components/StepDots'
import { openMoves } from './Moves'
import { RotateIcon } from '../components/Icons'
import { shortDay } from '../stats/archive'
import '../power/power.css'

export function GameScreen() {
  const g = game.value
  // Reveal needs a confirming second tap so a stray thumb can't spoil a clean solve
  const [armed, setArmed] = useState(false)
  const armT = useRef<ReturnType<typeof setTimeout>>()
  useEffect(() => {
    resumeClock()
    return () => {
      pauseClock()
      clearTimeout(armT.current)
    }
  }, [])
  useEffect(() => {
    if (!g && !win.value) go('home')
  }, [g])
  // a turned board is for this puzzle only; Power Hour drives its own spins
  const puzzleId = g?.puzzle.id
  useEffect(() => {
    if (g && g.mode !== 'power') resetSpin()
  }, [puzzleId])
  if (!g) return null
  const s = progress.value.session
  const hint = activeHint.value
  const inSession = g.mode === 'session' && s && s.id === g.sessionId
  const note = status.value

  const say = (text: string) => {
    feedback('tap')
    flash(text)
  }

  const onReveal = () => {
    clearTimeout(armT.current)
    if (!armed) {
      setArmed(true)
      armT.current = setTimeout(() => setArmed(false), 2500)
      return
    }
    setArmed(false)
    revealPiece()
  }

  const onHint = () => {
    showHint()
    if (!activeHint.value) say('No simple step found. Try Reveal')
    else countHint(activeHint.value.kind)
  }

  const onWhy = () => {
    const h = activeHint.value
    if (h) openLesson(lessonFor(g.puzzle, g.marks, h))
  }

  // a quarter turn each tap, always clockwise (the angle keeps counting so the turn never unwinds)
  const onRotate = () => {
    feedback('tap')
    spin.value = { deg: spin.value.deg + 90, mirror: false, pulse: { kind: 'cw', t: Date.now() } }
  }

  const onTidy = () => {
    if (!tidyUp()) say('Nothing to tidy yet')
  }

  const onRestart = () => {
    if (confirm('Restart this puzzle? Your marks will be cleared (the timer keeps going).')) resetBoard()
  }

  const isPower = g.mode === 'power'
  const sp = spin.value
  const rideOf = useRef(rideTracker()).current
  const up = upright(sp, rideOf(sp), !!sp.pulse && Date.now() - sp.pulse.t < 2500)
  const phase = isPower ? powerPhase.value : 'playing'

  return (
    <div
      class={`screen game-screen${isPower ? ` power ${stageClass()}` : ''}`}
      style={isPower ? (powerStyle() as never) : undefined}
    >
      {isPower && <PowerDriver />}
      {isPower ? <PowerHeader /> : <Header onBack={() => go('home')} onSettings={() => go('settings')} />}
      <Tracker right={isPower ? <ComboPill /> : undefined} />
      {/* the rules strip steps aside while a lesson plays, so the board keeps its size */}
      {!isPower && !(hint && lesson.value) && <Rules />}
      {isPower && <GhostBar />}
      {isPower ? <StageBar /> : (
      <div class="game-sub">
        {inSession ? (
          <span class="session-dots" aria-label={`Puzzle ${Math.min(s!.index + 1, SESSION_SIZE)} of ${SESSION_SIZE}`}>
            {Array.from({ length: SESSION_SIZE }, (_, i) => (
              <span key={i} class={i < s!.index ? 'd done' : i === s!.index ? 'd now' : 'd'} />
            ))}
          </span>
        ) : (
          <span class="mode-chip">
            {g.mode === 'daily'
              ? `${KIND_INFO[g.dailyKind ?? 'classic'].title} daily`
              : g.mode === 'replay' && g.replayOf
                ? `${KIND_INFO[g.dailyKind ?? 'classic'].title} daily from ${shortDay(g.replayOf)} · not counted`
                : 'Bonus puzzle · not counted'}
          </span>
        )}
        <span class={`diff-chip ${g.puzzle.difficulty}`}>{g.puzzle.difficulty}</span>
        <span class="sub-right">
          <Timer />
          {!g.done && (
            <button class="restart-btn" onClick={onRotate} aria-label="Turn the board a quarter">
              <RotateIcon size={18} />
            </button>
          )}
          {!g.done && (
            <button class="restart-btn" onClick={onRestart} aria-label="Restart this puzzle">
              <ResetIcon size={18} />
            </button>
          )}
        </span>
      </div>
      )}

      <div class="board-wrap">
        {isPower ? (
          <div class={`spin-outer${up.rolling ? ' rolling' : ''}`} style={{ transform: `rotate(${sp.deg}deg) scaleX(${sp.mirror ? -1 : 1})`, ...up.style }}>
            <div
              key={sp.pulse?.t ?? 0}
              class={`spin-inner${sp.pulse ? ` pulse-${sp.pulse.kind}` : ''}`}
            >
              {/* own wrapper so a swap glitch and a spin can run at the same time */}
              <div class={`swap-wrap${Date.now() - swapPulse.value < 600 ? ' swap-glitch' : ''}`}>
                <Board />
              </div>
            </div>
          </div>
        ) : (
          <div class={`spin-outer${up.rolling ? ' rolling' : ''}`} style={{ transform: `rotate(${sp.deg}deg)`, ...up.style }}>
            <div key={sp.pulse?.t ?? 0} class={`spin-inner${sp.pulse ? ` pulse-${sp.pulse.kind}` : ''}`}>
              <Board />
            </div>
          </div>
        )}
        {isPower && <Burst />}
      </div>

      <div class={`controls${hint ? ' has-hint' : ''}${hint && lesson.value ? ' has-lesson' : ''}`}>
        {hint && lesson.value ? (
          <LessonPanel onDo={applyHint} />
        ) : hint ? (
          <div class="hint-bubble fade-in" role="status">
            <p>
              <span class="move-chip">{moveInfo(hint.kind).name}</span>
              {asSeen(hint.text)}
            </p>
            <div class="hint-actions">
              <button class="btn small ghost-btn" onClick={onWhy}>Why?</button>
              <button class="btn small" onClick={applyHint}>Do it for me</button>
              <button class="round-btn small" onClick={() => (activeHint.value = null)} aria-label="Close hint">
                <CloseIcon size={20} />
              </button>
            </div>
          </div>
        ) : (
          <div class="tools">
            <button class="tool-wrap" onClick={undo} disabled={!g.history.length} aria-label="Undo">
              <span class="tool"><UndoIcon size={28} /></span>
              <span class="tool-label">Undo</span>
            </button>
            {g.drafts ? (
              <button class="tool-wrap on" onClick={applyDrafts} aria-label="Apply pencil marks">
                <span class="tool"><PencilIcon size={28} /></span>
                <span class="tool-label">Apply</span>
              </button>
            ) : (
              <button class="tool-wrap" onClick={togglePencil} aria-label="Pencil">
                <span class="tool"><PencilIcon size={28} /></span>
                <span class="tool-label">Pencil</span>
              </button>
            )}
            <button class="tool-wrap" onClick={onHint} aria-label="Explain the next step">
              <span class="tool primary"><BulbIcon /></span>
              <span class="tool-label">Hint</span>
            </button>
            {g.drafts ? (
              <button class="tool-wrap" onClick={togglePencil} aria-label="Cancel pencil marks">
                <span class="tool"><CloseIcon size={28} /></span>
                <span class="tool-label">Cancel</span>
              </button>
            ) : (
              <button class="tool-wrap" onClick={onTidy} aria-label="Cross out impossible cells">
                <span class="tool"><BroomIcon /></span>
                <span class="tool-label">Tidy</span>
              </button>
            )}
            <button class="tool-wrap" onClick={onReveal} aria-label="Place a piece for me">
              <span class={`tool${armed ? ' armed' : ''}`}><WandIcon /></span>
              <span class="tool-label">{armed ? 'Tap again' : 'Reveal'}</span>
            </button>
          </div>
        )}
        {note && (
          <p key={note.t} class="status-line fade-in" role="status">
            {note.text}
          </p>
        )}
      </div>

      {!isPower && win.value && <WinOverlay />}
      {isPower && phase === 'time' && <TimeSlam />}
      {isPower && phase === 'breathe' && <Breathe />}
    </div>
  )
}

/** The "Why?" walkthrough: plays the hint's lesson on the board, one frame at a time. */
function LessonPanel({ onDo }: { onDo: () => void }) {
  const l = lesson.value!
  const ix = frameIx.value
  const play = useAutoplay(l.frames, ix, (i) => (frameIx.value = i))
  const atEnd = ix >= l.frames.length - 1
  return (
    <div class="hint-bubble lesson-panel fade-in" role="status">
      <div class="lesson-top">
        <span class="move-chip">{l.name}</span>
        <button class="link-btn lesson-more" onClick={() => openMoves('game', l.kind)}>All moves</button>
        <button class="round-btn small" onClick={closeLesson} aria-label="Back to the hint">
          <CloseIcon size={18} />
        </button>
      </div>
      <p key={ix} class="lesson-say fade-in" aria-live="polite">{asSeen(l.frames[ix].say)}</p>
      {atEnd && <p class="lesson-tip"><b>Spot it:</b> {asSeen(l.tip)}</p>}
      <div class="hint-actions">
        <StepDots count={l.frames.length} ix={ix} playing={play.playing} onStep={play.step} onReplay={play.replay} />
        <button class="btn small" onClick={onDo}>Do it for me</button>
      </div>
    </div>
  )
}
