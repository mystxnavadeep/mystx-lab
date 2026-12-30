import { prepPoseTime } from './motion.js'

// Each action names the 3D target and supplies the teacher's instruction and reasoning.
export const steps = [
  [
    'burette',
    'Rinse burette',
    'Rinse the burette and tip with KMnO₄. Water left inside would dilute the titrant.',
    'Water left inside would dilute the unknown. Coat the walls and flush the tip with the solution you will deliver.',
  ],
  [
    'pipette',
    'Rinse pipette',
    'Rinse the pipette with oxalic acid to avoid diluting the sample. Use a filler. Never pipette by mouth.',
    'Residual water would dilute the measured sample, so fewer moles would reach the flask. Never pipette by mouth.',
  ],
  [
    'flask',
    'Rinse flask',
    'Rinse the conical flask with distilled water only. Oxalic acid would add unmeasured moles.',
    'Water changes the volume but adds no oxalic acid. Rinsing with oxalic acid would leave extra, unmeasured moles and increase the titre.',
  ],
  [
    'permanganate',
    'Fill burette',
    'Fill with KMnO₄. Flush the tip to remove air bubbles and set the upper meniscus to 0.00 mL.',
    'An air bubble would use part of the measured volume to fill the tip instead of delivering it to the flask.',
  ],
  [
    'funnel',
    'Remove funnel',
    'Take the funnel out before reading the burette.',
    'A drop from the funnel could change the initial reading after you record it.',
  ],
  [
    'meniscus',
    'Initial reading',
    'Read the upper edge of the purple meniscus at eye level. Enter the initial reading shown in the lens.',
    'KMnO₄ is too dark to see the lower meniscus clearly. Use the upper edge for both readings to avoid a systematic error.',
  ],
  [
    'pipette',
    'Transfer 20.00 mL',
    'Pipette 20.00 mL of 0.0500 M oxalic acid into the clean flask. Use the filler, then touch the tip to the inner wall.',
    'The standard gives a known amount of oxalic acid. A volumetric transfer pipette is calibrated to drain, so leave the last film inside.',
  ],
  [
    'sulfuric',
    'Add dilute H₂SO₄',
    'Add 10 mL of dilute sulfuric acid to the sample. Swirl gently.',
    'Permanganate needs an acidic solution to form Mn²⁺. Too little acid can produce brown MnO₂. Hydrochloric acid can interfere.',
  ],
  [
    'heater',
    'Heat to 65 °C',
    'Use the hot plate to warm the acidified sample to 60–70 °C. Then return it to the white tile.',
    'Cold oxalic acid reacts too slowly. Warm it gently to speed up the first drops. The Mn²⁺ formed then catalyses the reaction.',
  ],
  [
    'stopcock',
    'Titrate & swirl',
    'Start Swirl, then Open the tap. Watch the purple drops fade. Close or slow the flow as the endpoint approaches.',
    'Swirling distributes each drop. The first drops react slowly, then the Mn²⁺ produced speeds up the reaction. Local purple streaks are not the endpoint.',
  ],
  [
    'stopcock',
    'Finish dropwise',
    'Switch to Slow. When the colour takes longer to fade, use Drop and wait between additions.',
    'One drop is 0.05 mL. Near equivalence even a tiny excess of permanganate stays pink. A fast stream can carry you past it.',
  ],
  [
    'flask',
    'Check pale pink',
    'Close the tap and keep swirling. Check that the faint pink lasts 30 seconds.',
    'KMnO₄ is its own indicator. A very slight excess gives an even pale pink that persists after mixing. A white tile makes this easier to see.',
  ],
  [
    'meniscus',
    'Final reading',
    'Read the upper meniscus again. Record the final reading to calculate the titre.',
    'Delivered volume is final reading minus initial reading. The burette does not have to start at zero.',
  ],
].map(([item, title, instruction, why]) => ({ item, title, instruction, why }))
export const groups = [
  [0, 2, 'Rinse glassware'],
  [3, 5, 'Fill & read burette'],
  [6, 7, 'Prepare sample'],
  [8, 8, 'Warm the flask'],
  [9, 10, 'Titrate & swirl'],
  [11, 12, 'Confirm & record'],
]
export const questions = [
  ['Why heat oxalic acid?', steps[8].why],
  ['Why no indicator?', steps[11].why],
  ['Why rinse flask with distilled water only?', steps[2].why],
  [
    'What is concordant reading?',
    'Two titres are concordant here if they differ by at most 0.10 mL. Use the mean of the closest qualifying pair.',
  ],
]
// UI depends only on this question/answer interface.
export const teacher = {
  async answer(question, context) {
    return questions.find(([q]) => q === question)?.[1] ?? steps[context.step].why
  },
}

// Captions use the same normalized clock as each glassware animation.
const rinses = [
  [
    [0.3, 'Place the funnel in the burette.'],
    [0.7, 'Wet the inside of the burette with KMnO₄.'],
    [1, 'Open the tap and flush the tip into the waste beaker.'],
  ],
  [
    [0.27, 'Fit the filler and dip the pipette into oxalic acid.'],
    [0.54, 'Use the filler to draw up the standard. Never pipette by mouth.'],
    [1, 'Drain the rinse into the waste beaker.'],
  ],
  [
    [0.24, 'Bring the wash bottle to the conical flask.'],
    [0.42, 'Wash the inner walls with distilled water only.'],
    [0.59, 'Return the wash bottle to the bench.'],
    [1, 'Swirl and pour the rinse into the waste beaker.'],
  ],
]

export function rinseCue(index, progress) {
  const pose = prepPoseTime(index, progress)
  if (index === 0 && progress >= 0.78) return 'Put the funnel back on the bench.'
  if (index === 1 && pose > 0.79) return 'Return the pipette to the bench.'
  return rinses[index].find(([end]) => pose <= end)[1]
}
