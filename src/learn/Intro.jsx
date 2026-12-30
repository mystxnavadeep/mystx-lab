import { useState } from 'react'
import { ArrowLeft, ArrowRight, Check, FlaskConical, ShieldCheck } from 'lucide-react'
import './intro.css'

const sections = ['Experiment', 'Aim', 'Materials', 'Procedure']
const reagents = [
  ['Potassium permanganate · KMnO₄', 'One 50 mL fill + rinse'],
  ['Oxalic acid · 0.0500 M', '20.00 mL + rinse'],
  ['Dilute sulfuric acid · H₂SO₄', '10 mL, premeasured'],
  ['Distilled water', 'One wash bottle'],
]
const apparatus = [
  'One 50 mL burette, stand, clamp and funnel',
  'One 20 mL volumetric pipette with a filler',
  'One conical flask, white tile and waste beaker',
  'One hot plate and one thermometer',
]
const procedure = [
  [
    'Rinse each item',
    'Use KMnO₄ for the burette, oxalic acid for the pipette and distilled water only for the flask.',
  ],
  [
    'Fill and read',
    'Fill the burette, flush its tip and remove the funnel. Record the upper meniscus at eye level.',
  ],
  [
    'Prepare the sample',
    'Transfer 20.00 mL of oxalic acid using the pipette filler. Add 10 mL of dilute H₂SO₄.',
  ],
  [
    'Warm to 65 °C',
    'Use the hot plate to help the reaction proceed. Return the flask to the white tile.',
  ],
  [
    'Titrate and swirl',
    'Add KMnO₄ slowly. Finish one drop at a time. Stop when pale pink lasts 30 seconds.',
  ],
  [
    'Record and repeat',
    'Subtract the initial reading from the final reading. Average two titres within 0.10 mL to calculate molarity.',
  ],
]

function Diagram({ aim }) {
  return (
    <svg
      className="titration-art"
      viewBox="0 0 320 260"
      role="img"
      aria-label="Permanganate drops falling from a burette into a conical flask"
    >
      <defs>
        <linearGradient id="glass" x2="1" y2=".3">
          <stop stopColor="#84ddff" stopOpacity=".38" />
          <stop offset=".34" stopColor="#b6faff" stopOpacity=".09" />
          <stop offset=".78" stopColor="#a8daff" stopOpacity=".14" />
          <stop offset="1" stopColor="#87deff" stopOpacity=".5" />
        </linearGradient>
        <linearGradient id="tint" x2=".2" y2="1">
          <stop stopColor={aim ? '#ffb3d6' : '#7ce9f9'} />
          <stop offset="1" stopColor={aim ? '#ce5c93' : '#177fb7'} />
        </linearGradient>
        <linearGradient id="perm" x2="1" y2="0">
          <stop stopColor="#702e9a" />
          <stop offset=".45" stopColor="#e087ff" />
          <stop offset="1" stopColor="#8239af" />
        </linearGradient>
      </defs>
      <g stroke="#87dce7" strokeWidth="1.6" fill="url(#glass)" strokeLinejoin="round">
        <ellipse cx="160" cy="234" rx="97" ry="10" opacity=".44" />
        <path d="M148 7v70h24V7Z" />
        <path d="M151 26h18v47h-18Z" fill="url(#perm)" stroke="#dda1ff" />
        <path d="M156 92v12l4 6 4-6V92" />
        <rect x="133" y="77" width="54" height="15" rx="6" />
        <path d="M134 71v27" stroke="#51e6ed" strokeWidth="6" strokeLinecap="round" />
        <path d="M160 118q-13 16 0 16t0-16" fill="url(#perm)" stroke="#ebbaff" />
        <path d="M143 148v24l-36 48q-8 13 8 13h90q16 0 8-13l-36-48v-24Z" />
        <path d="M138 148h44" strokeWidth="5" strokeLinecap="round" />
        <path d="M133 192q15 7 54 0l22 30q4 7-7 7h-84q-11 0-7-7Z" fill="url(#tint)" stroke="none" />
        <ellipse cx="160" cy="192" rx="27" ry="4" fill={aim ? '#ffcde5' : '#acfbff'} stroke="none" />
        <path d="M151 157v18l-29 43" stroke="white" strokeWidth="4" opacity=".68" fill="none" />
        {Array.from({ length: 10 }, (_, i) => (
          <path
            key={i}
            d={'M148 ' + (12 + 6 * i) + 'h' + (i % 3 ? 5 : 11)}
            stroke="#effbff"
            strokeWidth="1.1"
          />
        ))}
        <path
          d="M144 44h-32l-13 14H26M188 179h22l14-15h76"
          fill="none"
          opacity=".75"
          strokeDasharray="3 3"
        />
      </g>
      <g fontSize="15" fontWeight="600" fill="#dffaff" textAnchor="middle">
        <text x="62" y="49">
          KMnO₄
        </text>
        <text x="262" y="154">
          {aim ? 'Pale pink' : 'H₂C₂O₄'}
        </text>
      </g>
    </svg>
  )
}

