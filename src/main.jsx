import { createRoot } from 'react-dom/client'
import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import {
  ArrowRight,
  BookOpenCheck,
  BrainCircuit,
  Check,
  Gamepad2,
  Globe,
  LockKeyhole,
  Maximize,
  Minimize,
  RotateCcw,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react'
import { enableSound, setMuted } from './sound'
import './style.css'

const loadLab = () => import('./lab/Lab.jsx')
const Lab = lazy(loadLab)

function Controls({ close }) {
  const dialog = useRef(null)
  useEffect(() => {
    dialog.current.showModal()
  }, [])
  return (
    <dialog
      ref={dialog}
      className="controls-dialog"
      onClose={close}
      onClick={(e) => {
        if (e.target === dialog.current) dialog.current.close()
      }}
      aria-labelledby="controls-title"
    >
      <div className="dialog-content">
        <div className="flex items-center justify-between mb-5">
          <h2 id="controls-title" className="flex items-center gap-3">
            <Gamepad2 /> Lab controls
          </h2>
          <button
            className="icon-button"
            aria-label="Close controls"
            onClick={() => dialog.current.close()}
          >
            <X />
          </button>
        </div>
        <p>Enter Chemistry, approach the double doors and open them to visit the lab.</p>
        <div className="control-table">
          <b>Action</b>
          <b>Computer</b>
          <b>Touch</b>
          <span>Walk</span>
          <span>W A S D</span>
          <span>Left joystick</span>
          <span>Look</span>
          <span>Drag or click to capture mouse</span>
          <span>Drag on right</span>
          <span>Open door</span>
          <span>E or click</span>
          <span>Tap prompt</span>
          <span>Lab modes</span>
          <span>M</span>
          <span>Tap Modes</span>
        </div>
        <p className="text-sm">
          Press Esc to release the mouse. Reset returns you to the corridor. Select the MystX Lab logo to
          go home.
        </p>
        <p className="note">
          In Learn, tap the glowing item or use the teacher’s action button. Drag or use the joystick to
          look around. Zoom cycles through the burette, flask and bench. Swirl mixes the sample.
          Flow slows near the endpoint. Drop adds 0.05 mL and closes the tap. Skip moves past
          a rinse and records it as a mistake.
        </p>
        <button className="primary w-full" onClick={() => dialog.current.close()}>
          <Check size={19} /> Got it
        </button>
      </div>
    </dialog>
  )
}

function Header({ playing, goHome, reset, showControls, muted, toggleSound }) {
  const [full, setFull] = useState(false)
  useEffect(() => {
    const update = () => setFull(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', update)
    return () => document.removeEventListener('fullscreenchange', update)
  }, [])
  const screen = full ? 'Exit fullscreen' : 'Fullscreen'
  const audio = muted ? 'Enable sound' : 'Mute sound'
  return (
    <header>
      <div className="header-inner mx-auto flex w-full items-center justify-between">
        <a
          href="./"
          onClick={(e) => {
            e.preventDefault()
            goHome()
          }}
          aria-label="MystX Lab home"
          className="brand flex items-center"
        >
          <img width="41" height="41" src="/mark.svg" alt="" />
          <span>
            MystX <em>Lab</em>
          </span>
        </a>
        {playing && (
          <div className="room-name hidden lg:flex items-center gap-2">
            <span className="lab-name">Chemistry Lab</span>
            <span className="experiment-name">LEARN · KMnO₄ vs Oxalic Acid</span>
          </div>
        )}
        <nav className="flex items-center">
          {playing && (
            <button
              className="nav-button"
              onClick={reset}
              aria-label="Reset to corridor"
              title="Reset to corridor"
            >
              <RotateCcw />
              <span className="hidden sm:inline">Reset</span>
            </button>
          )}
          <button className="nav-button" onClick={showControls} aria-label="Controls" title="Controls">
            <Gamepad2 />
            <span className={playing ? 'hidden sm:inline' : ''}>Controls</span>
          </button>
          <div className="divider" />
          <button className="icon-button" onClick={toggleSound} aria-label={audio} title={audio}>
            {muted ? <VolumeX /> : <Volume2 />}
          </button>
          {document.fullscreenEnabled && (
            <button
              className="icon-button"
              aria-label={screen}
              title={screen}
              onClick={() =>
                (full ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(
                  () => {},
                )
              }
            >
              {full ? <Minimize /> : <Maximize />}
            </button>
          )}
        </nav>
      </div>
    </header>
  )
}

const physics = ['Vernier calipers & screw gauge', 'Optics, waves & circuits', 'Real-time measurements']
const chemistry = [
  '3D titration & salt analysis',
  'Guided Learn & exam-style Make modes',
  'AI teacher & mistake audit',
]

function Subject({ active = false, onEnter }) {
  const name = active ? 'Chemistry' : 'Physics'
  return (
    <article className={active ? 'subject chemistry' : 'subject physics'}>
      <div className="art" aria-hidden="true" />
      <div className="status">
        {active ? <i /> : <LockKeyhole size={12} />} {active ? 'Active' : 'Coming soon'}
      </div>
      <h2>{name}</h2>
      <ul>
        {(active ? chemistry : physics).map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
      <button
        className={active ? 'primary' : 'disabled'}
        disabled={!active}
        onClick={onEnter}
        onPointerEnter={active ? loadLab : undefined}
        onFocus={active ? loadLab : undefined}
      >
        {!active && <LockKeyhole size={17} />} Enter {name} Lab {active && <ArrowRight size={21} />}
      </button>
    </article>
  )
}

function Landing({ enter }) {
  return (
    <>
      <main className="landing flex flex-col items-center justify-center">
        <div className="intro text-center">
          <h1>
            Enter into <span>MystX Lab</span>
          </h1>
          <p>
            First-person 3D practicals for AP &amp; Telangana Intermediate{' '}
            <span>(1st &amp; 2nd Year)</span>
          </p>
        </div>
        <section aria-label="Choose a lab" className="subjects grid w-full">
          <Subject />
          <Subject active onEnter={enter} />
        </section>
      </main>
      <footer className="flex items-center justify-center">
        <ul className="features">
          <li>
            <BookOpenCheck />
            AP &amp; TS Board Aligned
          </li>
          <li>
            <Gamepad2 />
            FPC 3D Hands &amp; Controls
          </li>
          <li title="Planned for Phase 4">
            <BrainCircuit />
            AI Practical Evaluator
          </li>
          <li>
            <Globe />
            Zero Setup · Runs in Browser
          </li>
        </ul>
      </footer>
    </>
  )
}

function App() {
  const [playing, setPlaying] = useState(false)
  const [controls, setControls] = useState(false)
  const [muted, setMute] = useState(false)
  const lab = useRef(null)
  function enter() {
    if (!muted) enableSound()
    setPlaying(true)
    window.scrollTo(0, 0)
  }
  function home() {
    setPlaying(false)
    window.scrollTo(0, 0)
  }
  return (
    <div className={playing ? 'app playing' : 'app'}>
      <Header
        playing={playing}
        goHome={home}
        reset={() => lab.current?.reset()}
        showControls={() => setControls(true)}
        muted={muted}
        toggleSound={() => {
          if (muted) enableSound()
          setMuted(!muted)
          setMute(!muted)
        }}
      />
      {!playing ? (
        <Landing enter={enter} />
      ) : (
        <Suspense
          fallback={
            <div role="status" className="loading">
              Preparing the corridor…
            </div>
          }
        >
          <Lab ref={lab} paused={controls} goHome={home} />
        </Suspense>
      )}
      {controls && <Controls close={() => setControls(false)} />}
    </div>
  )
}

createRoot(document.getElementById('root')).render(<App />)
