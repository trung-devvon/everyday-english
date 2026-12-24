// Short mono clips synthesized once per audio session. No network or audio files.
const lengths = { flip: 0.135, key: 0.047, wrong: 0.165, success: 0.34, message: 0.24 }
export type Cue = keyof typeof lengths

const tau = 2 * Math.PI
function pluck(time: number, hz: number, decay: number) {
  if (time <= 0) return 0
  const phase = tau * hz * time
  const attack = Math.min(1, time / 0.004)
  return attack * Math.exp(-decay * time) * (Math.sin(phase) + 0.16 * Math.sin(phase * 2.01))
}

export function renderTone(cue: Cue, samples: Float32Array, rate: number) {
  let paper = 0
  for (let i = 0; i < samples.length; i++) {
    const t = i / rate
    let value: number
    switch (cue) {
      case 'flip': {
        // A soft paper rustle with a muted tap as the card lands.
        paper += 0.32 * (Math.random() * 2 - 1 - paper)
        value = 0.23 * paper * Math.sin(Math.PI * t / lengths.flip) ** 2 + 0.09 * pluck(t - 0.073, 360, 68)
        break
      }
      case 'key':
        value = 0.115 * pluck(t, 740, 90)
        break
      case 'wrong':
        // A gentle downward glide from 330 Hz.
        value = 0.21 * pluck(t, 330 - 340 * t, 19)
        break
      case 'success':
        value = 0.24 * pluck(t, 523.25, 17) + 0.21 * pluck(t - 0.092, 783.99, 16)
        break
      case 'message':
        value = 0.13 * pluck(t, 660, 27) + 0.1 * pluck(t - 0.058, 880, 24)
        break
    }
    samples[i] = value * Math.min(1, (samples.length - 1 - i) / (rate * 0.01))
  }
}

export function makeClip(context: AudioContext, cue: Cue) {
  const rate = 24000
  const clip = context.createBuffer(1, Math.ceil(lengths[cue] * rate), rate)
  renderTone(cue, clip.getChannelData(0), rate)
  return clip
}
