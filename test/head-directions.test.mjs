import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {
  bands,
  bearing,
  headToCanvas,
  canvasToHead,
  headDirectionLabel,
  formatHeadAzimuth,
  estimateITDLateral,
  estimateILDLateral,
  duplexLateral,
  stereoBearing
} from '../dist/directions.js'
import {Inputs} from '../dist/input.js'
import {RAD} from '../dist/engine.js'
import {createCalibrationWav,createCalibrationPreset} from '../dist/calibration.js'

function mockInput({
  monoFreqs,
  rmsMono = 0.08,
  leftFreqs = null,
  rightFreqs = null,
  dataL = null,
  dataR = null,
  source = 'device',
  rate = 48000
}) {
  const input = new Inputs(() => {})
  const binWidth = rate / 4096
  input.context = {sampleRate: rate}

  const fillSpec = (spectrum, freqs) => {
    spectrum.fill(-Infinity)
    for (const [hz, db] of freqs) spectrum[Math.round(hz / binWidth)] = db
  }

  const entry = {
    amp: 0,
    meter: 0,
    data: new Float32Array(4096),
    spectrum: new Float32Array(2048),
    analyser: {
      getFloatTimeDomainData(samples) {
        samples.fill(rmsMono)
      },
      getFloatFrequencyData(spectrum) {
        fillSpec(spectrum, monoFreqs)
      }
    }
  }

  if (leftFreqs && rightFreqs && dataL && dataR) {
    entry.dataL = new Float32Array(4096)
    entry.dataR = new Float32Array(4096)
    entry.specL = new Float32Array(2048)
    entry.specR = new Float32Array(2048)
    entry.analyserL = {
      getFloatTimeDomainData(samples) {
        samples.set(dataL)
      },
      getFloatFrequencyData(spectrum) {
        fillSpec(spectrum, leftFreqs)
      }
    }
    entry.analyserR = {
      getFloatTimeDomainData(samples) {
        samples.set(dataR)
      },
      getFloatFrequencyData(spectrum) {
        fillSpec(spectrum, rightFreqs)
      }
    }
  }

  input.active[source] = entry
  return input
}

test('headToCanvas, canvasToHead and headDirectionLabel preserve idle head reference', () => {
  assert.equal(headToCanvas(0), -90)
  assert.equal(headToCanvas(90), 0)
  assert.equal(headToCanvas(180), 90)
  assert.equal(headToCanvas(-90), 180)
  assert.equal(headToCanvas(45), -45)
  assert.equal(headToCanvas(-45), -135)
  assert.equal(headToCanvas(135), 45)
  assert.equal(headToCanvas(-135), 135)

  assert.equal(canvasToHead(-90), 0)
  assert.equal(canvasToHead(0), 90)
  assert.equal(canvasToHead(90), 180)
  assert.equal(canvasToHead(180), -90)
  assert.equal(canvasToHead(-180), -90)

  assert.equal(headDirectionLabel(0), 'Frente')
  assert.equal(headDirectionLabel(45), 'Frente-direita')
  assert.equal(headDirectionLabel(90), 'Direita')
  assert.equal(headDirectionLabel(135), 'Trás-direita')
  assert.equal(headDirectionLabel(180), 'Trás')
  assert.equal(headDirectionLabel(-135), 'Trás-esquerda')
  assert.equal(headDirectionLabel(-90), 'Esquerda')
  assert.equal(headDirectionLabel(-45), 'Frente-esquerda')

  assert.equal(formatHeadAzimuth(-90), 'Frente (0°)')
  assert.equal(formatHeadAzimuth(0), 'Direita (+90°)')
  assert.equal(formatHeadAzimuth(90), 'Trás (180°)')
  assert.equal(formatHeadAzimuth(180), 'Esquerda (-90°)')
})

