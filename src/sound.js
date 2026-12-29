// Generate just the latch, hinge friction and closing stop. No audio downloads.
let context, output
let silent = false
export function enableSound() {
  if (!window.AudioContext) return
  if (!context) {
    context = new AudioContext()
    output = context.createGain()
    output.connect(context.destination)
  }
  context.resume().catch(() => {})
}
export function setMuted(mute) {
  silent = mute
  if (output) output.gain.value = silent ? 0 : 1
}

export function doorSound() {
  if (!context || silent) return
  const source = context.createBufferSource()
  const rate = context.sampleRate
  const buffer = context.createBuffer(1, rate * 2.4, rate)
  const data = buffer.getChannelData(0)
  let phase = 0,
    noise = 0
  for (let i = 0; i < data.length; i++) {
    const t = i / rate
    const envelope = Math.sin(Math.PI * Math.min(1, t / 2)) ** 2
    noise += (2 * Math.random() - 1 - noise) * 0.15
    phase += ((2 * Math.PI) / rate) * (174 + 52 * Math.sin(t * 3.5) + 8 * Math.sin(t * 21) + 50 * noise)
    const hinge = noise + 0.35 * Math.sin(phase) + 0.2 * Math.sin(2.02 * phase)
    const friction = 0.6 + 0.4 * Math.sin(33 * t + Math.sin(7 * t))
    data[i] = 0.115 * hinge * envelope * friction
    for (const start of [0, 0.085, 2.08]) {
      const dt = t - start
      if (dt > 0) data[i] += (0.65 * noise + 0.12 * Math.sin(dt * 520)) * Math.exp(-dt * 27)
    }
  }
  source.buffer = buffer
  source.connect(output)
  source.start()
  return () => source.stop()
}
