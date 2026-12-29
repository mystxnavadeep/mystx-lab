// Volumes are in mL, concentrations in mol/L. All five oxalic acid molecules
// donate two electrons each, accepted by two permanganate ions in acid.
export const REACTION = '2 KMnO₄ + 5 H₂C₂O₄ + 3 H₂SO₄ → K₂SO₄ + 2 MnSO₄ + 10 CO₂ + 8 H₂O'
export const STANDARD = 0.05
export const ALIQUOT = 20
export const DROP = 0.05
export const HOLD = 30
const permanganateMoles = (2 / 5) * STANDARD * (ALIQUOT / 1000)
export const roundML = (n) => Math.round(n * 100) / 100
export const format = (n) => (n == null ? '—' : n.toFixed(2))

export function endpoint(molarity) {
  return (permanganateMoles / molarity) * 1000
}
export function molarity(titre) {
  return permanganateMoles / (titre / 1000)
}
export function colour(volume, concentration) {
  const excess = volume - endpoint(concentration)
  if (excess < -1e-9) return 'clear'
  // Idealised visual detection band, about two drops wide.
  return excess < 2 * DROP - 1e-9 ? 'pink' : 'overshot'
}
export function fadeTime(volume, concentration) {
  const fraction = volume / endpoint(concentration)
  // Teaching approximation: an induction period, Mn²⁺ catalysis, then
  // slower fading as the last of the oxalic acid is consumed.
  return 0.18 + 1.8 * Math.exp(-fraction * 25) + 0.95 * Math.pow(Math.min(1, fraction), 22)
}
export function bestPair(rows) {
  let best = null
  for (let i = 0; i < rows.length; i++)
    for (let j = i + 1; j < rows.length; j++) {
      const gap = roundML(Math.abs(rows[i].titre - rows[j].titre))
      if (!best || gap < best.gap)
        best = {
          trials: [i + 1, j + 1],
          gap,
          mean: (rows[i].titre + rows[j].titre) / 2,
          concordant: gap <= 0.1,
        }
    }
  return best
}
export function evaluate(answer, mean, truth) {
  const calculated = molarity(mean)
  const accuracy = Math.max(0, 100 * (1 - Math.abs(answer - truth) / truth))
  const methodOK = Math.abs(answer - calculated) <= 0.00005 + 1e-12
  const trueOK = accuracy >= 99 - 1e-9
  return { answer, calculated, methodOK, trueOK, accuracy, correct: methodOK && trueOK }
}