test('uniform 5-band mono spectrum is bilaterally symmetric and pulls forward in idle', () => {
  let dx = 0
  let dy = 0
  for (const band of bands) {
    const theta = headToCanvas(band.headAzimuth) * RAD
    dx += Math.cos(theta)
    dy += Math.sin(theta)
  }
  assert.ok(Math.abs(dx) < 1e-10)
  assert.ok(dy < 0)

  let pairDx = 0
  let pairDy = 0
  for (let i = 0; i < bands.length; i++) {
    for (const source of ['mic', 'device']) {
      const theta = bearing(source, i) * RAD
      pairDx += Math.cos(theta)
      pairDy += Math.sin(theta)
    }
  }
  assert.ok(Math.abs(pairDx) < 1e-10)
  assert.ok(pairDy < 0)
})

test('frequency bands match Blauert directional bands and pinna cues relative to idle head', () => {
  const sampleOne = (hz, source = 'mic') => mockInput({monoFreqs: [[hz, -20]], source}).sample(50)[0]

  const midHigh = sampleOne(3600)
  assert.equal(midHigh.name, 'Médios agudos')
  assert.ok(Math.abs(canvasToHead(midHigh.angle)) < 15)

  const lowMid = sampleOne(400)
  assert.equal(lowMid.name, 'Graves médios')
  assert.ok(Math.abs(canvasToHead(lowMid.angle)) < 90)

  const mid = sampleOne(1000)
  assert.equal(mid.name, 'Médios')
  assert.ok(Math.abs(canvasToHead(mid.angle)) > 90)

  const low = sampleOne(140)
  assert.equal(low.name, 'Graves')
  assert.ok(Math.abs(canvasToHead(low.angle)) > 90)

  const high = sampleOne(8000)
  assert.equal(high.name, 'Agudos')
  assert.ok(Math.abs(canvasToHead(high.angle)) < 90)
})

test('stereo ILD in Inputs.sample maps left-only and right-only signals while mono falls back cleanly', () => {
  const ones = new Float32Array(4096).fill(0.08)
  const zeros = new Float32Array(4096)

  const leftOnly = mockInput({
    monoFreqs: [[3600, -20]],
    leftFreqs: [[3600, -20]],
    rightFreqs: [],
    dataL: ones,
    dataR: zeros
  }).sample(50)[0]
  assert.equal(leftOnly.name, 'Médios agudos · Esquerda')
  assert.ok(Math.cos(leftOnly.angle * RAD) < -0.9)
  assert.ok(Math.abs(canvasToHead(leftOnly.angle) + 90) < 10)

  const rightOnly = mockInput({
    monoFreqs: [[3600, -20]],
    leftFreqs: [],
    rightFreqs: [[3600, -20]],
    dataL: zeros,
    dataR: ones
  }).sample(50)[0]
  assert.equal(rightOnly.name, 'Médios agudos · Direita')
  assert.ok(Math.cos(rightOnly.angle * RAD) > 0.9)
  assert.ok(Math.abs(canvasToHead(rightOnly.angle) - 90) < 10)

  const monoSameLR = mockInput({
    monoFreqs: [[3600, -20]],
    leftFreqs: [[3600, -20]],
    rightFreqs: [[3600, -20]],
    dataL: ones,
    dataR: ones
  }).sample(50)[0]
  const pureMono = mockInput({monoFreqs: [[3600, -20]]}).sample(50)[0]
  assert.equal(monoSameLR.name, 'Médios agudos')
  assert.equal(monoSameLR.angle, pureMono.angle)
})

