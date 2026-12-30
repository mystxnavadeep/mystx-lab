import { bestPair, colour, DROP, endpoint, evaluate, fadeTime, HOLD, roundML } from './chemistry.js'
import { steps } from './teacher.js'

export const MAX_RATE = 12
const rates = { Open: MAX_RATE, Slow: 2, Close: 0 } // drops / second
const flows = [...Object.keys(rates), 'Drop', 'rate']
const rinseErrors = [
  'Water in the burette dilutes KMnO₄. Rinse the burette and its tip with KMnO₄ first.',
  'Water inside the pipette dilutes the standard. Rinse with oxalic acid before measuring it.',
  'Extra oxalic acid in the flask would raise your titre. Rinse with distilled water only.',
]
const mistakeText = {
  funnel: 'A drop from the funnel can change your reading. Remove it, then read the upper meniscus.',
  cold: 'Cold oxalic acid reacts too slowly. Warm to 60–70 °C before adding KMnO₄.',
  excess:
    'Dark pink means excess KMnO₄. The endpoint has passed. Start a fresh sample and use single drops near the end.',
  unmixed: 'Mix the sample before adding more. Tap Swirl so each purple streak can disperse.',
  early: 'This is too soon to record. Wait for pale pink to persist for 30 seconds with the tap closed.',
  reading:
    'Check the upper edge at eye level. Numbers increase down the tube. Each small division is 0.10 mL.',
}
export function newUnknown() {
  return 0.018 + Math.random() * 0.004
}

