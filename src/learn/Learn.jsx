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
import { Experiment } from './experiment'
import { format, HOLD } from './chemistry'
import { steps, groups, questions, teacher } from './teacher'
import { Table, Review, exportLog } from './Review'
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
          placeholder="0.00"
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
        <button className="small-btn" onClick={() => open('Why?')}>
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
      <h3>{run.overshot ? 'Endpoint passed' : step.title}</h3>
      <p className={run.warning ? 'attention' : ''} aria-live="polite">
        {run.instruction}
      </p>
      {run.overshot ? (
        <button className="primary" onClick={() => act('redo')}>
          <RotateCcw />
          Redo trial
        </button>
      ) : reading ? (
        run.zoom ? (
          <ReadForm key={run.step} run={run} act={act} />
        ) : (
          <button className="primary" onClick={() => act('zoom')}>
            <ZoomIn />
            Read meniscus
          </button>
        )
      ) : run.step < 9 ? (
        <div className="action-row">
          <button className="primary" disabled={run.heating} onClick={() => act('item', step.item)}>
            {run.heating ? 'Warming · ' + Math.round(run.temperature) + ' °C' : step.title}
            {!run.heating && <ArrowRight />}
          </button>
          {run.step < 3 && (
            <button className="link-btn" onClick={() => act('skip')}>
              Skip
            </button>
          )}
          {run.step === 4 && (
            <button className="link-btn" onClick={() => act('read')}>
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
    run.act(action, value)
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
    <div className="learn">
      <div className="workstation" inert={!benchMode}>
        <div className="bench-view">
          <canvas ref={canvas} aria-label="Interactive titration apparatus" />
          <div className="bench-space" />
          <button
            ref={marker}
            className={'beacon ' + target}
            onClick={() => act('item', target)}
            aria-label={'Use ' + targets[target]}
          >
            <i />
            <span>{targets[target]}</span>
          </button>
          {run.zoom && (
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
              return (
                <li key={title} className={done ? 'finished' : current ? 'now' : ''}>
                  <i>{done ? <Check /> : i + 1}</i>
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
          <button className="glass-btn" onClick={() => act('zoom')}>
            {run.zoom ? <ZoomOut /> : <ZoomIn />}
            {run.zoom ? 'Bench' : 'Zoom'}
          </button>
        </div>
        {!run.zoom && <Joystick engine={engine} />}
        <div className="tap-panel glass-card">
          <div className="tap-title">
            Stopcock{' '}
            <span>
              {run.flow === 'Close' ? 'Closed' : run.flow === 'Slow' ? '0.20 mL/s' : '1.50 mL/s'}
            </span>
          </div>
          <div className="flow">
            {flowButtons.map(([name, Icon]) => (
              <button
                key={name}
                disabled={run.overshot}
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
            disabled={run.overshot}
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
  return <Session key={id} repeat={restart} {...props} />
}