test('stereo ITD estimates left, center, and right arrival differences accurately', () => {
  const rate = 48000
  const n = 4096
  const delaySamples = Math.round(0.00045 * rate) // 450 µs

  const makeBurst = shiftSamples => {
    const buf = new Float32Array(n)
    for (let i = 0; i < n; i++) {
      const t = (i - shiftSamples) / rate
      const env = Math.exp(-(((i - shiftSamples) - 1024) ** 2) / (2 * 180 ** 2))
      buf[i] = env * (Math.sin(2 * Math.PI * 400 * t) + 0.5 * Math.sin(2 * Math.PI * 730 * t))
    }
    return buf
  }

  const base = makeBurst(0)
  const delayed = makeBurst(delaySamples)

  // Left ear receives sound first (right ear delayed by 450 µs) -> Left hemisphere (-)
  const itdLeft = estimateITDLateral(base, delayed, rate)
  assert.ok(itdLeft.confidence > 0.9)
  assert.ok(itdLeft.lateral < -0.5)
  const latLeft = duplexLateral(1, estimateILDLateral(1, 1), itdLeft.lateral, itdLeft.confidence)
  assert.ok(latLeft < -0.35)
  assert.ok(stereoBearing('mic', 1, latLeft).headAzimuth < -22.5)
  const latLeftFull = duplexLateral(1, estimateILDLateral(1, 0.02), itdLeft.lateral, itdLeft.confidence)
  assert.equal(stereoBearing('mic', 1, latLeftFull).label, 'Esquerda')

  // Right ear receives sound first (left ear delayed by 450 µs) -> Right hemisphere (+)
  const itdRight = estimateITDLateral(delayed, base, rate)
  assert.ok(itdRight.confidence > 0.9)
  assert.ok(itdRight.lateral > 0.5)
  const latRight = duplexLateral(1, estimateILDLateral(1, 1), itdRight.lateral, itdRight.confidence)
  assert.ok(latRight > 0.35)
  assert.ok(stereoBearing('mic', 1, latRight).headAzimuth > 22.5)
  const latRightFull = duplexLateral(1, estimateILDLateral(0.02, 1), itdRight.lateral, itdRight.confidence)
  assert.equal(stereoBearing('mic', 1, latRightFull).label, 'Direita')

  // Zero delay -> Center
  const itdCenter = estimateITDLateral(base, base, rate)
  assert.ok(Math.abs(itdCenter.lateral) < 0.05)
})

test('Inputs.start configures explicit speaker channel splitting when supported', async () => {
  const track = () => ({enabled: true, stopped: false, stop() {this.stopped = true}})
  const mic = track()
  const mediaDevices = {
    getUserMedia: async () => ({
      getTracks: () => [mic],
      getVideoTracks: () => [],
      getAudioTracks: () => [mic]
    })
  }
  Object.defineProperty(navigator, 'mediaDevices', {value: mediaDevices, configurable: true})
  globalThis.MediaStream = class {
    constructor(tracks) {this.tracks = tracks}
  }
  const node = () => ({connect(out) {return out}, disconnect() {}})
  const splitter = {
    ...node(),
    get channelCount() {return 2},
    set channelCount(_) {throw new Error('InvalidStateError')},
    get channelCountMode() {return 'explicit'},
    set channelCountMode(_) {throw new Error('InvalidStateError')},
    get channelInterpretation() {return 'discrete'},
    set channelInterpretation(_) {throw new Error('InvalidStateError')}
  }
  const inputs = new Inputs(() => {})
  inputs.init = () => {}
  inputs.context = {
    resume: async () => {},
    createAnalyser: () => ({...node(), fftSize: 4096, frequencyBinCount: 2048}),
    createGain: () => ({...node(), gain: {value: 1}, channelCount: 1, channelCountMode: 'max', channelInterpretation: 'speakers'}),
    createChannelSplitter: () => splitter,
    destination: node(),
    createMediaStreamSource: () => node()
  }

  await inputs.start('mic')
  assert.equal(inputs.active.mic.stereoBus.channelCount, 2)
  assert.equal(inputs.active.mic.stereoBus.channelCountMode, 'explicit')
  assert.equal(inputs.active.mic.stereoBus.channelInterpretation, 'speakers')
  assert.ok(inputs.active.mic.analyserL && inputs.active.mic.analyserR)
  inputs.stop('mic')

  delete navigator.mediaDevices
  delete globalThis.MediaStream
})