export default function Intro({ start, leave }) {
  const [page, setPage] = useState(0)
  const next = sections[page + 1]
  return (
    <section key={page} className="lesson-intro" aria-label="Practical introduction">
      <div className="brief">
        <div className="brief-head">
          <button onClick={leave}>
            <ArrowLeft size={16} /> Hub
          </button>
          <span>
            <FlaskConical size={17} /> Chemistry · LEARN
          </span>
        </div>
        <ol className="brief-route" aria-label="Introduction progress">
          {sections.map((title, i) => (
            <li
              key={title}
              aria-current={i === page ? 'step' : undefined}
              className={i <= page ? 'reached' : ''}
            >
              <span>{i < page ? <Check size={14} /> : i + 1}</span>
              {title}
            </li>
          ))}
        </ol>
        <div key={page} className={'brief-body page-' + page} aria-live="polite">
          {page < 2 && <Diagram aim={page === 1} />}
          {page === 0 && (
            <div>
              <div className="brief-kicker">Redox titration</div>
              <h1>What is the molarity of the given KMnO₄ solution?</h1>
              <p>
                In this experiment, you’ll titrate potassium permanganate against a standard solution of
                oxalic acid.
              </p>
            </div>
          )}
          {page === 1 && (
            <div>
              <div className="brief-kicker">Aim of the experiment</div>
              <h1>Find the concentration of potassium permanganate.</h1>
              <p>
                You know the volume and molarity of oxalic acid. Measure how much KMnO₄ reacts with it in
                acidic solution.
              </p>
              <p className="endpoint-note">
                <i />
                The endpoint is an even, pale pink that lasts 30 seconds.
              </p>
            </div>
          )}
          {page === 2 && (
            <div>
              <h1>Materials for one trial</h1>
              <div className="brief-grid">
                <div>
                  <h2>Chemicals</h2>
                  <dl>
                    {reagents.map(([name, amount]) => (
                      <div key={name}>
                        <dt>{name}</dt>
                        <dd>{amount}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
                <div>
                  <h2>Apparatus</h2>
                  <ul>
                    {apparatus.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </div>
              </div>
              <p className="safety-note">
                <ShieldCheck size={19} />
                Wear goggles and a lab coat. Always use a pipette filler. Never pipette by mouth.
              </p>
            </div>
          )}
          {page === 3 && (
            <div>
              <h1>Procedure overview</h1>
              <ol className="brief-method">
                {procedure.map(([title, body], i) => (
                  <li key={title}>
                    <span>{i + 1}</span>
                    <div>
                      <strong>{title}</strong>
                      <p>{body}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          )}
          <div className="brief-actions">
            {page > 0 && (
              <button className="back-intro" onClick={() => setPage(page - 1)}>
                <ArrowLeft size={16} />
                Back
              </button>
            )}
            <button className="primary" onClick={next ? () => setPage(page + 1) : start}>
              {next || 'Start practical'} <ArrowRight size={17} />
            </button>
          </div>
        </div>
      </div>
    </section>
  )
}
