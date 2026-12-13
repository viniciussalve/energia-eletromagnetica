const TOTAL_SEC = 15.75
const FADE_SEC = 0.04
const MAX_I16 = 32767

export function createCalibrationChannels(sampleRate = 48000) {
  const totalFrames = Math.round(TOTAL_SEC * sampleRate)
  const fadeSamples = Math.max(1, Math.round(FADE_SEC * sampleRate))
  const itdSamples = Math.max(1, Math.round(0.00055 * sampleRate))
  const left = new Float32Array(totalFrames)
  const right = new Float32Array(totalFrames)

  const addTone = (startSec, endSec, freqHz, ampL, ampR, delayL = 0, delayR = 0) => {
    const s0 = Math.round(startSec * sampleRate)
    const s1 = Math.round(endSec * sampleRate)
    const len = s1 - s0
    const omega = (2 * Math.PI * freqHz) / sampleRate
    for (let i = 0; i < len; i++) {
      let env = 1
      if (i < fadeSamples) env = 0.5 * (1 - Math.cos((Math.PI * i) / fadeSamples))
      else if (i >= len - fadeSamples) {
        const k = len - 1 - i
        env = 0.5 * (1 - Math.cos((Math.PI * k) / fadeSamples))
      }
      const idx = s0 + i
      if (ampL > 0) left[idx] += ampL * env * Math.sin(omega * (i - delayL))
      if (ampR > 0) right[idx] += ampR * env * Math.sin(omega * (i - delayR))
    }
  }

  addTone(0.00, 2.00, 3200, 0.45, 0)
  addTone(2.25, 4.25, 3600, 0.35, 0.35)
  addTone(4.50, 6.50, 3200, 0, 0.45)
  addTone(6.75, 8.75, 1000, 0.35, 0.35)
  addTone(9.00, 11.00, 140, 0.40, 0.40)
  addTone(11.25, 13.25, 400, 0.35, 0.35, 0, itdSamples)
  addTone(13.50, 15.50, 400, 0.35, 0.35, itdSamples, 0)

  return {left, right, sampleRate, duration: TOTAL_SEC}
}

export function createCalibrationBuffer(context) {
  const sampleRate = context.sampleRate || 48000
  const {left, right} = createCalibrationChannels(sampleRate)
  const buffer = context.createBuffer(2, left.length, sampleRate)
  buffer.copyToChannel(left, 0)
  buffer.copyToChannel(right, 1)
  return buffer
}

export function createCalibrationPreset() {
  return {
    name: 'Calibração estéreo (cabeça em idle)',
    createBuffer: createCalibrationBuffer
  }
}

export function createCalibrationWav() {
  const {left, right, sampleRate} = createCalibrationChannels(48000)
  const totalFrames = left.length
  const dataBytes = totalFrames * 4
  const buf = new ArrayBuffer(44 + dataBytes)
  const view = new DataView(buf)

  const writeAscii = (offset, text) => {
    for (let i = 0; i < text.length; i++) view.setUint8(offset + i, text.charCodeAt(i))
  }

  writeAscii(0, 'RIFF')
  view.setUint32(4, 36 + dataBytes, true)
  writeAscii(8, 'WAVE')
  writeAscii(12, 'fmt ')
  view.setUint32(16, 16, true)
  view.setUint16(20, 1, true)
  view.setUint16(22, 2, true)
  view.setUint32(24, sampleRate, true)
  view.setUint32(28, sampleRate * 4, true)
  view.setUint16(32, 4, true)
  view.setUint16(34, 16, true)
  writeAscii(36, 'data')
  view.setUint32(40, dataBytes, true)

  for (let i = 0; i < totalFrames; i++) {
    const off = 44 + i * 4
    const li = Math.max(-MAX_I16, Math.min(MAX_I16, Math.round(left[i] * MAX_I16)))
    const ri = Math.max(-MAX_I16, Math.min(MAX_I16, Math.round(right[i] * MAX_I16)))
    view.setInt16(off, li, true)
    view.setInt16(off + 2, ri, true)
  }

  return new Uint8Array(buf)
}

export function createCalibrationFile() {
  return new File([createCalibrationWav()], 'teste-cabeca-idle.wav', {type: 'audio/wav'})
}