test('teste-cabeca-idle.wav is a 48 kHz stereo calibration file matching left, front, right and ITD cues', () => {
  const wavUrl = new URL('../dist/testes/teste-cabeca-idle.wav', import.meta.url)
  const buf = readFileSync(wavUrl)
  const view = new DataView(buf.buffer, buf.byteOffset, buf.byteLength)

  assert.equal(buf.toString('ascii', 0, 4), 'RIFF')
  assert.equal(buf.toString('ascii', 8, 12), 'WAVE')
  assert.equal(view.getUint16(22, true), 2)
  assert.equal(view.getUint32(24, true), 48000)
  assert.equal(view.getUint16(34, true), 16)

  const dataOffset = 44
  const sliceStereo = (startSec, len = 4096) => {
    const left = new Float32Array(len)
    const right = new Float32Array(len)
    const startFrame = Math.round(startSec * 48000)
    let pL = 0
    let pR = 0
    for (let i = 0; i < len; i++) {
      const off = dataOffset + (startFrame + i) * 4
      const l = view.getInt16(off, true) / 32768
      const r = view.getInt16(off + 2, true) / 32768
      left[i] = l
      right[i] = r
      pL += l * l
      pR += r * r
    }
    return {left, right, powerL: pL / len, powerR: pR / len}
  }

  // 0.0-2.0 s: Esquerda (ILD 3.2 kHz L-only)
  const segLeft = sliceStereo(0.5)
  const ildLeft = estimateILDLateral(segLeft.powerL, segLeft.powerR)
  assert.ok(ildLeft < -0.9)
  assert.equal(stereoBearing('device', 3, ildLeft).label, 'Esquerda')

  // 2.25-4.25 s: Frente (3.6 kHz balanceado)
  const segFront = sliceStereo(2.75)
  const ildFront = estimateILDLateral(segFront.powerL, segFront.powerR)
  assert.ok(Math.abs(ildFront) < 0.05)
  assert.equal(stereoBearing('device', 3, ildFront).label, 'Frente')

  // 4.5-6.5 s: Direita (ILD 3.2 kHz R-only)
  const segRight = sliceStereo(5.0)
  const ildRight = estimateILDLateral(segRight.powerL, segRight.powerR)
  assert.ok(ildRight > 0.9)
  assert.equal(stereoBearing('device', 3, ildRight).label, 'Direita')

  // 11.25-13.25 s: Esquerda por ITD (400 Hz, R atrasado)
  const segItdLeft = sliceStereo(11.75)
  const itdLeft = estimateITDLateral(segItdLeft.left, segItdLeft.right, 48000)
  assert.ok(itdLeft.confidence > 0.9)
  assert.ok(itdLeft.lateral < -0.5)
  assert.equal(stereoBearing('device', 1, itdLeft.lateral).label, 'Esquerda')

  // 13.5-15.5 s: Direita por ITD (400 Hz, L atrasado)
  const segItdRight = sliceStereo(14.0)
  const itdRight = estimateITDLateral(segItdRight.left, segItdRight.right, 48000)
  assert.ok(itdRight.confidence > 0.9)
  assert.ok(itdRight.lateral > 0.5)
  assert.equal(stereoBearing('device', 1, itdRight.lateral).label, 'Direita')
})

