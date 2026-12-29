import { lazy, Suspense, useEffect, useImperativeHandle, useRef, useState } from 'react'
import {
  ArrowRight,
  ChevronUp,
  ClipboardCheck,
  DoorOpen,
  Footprints,
  GraduationCap,
  Hand,
  LayoutGrid,
  MapPin,
  Mouse,
  Move,
  X,
} from 'lucide-react'
import { createEngine } from './engine'
import './lab.css'
const Learn = lazy(() => import('../learn/Learn'))

// A camera swipe can suppress the browser's next emulated click on touch screens.
// Handle the release directly. Both actions are idempotent and dismiss the button.
function action(activate) {
  return {
    onPointerUp(event) {
      if (event.pointerType === 'touch') activate()
    },
    onClick: activate,
  }
}

function Joystick({ engine }) {
  const active = useRef(null)
  const knob = useRef(null)
  function move(event) {
    if (active.current !== event.pointerId) return
    const { left, top, width } = event.currentTarget.getBoundingClientRect()
    const x = event.clientX - left - width / 2,
      y = event.clientY - top - width / 2
    const max = width * 0.3
    const scale = Math.max(max, Math.hypot(x, y))
    knob.current.style.transform = 'translate(' + (x * max) / scale + 'px,' + (y * max) / scale + 'px)'
    engine.current.stick(x / scale, y / scale)
  }
  function stop(event) {
    if (event.pointerId !== active.current) return
    active.current = null
    engine.current?.stick(0, 0)
    knob.current.style.transform = ''
  }
  return (
    <div
      className="joystick"
      aria-label="Movement joystick"
      onPointerDown={(event) => {
        if (active.current !== null) return
        active.current = event.pointerId
        event.currentTarget.setPointerCapture(event.pointerId)
        move(event)
      }}
      onPointerMove={move}
      onPointerUp={stop}
      onPointerCancel={stop}
      onLostPointerCapture={stop}
    >
      {[0, 90, 180, 270].map((angle) => (
        <ChevronUp key={angle} style={{ transform: 'rotate(' + angle + 'deg)' }} />
      ))}
      <div ref={knob} />
    </div>
  )
}

const modes = [
  {
    title: 'Learn',
    icon: GraduationCap,
    subtitle: 'Guided practicals',
    phase: 2,
    feature: 'Titrate KMnO₄ against oxalic acid with step-by-step help from your AI teacher.',
  },
  {
    title: 'Make',
    icon: ClipboardCheck,
    subtitle: 'Exam mode',
    phase: 3,
    feature: 'Collect your own tools and chemicals, perform the practical and review mistakes.',
  },
]

function Hub({ explore, learn }) {
  const [selected, setSelected] = useState(null)
  const focus = useRef(null)
  useEffect(() => {
    focus.current?.focus({ preventScroll: true })
  }, [])
  return (
    <section className="hub" aria-labelledby="welcome">
      <div className="hub-inner">
        <div className="welcome flex items-center">
          <img src="/mark.svg" width="46" height="46" alt="" />
          <div>
            <h1 id="welcome">Welcome to MystX Lab</h1>
            <p>Try a guided titration or explore the chemistry lab.</p>
          </div>
          <button onClick={explore} className="icon-button" aria-label="Close and explore">
            <X />
          </button>
        </div>
        <div className="mode-grid">
          {modes.map(({ title, icon: Icon, phase, subtitle, feature }) => (
            <button
              className={'mode-card ' + title}
              key={title}
              onClick={() => (phase === 2 ? learn() : setSelected(phase))}
              aria-pressed={phase === 3 ? selected === phase : undefined}
            >
              <span className="mode-heading flex items-center justify-center gap-3">
                <Icon />
                {title}
              </span>
              <b>{subtitle}</b>
              <span className="mode-text">{feature}</span>
              <span className="mode-phase" aria-live="polite">
                {selected === phase ? (
                  'Coming in Phase ' + phase
                ) : (
                  <>
                    {phase === 2 ? 'Start titration' : 'Phase 3'} <ArrowRight size={17} />
                  </>
                )}
              </span>
            </button>
          ))}
        </div>
        <button className="primary explore" onClick={explore} ref={focus}>
          <Footprints size={20} /> Explore Lab <ArrowRight size={19} />
        </button>
      </div>
    </section>
  )
}

export default function Lab({ ref, paused, goHome }) {
  const engine = useRef(null)
  const canvas = useRef(null)
  const hands = useRef(null)
  const [view, setView] = useState({})
  const [learning, setLearning] = useState(false)
  const [failed, setFailed] = useState(false)
  useImperativeHandle(
    ref,
    () => ({
      reset: () => {
        setLearning(false)
        engine.current?.reset()
      },
    }),
    [],
  )
  useEffect(() => {
    let instance
    try {
      instance = createEngine(canvas.current, hands.current, setView)
    } catch (err) {
      console.error(err)
      setFailed(true)
      return
    }
    engine.current = instance
    return () => {
      instance.dispose()
      engine.current = null
    }
  }, [])
  useEffect(() => {
    engine.current?.pause(paused || learning)
  }, [paused, learning])

  if (failed)
    return (
      <div role="alert" className="m-auto p-6 text-center">
        <h2 className="text-2xl">3D view unavailable</h2>
        <p className="mt-3 mb-6">Use a WebGL 2 browser with hardware acceleration enabled.</p>
        <button className="primary w-full" onClick={goHome}>
          Back to home
        </button>
      </div>
    )
  const { near, entering, hub, open, corridor, locked } = view
  return (
    <main className="game">
      <canvas ref={canvas} aria-label="First-person 3D chemistry lab" />
      <div ref={hands} className="hands" aria-hidden="true">
        <i />
        <i />
      </div>
      {hub ? (
        learning ? (
          <Suspense fallback={<div className="loading">Preparing titration…</div>}>
            <Learn paused={paused} leave={() => setLearning(false)} Joystick={Joystick} />
          </Suspense>
        ) : (
          <Hub explore={() => engine.current.modes(false)} learn={() => setLearning(true)} />
        )
      ) : (
        <>
          {!entering && (
            <>
              <div className="crosshair" />
              <div className="location hud">
                <MapPin />
                {corridor ? 'College Corridor' : 'Chemistry Lab'}
              </div>
              {open && (
                <button className="modes hud" {...action(() => engine.current.modes(true))}>
                  <LayoutGrid /> Modes <kbd>M</kbd>
                </button>
              )}
              {!open &&
                (near ? (
                  <button className="prompt hud" {...action(() => engine.current.interact())}>
                    <kbd>E</kbd>
                    <DoorOpen />
                    Open Door
                  </button>
                ) : (
                  <div className="objective hud">
                    <DoorOpen /> Approach the lab doors
                  </div>
                ))}
              <div className="desktop move-hint hud">
                <Move />
                <span>
                  <b>W A S D</b> Move
                </span>
              </div>
              <div className="desktop look-hint hud">
                <Mouse />
                {locked ? 'Esc to release' : 'Drag to look · Click to capture'}
              </div>
              <Joystick engine={engine} />
              <div className="touch look-hint hud">
                <Hand />
                Drag to look
              </div>
            </>
          )}
          {entering && (
            <div role="status" className="location hud">
              <DoorOpen />
              Entering Chemistry
            </div>
          )}
        </>
      )}
    </main>
  )
}
