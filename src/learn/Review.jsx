import { useState } from 'react'
import { ArrowRight, CheckCircle2, Download, RotateCcw, TriangleAlert } from 'lucide-react'
import { format, REACTION } from './chemistry'

export function Table({ run }) {
  const live = run.page === 'bench'
  const rows = live ? [...run.rows, { initial: run.initial }] : run.rows
  return (
    <table className="trials">
      <caption>Observation table · mL</caption>
      <thead>
        <tr>
          <th>Trial</th>
          <th>Initial</th>
          <th>Final</th>
          <th>Titre</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r, i) => (
          <tr
            key={i}
            className={run.pair?.concordant && run.pair.trials.includes(i + 1) ? 'agreed' : ''}
          >
            <td>{i + 1}</td>
            <td>{format(r.initial)}</td>
            <td>{format(r.final)}</td>
            <td>{format(r.titre)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

export function exportLog(run) {
  run.note('download-log')
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(run.log, null, 2)], { type: 'application/json' }),
  )
  const a = document.createElement('a')
  a.href = url
  a.download = 'mystx-' + run.runId + '.json'
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function Review({ run, act, leave, repeat }) {
  const [answer, setAnswer] = useState('')
  const { pair, result, truth, page, rows } = run
  const complete = page === 'complete'
  const errors = run.log.filter((e) => e.action === 'mistake')
  const lessons = [...new Set(errors.map((e) => e.message))]
  return (
    <div className="review-sheet">
      <section className="review glass-card">
        <div className="eyebrow">LEARN &nbsp; / &nbsp; PERMANGANATE TITRATION</div>
        <h2>
          {complete
            ? 'Experiment complete'
            : page === 'calculate'
              ? 'Calculate the molarity'
              : 'Trial ' + rows.length + ' complete'}
        </h2>
        {complete && (
          <>
            <p className={'verdict ' + (result.correct ? 'success' : 'attention')}>
              {result.correct ? <CheckCircle2 /> : <TriangleAlert />}
              {result.correct ? 'Correct calculation' : 'Incorrect result'}
              {pair.concordant ? '' : ' · Repeat for concordance'}
            </p>
            <div className="values">
              <div>
                <span>Your answer</span>
                <strong>{Number(result.answer.toPrecision(5))} M</strong>
              </div>
              <div>
                <span>From titre</span>
                <strong>{result.calculated.toFixed(5)} M</strong>
              </div>
              <div>
                <span>True value</span>
                <strong>{truth.toFixed(5)} M</strong>
              </div>
              <div>
                <span>Answer accuracy</span>
                <strong>{result.accuracy.toFixed(2)}%</strong>
              </div>
            </div>
            <p>
              {result.methodOK
                ? 'Your calculation matches the measured titre.'
                : 'Your answer differs from the titre calculation by more than 0.00005 M. Check the 2/5 ratio and volume units.'}{' '}
              {result.trueOK
                ? 'It is within 1% of the true molarity.'
                : 'It falls outside 1% of the true molarity. Check the readings and endpoint.'}
            </p>
          </>
        )}
        <Table run={run} />
        {pair?.concordant ? (
          <p className="success">
            Trials {pair.trials.join(' and ')} agree within 0.10 mL. Their mean titre is{' '}
            <strong>{pair.mean.toFixed(3)} mL</strong>.
          </p>
        ) : page === 'observations' ? (
          <p>
            {pair ? 'The closest titres differ by ' + format(pair.gap) + ' mL. ' : ''}Obtain two titres
            within 0.10 mL. Use fresh solution for the next trial. The unknown stays the same.
          </p>
        ) : (
          <p className="attention">
            No concordant pair after four readings. Practise with the closest pair (trials{' '}
            {pair.trials.join(' and ')}, mean {pair.mean.toFixed(3)} mL). This result is provisional.
          </p>
        )}
        {page === 'observations' ? (
          <button className="primary" onClick={() => act('nextTrial')}>
            Start trial {rows.length + 1}
            <ArrowRight size={18} />
          </button>
        ) : (
          <>
            <div className="working">
              <h3>{complete ? 'Calculation' : 'Balanced reaction'}</h3>
              <p>{REACTION}</p>
              {complete ? (
                <>
                  <p>1. Oxalic acid = 0.0500 mol/L × 0.02000 L = 0.001000 mol</p>
                  <p>2. KMnO₄ = (2/5) × 0.001000 mol = 0.0004000 mol</p>
                  <p>
                    3. Mean titre = ({pair.trials.map((i) => format(rows[i - 1].titre)).join(' + ')}) / 2
                    = {pair.mean.toFixed(3)} mL
                  </p>
                  <p>
                    4. Molarity = 0.0004000 mol ÷ {(pair.mean / 1000).toFixed(6)} L ={' '}
                    <strong>{result.calculated.toFixed(5)} M</strong>
                  </p>
                </>
              ) : (
                <p>
                  Use 20.00 mL of 0.0500 M oxalic acid and the mean titre. Give your answer to at least
                  four decimal places.
                </p>
              )}
            </div>
            {!complete ? (
              <form
                className="calculation"
                onSubmit={(e) => {
                  e.preventDefault()
                  act('calculate', Number(answer))
                }}
              >
                <label htmlFor="answer">KMnO₄ molarity (mol/L)</label>
                <input
                  type="number"
                  inputMode="decimal"
                  id="answer"
                  min="0.00000001"
                  step="any"
                  required
                  placeholder="0.0000"
                  value={answer}
                  onChange={(e) => setAnswer(e.target.value)}
                />
                <button className="primary">
                  Check answer
                  <ArrowRight size={18} />
                </button>
              </form>
            ) : (
              <>
                <h3>Mistakes &amp; lessons · {errors.length}</h3>
                {lessons.length ? (
                  lessons.map((l) => <p key={l}>• {l}</p>)
                ) : (
                  <p>All steps were completed without a recorded mistake.</p>
                )}
                <div className="review-actions">
                  <button className="small-btn" onClick={leave}>
                    Return to hub
                  </button>
                  <button className="primary" onClick={repeat}>
                    <RotateCcw size={16} /> New unknown
                  </button>
                </div>
                <button className="link-btn" onClick={() => exportLog(run)}>
                  <Download /> Download action log
                </button>
              </>
            )}
          </>
        )}
      </section>
    </div>
  )
}