test('createCalibrationWav generates valid in-memory 48 kHz stereo calibration WAV', () => {
  const bytes = createCalibrationWav()
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const ascii = (off, len) => String.fromCharCode(...bytes.slice(off, off + len))

  assert.equal(ascii(0, 4), 'RIFF')
  assert.equal(ascii(8, 4), 'WAVE')
  assert.equal(view.getUint16(22, true), 2)
  assert.equal(view.getUint32(24, true), 48000)
  assert.equal(view.getUint16(34, true), 16)

  const sliceStereo = (startSec, len = 4096) => {
    const left = new Float32Array(len)
    const right = new Float32Array(len)
    const startFrame = Math.round(startSec * 48000)
    let pL = 0
    let pR = 0
    for (let i = 0; i < len; i++) {
      const off = 44 + (startFrame + i) * 4
      const l = view.getInt16(off, true) / 32768
      const r = view.getInt16(off + 2, true) / 32768
      left[i] = l
      right[i] = r
      pL += l * l
      pR += r * r
    }
    return {left, right, powerL: pL / len, powerR: pR / len}
  }

  const segLeft = sliceStereo(0.5)
  assert.equal(stereoBearing('device', 3, estimateILDLateral(segLeft.powerL, segLeft.powerR)).label, 'Esquerda')

  const segFront = sliceStereo(2.75)
  assert.equal(stereoBearing('device', 3, estimateILDLateral(segFront.powerL, segFront.powerR)).label, 'Frente')

  const segRight = sliceStereo(5.0)
  assert.equal(stereoBearing('device', 3, estimateILDLateral(segRight.powerL, segRight.powerR)).label, 'Direita')

  const segItdLeft = sliceStereo(11.75)
  const itdLeft = estimateITDLateral(segItdLeft.left, segItdLeft.right, 48000)
  assert.equal(stereoBearing('device', 1, itdLeft.lateral).label, 'Esquerda')

  const segItdRight = sliceStereo(14.0)
  const itdRight = estimateITDLateral(segItdRight.left, segItdRight.right, 48000)
  assert.equal(stereoBearing('device', 1, itdRight.lateral).label, 'Direita')
})

test('Inputs supports AudioBuffer presets with start, pause, resume and stop', async () => {
  const node = () => ({connect(out) {return out}, disconnect() {}})
  const sources = []
  let now = 1.0
  const changes = []
  const inputs = new Inputs((kind, on) => changes.push([kind, on]))
  inputs.init = () => {}
  inputs.context = {
    sampleRate: 48000,
    get currentTime() {return now},
    resume: async () => {},
    createAnalyser: () => ({...node(), fftSize: 4096, frequencyBinCount: 2048}),
    createGain: () => ({...node(), gain: {value: 1}}),
    createChannelSplitter: () => ({...node(), channelCount: 1, channelCountMode: 'max', channelInterpretation: 'discrete'}),
    createBuffer: (channels, length, sampleRate) => ({
      numberOfChannels: channels,
      length,
      sampleRate,
      duration: length / sampleRate,
      channelsData: Array.from({length: channels}, () => new Float32Array(length)),
      copyToChannel(src, ch) {this.channelsData[ch].set(src)}
    }),
    createBufferSource: () => {
      const src = {
        ...node(),
        buffer: null,
        startedAt: null,
        stopped: false,
        onended: null,
        start(when = 0, offset = 0) {
          this.startedAt = {when, offset}
        },
        stop() {
          this.stopped = true
        }
      }
      sources.push(src)
      return src
    },
    destination: node()
  }

  const preset = createCalibrationPreset()
  await inputs.start('device', preset)
  assert.equal(inputs.count, 1)
  assert.equal(sources.length, 1)
  assert.deepEqual(sources[0].startedAt, {when: 0, offset: 0})
  assert.equal(sources[0].buffer.numberOfChannels, 2)

  now = 3.5
  inputs.pause(true)
  assert.equal(sources[0].stopped, true)
  assert.equal(inputs.active.device.offset, 2.5)

  inputs.pause(false)
  assert.equal(sources.length, 2)
  assert.deepEqual(sources[1].startedAt, {when: 0, offset: 2.5})

  inputs.stop('device')
  assert.equal(sources[1].stopped, true)
  assert.equal(inputs.count, 0)
  assert.deepEqual(changes, [['device', true], ['device', false]])
})