// All student inputs and the elapsed-time model pass through this run object.
// Only the display observes its state. Camera position and frame rate never set chemistry.
export class Experiment {
  constructor(truth = newUnknown()) {
    this.truth = truth
    this.runId = crypto.randomUUID?.() ?? String(Date.now())
    this.rows = []
    this.log = []
    this.elapsed = 0
    this.attempt = 0
    this.resetTrial()
    this.note('start')
  }
  resetTrial() {
    this.attempt++
    Object.assign(this, {
      step: 0,
      page: 'bench',
      initial: null,
      start: (4 + Math.floor(Math.random() * 17)) / 20,
      drops: 0,
      fraction: 0,
      flow: 'Close',
      customRate: 0,
      recentDrops: [],
      colourSince: -1,
      swirl: false,
      hold: 0,
      heating: false,
      temperature: 25,
      unmixed: 0,
      lastDrop: -1,
      warning: null,
      view: 'bench',
      lastSingle: -Infinity,
      skipped: [],
      wetUntil: 0,
    })
  }
  get volume() {
    return roundML(this.drops * DROP)
  }
  get reading() {
    return roundML(this.start + this.volume)
  }
  get colour() {
    return colour(this.volume, this.truth)
  }
  get overshot() {
    return this.colour === 'overshot'
  }
  get zoom() {
    return this.view !== 'bench'
  }
  get nextView() {
    return { bench: 'burette', burette: 'flask', flask: 'bench' }[this.view]
  }
  get singlePending() {
    return this.elapsed - this.lastSingle < 0.72
  }
  get rate() {
    const requested = this.flow === 'Custom' ? this.customRate : rates[this.flow]
    // In LEARN, limit even the slider as lingering colour becomes visible.
    // The tap stays open until the student closes it. Two excess drops
    // are still an overshoot, but there are four seconds to react.
    if (this.step === 11 || this.dropwise) return Math.min(requested, 0.5)
    return this.step === 10 ? Math.min(requested, 4) : requested
  }
  get active() {
    return (
      this.heating ||
      this.flow !== 'Close' ||
      this.swirl ||
      this.wetUntil > this.elapsed ||
      this.elapsed - this.lastDrop < 1.55
    )
  }
  get dropwise() {
    return this.step === 10 && endpoint(this.truth) - this.volume <= 0.5 + 1e-9
  }
  get suggestedControl() {
    if (this.overshot) return null
    if (this.step === 11 && this.flow !== 'Close') return 'Close'
    if (this.step === 10 && this.rate > 2) return 'Slow'
    if (this.dropwise) return this.flow === 'Close' ? 'Drop' : 'Close'
    return null
  }
  get instruction() {
    if (this.overshot) return mistakeText.excess
    if (this.warning) return this.warning
    if (this.heating) return 'Watch the thermometer. The flask returns to its tile at 65 °C.'
    if (this.step === 9 && this.swirl)
      return this.flow === 'Close'
        ? 'Open the tap. Watch how the first purple drops fade more slowly than later ones.'
        : 'Keep swirling. Watch the flask for lingering colour. Be ready to slow the flow.'
    if (this.step === 10 && this.rate > 2)
      return 'Switch to Slow now. Zoom in on the flask to watch the colour change.'
    if (this.step === 10 && !this.dropwise && this.flow !== 'Close')
      return 'Keep swirling. Watch how long the purple streaks take to fade.'
    if (this.dropwise)
      return this.flow !== 'Close'
        ? 'Close the tap. Now use Drop, one drop at a time. Let each streak fade.'
        : 'Use Drop once. Swirl and wait for the purple streak to fade before adding another.'
    if (this.step === 11 && this.flow !== 'Close')
      return 'Pale pink! Close the stopcock now to avoid overshooting.'
    if (this.step === 11 && !this.swirl) return 'Tap Swirl to mix evenly and start the 30-second check.'
    return steps[this.step].instruction
  }
  note(action, data = {}) {
    this.log.push({
      runId: this.runId,
      sequence: this.log.length + 1,
      at: new Date().toISOString(),
      elapsedMs: Math.round(this.elapsed * 1000),
      attempt: this.attempt,
      trial: this.rows.length + (this.page === 'bench' ? 1 : 0),
      step: this.step + 1,
      action,
      volumeML: this.volume,
      temperatureC: this.temperature,
      ...data,
    })
  }
  error(code, message = mistakeText[code]) {
    this.warning = message
    this.note('mistake', { code, message })
  }
  advance() {
    this.step++
    this.warning = null
    if (this.step === 5 || this.step === 12) this.view = 'burette'
    else if (this.step < 10) this.view = 'bench'
    this.note('step', { target: steps[this.step].item })
  }
  record(value) {
    if (this.step === 4) return this.error('funnel')
    if (![5, 12].includes(this.step)) return this.error('early')
    if (
      !Number.isFinite(value) ||
      Math.abs(value - this.reading) > 0.05000001 ||
      Math.abs(value * 100 - Math.round(value * 100)) > 1e-7
    ) {
      return this.error(
        'reading',
        mistakeText.reading + ' Here the upper edge is at ' + this.reading.toFixed(2) + ' mL.',
      )
    }
    this.note('meniscus', { observedML: value, actualML: this.reading })
    if (this.step === 5) {
      this.initial = value
      this.advance()
    } else {
      const row = { initial: this.initial, final: value, titre: roundML(value - this.initial) }
      this.note('observation', row)
      this.rows.push(row)
      this.pair = bestPair(this.rows)
      this.page = this.pair?.concordant || this.rows.length === 4 ? 'calculate' : 'observations'
      this.view = 'bench'
    }
  }
  act(action, value) {
    this.note(action, value === undefined ? {} : { value })
    if (action === 'nextTrial' && this.page === 'observations') return this.resetTrial()
    if (action === 'calculate' && this.page === 'calculate' && Number.isFinite(value) && value > 0) {
      this.result = evaluate(value, this.pair.mean, this.truth)
      if (!this.result.correct)
        this.error('calculation', 'Use the mean titre in litres and multiply oxalic acid moles by 2/5.')
      this.page = 'complete'
      this.note('result', { ...this.result, truth: this.truth, concordant: this.pair.concordant })
      return
    }
    if (this.page !== 'bench') return
    if (action === 'redo' && this.overshot) return this.resetTrial()
    if (action === 'zoom' || action === 'readView') {
      this.view = action === 'readView' ? 'burette' : this.nextView
      this.note('camera', { view: this.view })
      return
    }
    if (action === 'recenter') {
      this.view = 'bench'
      return
    }
    if (this.overshot) return
    this.warning = null
    if (action === 'rate' && Number.isFinite(value)) {
      value = Math.max(0, Math.min(MAX_RATE, Math.round(value * 2) / 2))
      if (!value) action = 'Close'
    }
    if (action === 'Close') {
      this.flow = 'Close'
      this.fraction = 0
      return
    }
    if (action === 'skip') {
      if (this.step >= 3) return
      const step = this.step
      this.error('rinse-' + step, rinseErrors[step])
      this.skipped.push(step)
      this.advance()
      return
    }
    if (
      this.step < 3 &&
      (flows.includes(action) ||
        action === 'read' ||
        (action === 'item' && value !== steps[this.step].item))
    ) {
      return this.error('rinse-' + this.step, rinseErrors[this.step])
    }
    if (action === 'read') return this.record(value)
    if (action === 'item') {
      if (value === 'stopcock' && this.step === 11) return this.act('Drop')
      if (this.step === 4 && ['meniscus', 'burette'].includes(value)) return this.error('funnel')
      if (this.heating) return
      if (value === 'stopcock' && this.step < 9) return this.act('Open')
      if (steps[this.step].item !== value) {
        return this.error('order', 'Use the highlighted item first. ' + steps[this.step].instruction)
      }
      if (this.step === 8) {
        this.heating = true
        return
      }
      if (this.step === 5 || this.step === 12) {
        this.view = 'burette'
        return
      }
      if (this.step >= 9) return this.act(this.step === 11 ? 'Swirl' : 'Drop')
      this.wetUntil = this.elapsed + 0.8
      this.advance()
      return
    }
    if (action === 'Swirl' || flows.includes(action)) {
      if (this.step === 8) return this.error('cold')
      if (this.step < 9)
        return this.error(
          this.step === 4 ? 'funnel' : 'order',
          this.step === 4
            ? mistakeText.funnel
            : 'Prepare the sample first. ' + steps[this.step].instruction,
        )
      if (this.step === 12)
        return this.error(
          'done',
          'The endpoint is confirmed. Leave the tap closed and record the final reading.',
        )
      if (action === 'Swirl') {
        this.swirl = !this.swirl
        if (!this.swirl) this.hold = 0
      } else if (action === 'rate') {
        if (Number.isFinite(value)) {
          this.customRate = value
          this.flow = 'Custom'
        }
      } else if (action === 'Drop') {
        this.flow = 'Close'
        this.fraction = 0
        if (this.singlePending) return
        this.lastSingle = this.elapsed
        this.deliver()
      } else {
        this.flow = action
        this.fraction = 0
      }
    }
  }
  deliver() {
    const before = this.colour
    this.drops++
    if (before !== this.colour) this.colourSince = this.elapsed
    this.recentDrops.push({ time: this.elapsed, discrete: this.rate <= 2 })
    if (this.recentDrops.length > 12) this.recentDrops.shift()
    this.lastDrop = this.elapsed
    this.hold = 0
    this.unmixed = Math.min(1, this.unmixed + 0.24)
    this.note('drop', { source: this.flow === 'Close' ? 'single' : this.flow, colour: this.colour })
    if (this.overshot) {
      this.flow = 'Close'
      this.swirl = false
      return this.error('excess')
    }
    if (this.step === 9 && endpoint(this.truth) - this.volume <= 3.5 + 1e-9) this.advance()
    if (this.step === 10 && this.colour === 'pink') this.advance()
    if (!this.swirl && this.warning !== mistakeText.unmixed) this.error('unmixed')
  }
  tick(seconds) {
    // Integrate up to each next drop, even if a low frame rate spans multiple drops.
    while (seconds > 1e-9) {
      const rate = this.rate
      const dt = rate ? Math.min(seconds, (1 - this.fraction) / rate) : seconds
      this.elapsed += dt
      seconds -= dt
      if (this.heating) {
        this.temperature = Math.min(65, this.temperature + dt * 10)
        if (this.temperature >= 65) {
          this.heating = false
          this.note('heated')
          this.advance()
        }
      }
      if (this.swirl) {
        const fade = fadeTime(this.volume, this.truth)
        const timeToMix = (this.unmixed * fade) / 0.24
        this.unmixed = Math.max(0, this.unmixed - (dt * 0.24) / fade)
        if (this.step === 11 && !rate) {
          this.hold = Math.min(HOLD, this.hold + Math.max(0, dt - timeToMix))
          if (this.hold >= HOLD) {
            this.swirl = false
            this.note('pink-confirmed', { seconds: HOLD })
            this.advance()
          }
        }
      }
      if (rate) {
        this.fraction += dt * rate
        if (this.fraction >= 1 - 1e-9) {
          this.fraction = 0
          this.deliver()
        }
      }
    }
  }
}
