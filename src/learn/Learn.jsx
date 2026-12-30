import Intro from './Intro'
import { Lens } from './Lens'
import { useEffect, useLayoutEffect, useReducer, useRef, useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  ChevronRight,
  CircleHelp,
  Crosshair,
  Droplet,
  Droplets,
  FlaskConical,
  GraduationCap,
  MessageCircleQuestion,
  Minus,
  RotateCcw,
  Table2,
  Thermometer,
  Waves,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react'
import { createBench } from './bench'
import { Experiment, MAX_RATE } from './experiment'
import { format, HOLD } from './chemistry'
import { steps, groups, questions, teacher, rinseCue } from './teacher'
import { Table, Review, exportLog } from './Review'
import { prepSeconds } from './motion'
import './learn.css'

const targets = {
  burette: 'Burette',
  pipette: '20 mL pipette',
  flask: 'Conical flask',
  permanganate: 'KMnO₄',
  funnel: 'Funnel',
  meniscus: 'Meniscus',
  sulfuric: 'Dilute H₂SO₄',
  heater: 'Hot plate',
  stopcock: 'Stopcock',
}
const flowButtons = [
  ['Open', Droplets],
  ['Slow', Droplet],
  ['Drop', Minus],
  ['Close', X],
]

function ReadForm({ run, act }) {
  const [value, setValue] = useState('')
  return (
    <form
      className="read-form"
      onSubmit={(e) => {
        e.preventDefault()
        act('read', Number(value))
      }}
    >
      <label>
        <input
          aria-label="Meniscus reading in mL"
          required
          type="number"
          inputMode="decimal"
          min="0"
          max="50"
          step=".01"
          placeholder={run.step === 5 ? 'Initial' : 'Final'}
          value={value}
          onChange={(e) => setValue(e.target.value)}
        />{' '}
        mL
      </label>
      <button className="primary">
        Record <Check />
      </button>
    </form>
  )
}

function Guidance({ run, act, open }) {
  const step = steps[run.step]
  const cleaning = run.step < 3
  const rinsed = cleaning && run.motion?.progress === 1
  const reading = run.step === 5 || run.step === 12
  return (
    <aside className="guide glass-card">
      <div className="mentor">
        <img src="/teacher.webp" alt="" />
        <div>
          <strong>AI Teacher</strong>
          <span>
            Step {run.step + 1} of {steps.length}
          </span>
        </div>
        <button className="small-btn" disabled={!!run.motion && !rinsed} onClick={() => open('Why?')}>
          <CircleHelp /> Why?
        </button>
        <button
          className="small-btn mobile-help"
          aria-label="Ask a doubt"
          onClick={() => open('Ask a doubt')}
        >
          <MessageCircleQuestion />
        </button>
      </div>
      <div className="progress-track">
        <i style={{ width: ((run.step + 1) * 100) / steps.length + '%' }} />
      </div>
      {cleaning && (
        <div className={'rinse-caption' + (run.motion?.progress === 1 ? ' complete' : '')}>
          {run.motion?.progress === 1 ? <Check size={16} /> : <Droplets size={16} />}
          {run.motion?.progress === 1 ? 'Rinsed' : 'Rinse ' + (run.step + 1) + ' / 3'} ·{' '}
          {['Burette + KMnO₄', 'Pipette + oxalic acid', 'Flask + distilled water'][run.step]}
        </div>
      )}
      {!cleaning && <h3>{run.overshot ? 'Endpoint passed' : step.title}</h3>}
      <p className={run.warning ? 'attention' : ''} aria-live="polite">
        {!run.warning && run.skipped.at(-1) === run.step - 1 && (
          <strong className="skip-notice">Skipped {steps[run.step - 1].item} rinse. </strong>
        )}
        {cleaning && run.motion && !rinsed ? rinseCue(run.step, run.motion.progress) : run.instruction}
      </p>
      {run.overshot ? (
        <button className="primary" onClick={() => act('redo')}>
          <RotateCcw />
          Redo trial
        </button>
      ) : reading ? (
        run.view === 'burette' ? (
          <ReadForm key={run.step} run={run} act={act} />
        ) : (
          <button className="primary" onClick={() => act('readView')}>
            <ZoomIn />
            Read meniscus
          </button>
        )
      ) : rinsed ? (
        <div className="action-row">
          <button className="primary" onClick={() => act('continue')}>
            {['Next · Pipette', 'Next · Flask', 'Next · Fill burette'][run.step]} <ArrowRight />
          </button>
          <button className="link-btn skip-button" onClick={() => act('replay')}>
            Replay
          </button>
        </div>
      ) : run.step < 9 ? (
        <div className="action-row">
          <button
            className="primary"
            style={
              run.motion
                ? {
                    backgroundImage:
                      'linear-gradient(to right, #8dfff4 ' + run.motion.progress * 100 + '%, #88b4c5 0)',
                    opacity: 1,
                  }
                : undefined
            }
            disabled={run.heating || !!run.motion}
            onClick={() => act('item', step.item)}
          >
            {run.motion
              ? run.motion.label
              : run.heating
                ? 'Warming · ' + Math.round(run.temperature) + ' °C'
                : step.title}
            {!run.heating && !run.motion && <ArrowRight />}
          </button>
          {run.step < 3 && (
            <button className="link-btn skip-button" onClick={() => act('skip')}>
              Skip
            </button>
          )}
          {run.step === 4 && (
            <button className="link-btn" disabled={!!run.motion} onClick={() => act('read')}>
              Read now
            </button>
          )}
        </div>
      ) : run.step === 11 ? (
        <div className="hold">
          Pink persists{' '}
          <b>
            {Math.floor(run.hold)} / {HOLD} s
          </b>
        </div>
      ) : null}
      <button className="ask-btn" onClick={() => open('Ask a doubt')}>
        <MessageCircleQuestion /> Ask a doubt <ChevronRight />
      </button>
    </aside>
  )
}

function Help({ run, title, close }) {
  const [answer, setAnswer] = useState('')
  const [selected, select] = useState('')
  async function ask(q) {
    select(q)
    run.note('teacher-question', { question: q })
    setAnswer(await teacher.answer(q, { step: run.step }))
  }
  const box = useRef()
  useEffect(() => {
    box.current.showModal()
    if (title === 'Why?') ask(title)
  }, [])
  return (
    <dialog className="learn-dialog glass-card" ref={box} onClose={close} aria-label={title}>
      <div className="dialog-title">
        <h2>{title}</h2>
        <button className="icon-button" aria-label="Close panel" onClick={() => box.current.close()}>
          <X />
        </button>
      </div>
      {title === 'Observations' ? (
        <>
          <Table run={run} />
          <p>Titre = final − initial. Obtain two titres within 0.10 mL, in up to four trials.</p>
          <p>Oxalic acid standard · 0.0500 M × 20.00 mL</p>
          <button className="small-btn" onClick={() => exportLog(run)}>
            Download action log
          </button>
        </>
      ) : (
        <>
          {title === 'Why?' ? (
            <h3>{steps[run.step].title}</h3>
          ) : (
            questions.map(([q]) => (
              <button
                key={q}
                className={'doubt ' + (selected === q ? 'picked' : '')}
                onClick={() => ask(q)}
              >
                {q}
                <ChevronRight />
              </button>
            ))
          )}
          {answer && (
            <div className="explanation" aria-live="polite">
              <img src="/teacher.webp" alt="" />
              <p>{answer}</p>
            </div>
          )}
        </>
      )}
      <button className="primary" onClick={() => box.current.close()}>
        Back to bench
      </button>
    </dialog>
  )
}

function Session({ paused, leave, repeat, Joystick }) {
  const [run] = useState(() => new Experiment())
  const [, refresh] = useReducer((n) => n + 1, 0)
  const canvas = useRef(),
    marker = useRef(),
    engine = useRef()
  const [modal, setModal] = useState('')
  const pausedRef = useRef(false)
  const last = useRef(0)
  function save() {
    try {
      sessionStorage.setItem('mystx.learn.latest', JSON.stringify(run.log))
    } catch {
      /* Export still works without browser storage. */
    }
  }
  function sync() {
    const now = performance.now()
    if (last.current && !pausedRef.current && !document.hidden && run.page === 'bench')
      run.tick((now - last.current) / 1000)
    last.current = now
  }
  function act(action, value) {
    sync()
    if (run.motion?.progress === 1 && action === 'continue') {
      action = 'item'
      value = run.motion.value
      run.motion = null
      run.act(action, value)
      engine.current?.invalidate()
      save()
      refresh()
      return
    }
    if (run.motion?.progress === 1 && action === 'replay') {
      run.note('replay-rinse')
      run.motion.progress = 0
      refresh()
      return
    }
    if (run.motion && action !== 'skip') return
    if (action === 'skip' && run.step < 3) run.motion = null
    if (action === 'item' && prepSeconds[run.step] && value === steps[run.step].item) {
      run.warning = null
      run.view = 'bench'
      engine.current?.center()
      run.motion = { step: run.step, progress: 0, value, label: steps[run.step].title + '…' }
      run.note('begin-preparation', { value })
    } else run.act(action, value)
    engine.current?.invalidate()
    save()
    refresh()
  }
  function open(title) {
    sync()
    run.note('open-panel', { title })
    save()
    setModal(title)
  }
  function exit() {
    sync()
    run.note('return-hub')
    save()
    leave()
  }
  useLayoutEffect(() => {
    pausedRef.current = paused || !!modal
    last.current = performance.now()
  }, [paused, modal])
  useEffect(() => {
    const bench = createBench(canvas.current, marker.current, run, act)
    engine.current = bench
    let frame,
      prev = 0,
      updated = 0,
      wasActive = false
    function draw(now) {
      const dt = prev ? (now - prev) / 1000 : 0
      prev = now
      const step = run.step
      if (run.motion && run.motion.progress < 1 && !pausedRef.current && !document.hidden) {
        const m = run.motion
        m.progress = Math.min(1, m.progress + Math.min(dt, 0.26) / prepSeconds[m.step])
        if (now - updated > 110) {
          updated = now
          refresh()
        }
        if (m.progress === 1 && m.step < 3) {
          run.note('rinse-complete', { item: m.value })
          bench.invalidate()
          save()
          refresh()
        } else if (m.progress === 1) {
          run.motion = null
          // Commit only after the moving apparatus is back on the bench.
          sync()
          run.act('item', m.value)
          bench.invalidate()
          save()
          refresh()
        } else bench.invalidate()
      }
      if (run.active) sync()
      if ((run.active || step !== run.step || wasActive) && !pausedRef.current && run.page === 'bench') {
        if (now - updated > 90 || step !== run.step || !run.active) {
          refresh()
          updated = now
        }
        if (step !== run.step || (wasActive && !run.active)) save()
        wasActive = run.active
      }
      if (run.page === 'bench' && !pausedRef.current) bench.draw(dt)
      frame = requestAnimationFrame(draw)
    }
    const visibility = () => {
      prev = 0
      last.current = performance.now()
      run.note(document.hidden ? 'pause' : 'resume')
      save()
    }
    window.addEventListener('pagehide', save)
    document.addEventListener('visibilitychange', visibility)
    frame = requestAnimationFrame(draw)
    save()
    return () => {
      run.note('end-session')
      save()
      cancelAnimationFrame(frame)
      document.removeEventListener('visibilitychange', visibility)
      window.removeEventListener('pagehide', save)
      bench.dispose()
    }
  }, [])
  const target = steps[run.step].item
  const benchMode = run.page === 'bench'
  return (
    <div className={'learn' + (run.step >= 9 ? ' dosing' : '')}>
      <div className="workstation" inert={!benchMode}>
        <div className="bench-view">
          <canvas ref={canvas} aria-label="Interactive titration apparatus" />
          <div className="bench-space" />
          <Lens value={run.reading} />
          <button
            ref={marker}
            className={'beacon ' + target}
            onClick={() => act('item', target)}
            aria-label={'Use ' + targets[target]}
          >
            <i />
            <span>{targets[target]}</span>
          </button>
          {run.view === 'burette' && (
            <div className="eye-label">{run.step >= 4 ? 'Upper meniscus · mL' : 'Empty burette'}</div>
          )}
        </div>
        <div className="bench-bar">
          <button className="glass-btn" onClick={exit}>
            <ArrowLeft /> Hub
          </button>
          <div className="trial-chip">
            Trial {Math.min(run.rows.length + 1, 4)} <span>/ 4</span>
          </div>
          <button className="glass-btn" onClick={() => open('Observations')}>
            <Table2 /> Observations
          </button>
        </div>
        <aside className="stages glass-card">
          <div className="panel-title">
            <BookOpen /> Guided steps
          </div>
          <ol>
            {groups.map(([start, end, title], i) => {
              const done = run.step > end,
                current = run.step >= start && !done
              const skipped = i === 0 && done && run.skipped.length > 0
              return (
                <li
                  key={title}
                  className={skipped ? 'skip-notice' : done ? 'finished' : current ? 'now' : ''}
                >
                  <i>{skipped ? '!' : done ? <Check /> : i + 1}</i>
                  {title}
                </li>
              )
            })}
          </ol>
          <div className="standard">
            <FlaskConical />
            Oxalic acid standard
            <br />
            0.0500 M · 20.00 mL
          </div>
        </aside>
        <Guidance run={run} act={act} open={open} />
        <div className="measurements glass-card">
          <div className="panel-title">
            <GraduationCap /> Live readings
          </div>
          <div>
            <span>Initial</span>
            <b>{format(run.initial)} mL</b>
          </div>
          <div className="current-reading">
            <span>Current</span>
            <b>{run.step >= 4 ? format(run.reading) : '—'} mL</b>
          </div>
          <div>
            <span>Delivered</span>
            <b>{format(run.volume)} mL</b>
          </div>
          <div>
            <span>
              <Thermometer />
              Temp.
            </span>
            <b>{Math.round(run.temperature)} °C</b>
          </div>
          <div className={'liquid-state ' + run.colour}>
            <i />
            {run.overshot
              ? 'Dark pink'
              : run.unmixed > 0.02
                ? 'Mixing'
                : run.colour === 'pink'
                  ? 'Pale pink'
                  : run.step < 7
                    ? 'Empty'
                    : 'Colourless'}
          </div>
        </div>
        <div className="camera-tools">
          <button
            className="glass-btn"
            title="Recenter"
            aria-label="Recenter"
            onClick={() => {
              act('recenter')
              engine.current.center()
            }}
          >
            <Crosshair />
          </button>
          <button
            className="glass-btn zoom-button"
            disabled={!!run.motion}
            title={'Current view: ' + run.view}
            onClick={() => act('zoom')}
          >
            {run.nextView === 'bench' ? <ZoomOut /> : <ZoomIn />}
            Zoom: {run.nextView[0].toUpperCase() + run.nextView.slice(1)}
          </button>
        </div>
        {!run.zoom && <Joystick engine={engine} />}
        <div className="tap-panel glass-card">
          <label className="flow-speed">
            <span>
              Stopcock flow{' '}
              <b>
                {run.rate} {run.rate === 1 ? 'drop' : 'drops'}/s
              </b>
            </span>
            <input
              aria-label="Flow in drops per second"
              type="range"
              min="0"
              max={MAX_RATE}
              step="0.5"
              value={run.rate}
              disabled={run.overshot || !!run.motion || run.step < 9 || run.step === 12}
              onChange={(e) => act('rate', Number(e.target.value))}
            />
          </label>
          <div className="flow">
            {flowButtons.map(([name, Icon]) => (
              <button
                key={name}
                disabled={run.overshot || !!run.motion || (name === 'Drop' && run.singlePending)}
                aria-pressed={run.flow === name}
                className={run.suggestedControl === name ? 'urgent' : ''}
                onClick={() => act(name)}
              >
                <Icon />
                {name}
              </button>
            ))}
          </div>
          <button
            className="swirl"
            disabled={run.overshot || !!run.motion}
            aria-pressed={run.swirl}
            onClick={() => act('Swirl')}
          >
            <Waves /> Swirl <i />
          </button>
        </div>
      </div>
      {modal && (
        <Help
          title={modal}
          run={run}
          close={() => {
            run.note('close-panel')
            save()
            setModal('')
          }}
        />
      )}
      {!benchMode && (
        <Review
          run={run}
          act={act}
          leave={exit}
          repeat={() => {
            run.note('repeat')
            save()
            repeat()
          }}
        />
      )}
    </div>
  )
}

export default function Learn(props) {
  const [id, restart] = useReducer((v) => v + 1, 0)
  const [ready, setReady] = useState(false)
  if (!ready) return <Intro start={() => setReady(true)} leave={props.leave} />
  return <Session key={id} repeat={restart} {...props} />
}
