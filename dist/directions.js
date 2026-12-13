// Mapeamento direcional centrado na cabeça em idle:
// Vista superior com o nariz apontando reto para frente (0° relativo à cabeça = -90° no canvas),
// sem rotação (yaw = 0°), inclinação lateral (roll = 0°) ou vertical (pitch = 0°).
// Fundamento: Bandas direcionais de Blauert (1969/70, 1997) + Teoria Duplex ITD/ILD (Rayleigh 1907; Macpherson & Middlebrooks 2002).

export const HEAD_ZERO_CANVAS = -90
export const MAX_ITD_SEC = 0.00066 // ~660 µs (modelo esférico de Woodworth, r ≈ 8,75 cm, c = 343 m/s)

export function normalizeAngle(deg) {
  const a = ((deg + 180) % 360 + 360) % 360 - 180
  if (a === -180) return 180
  return a === 0 ? 0 : a
}

export function headToCanvas(headAzimuth) {
  return normalizeAngle(headAzimuth + HEAD_ZERO_CANVAS)
}

export function canvasToHead(canvasAngle) {
  return normalizeAngle(canvasAngle - HEAD_ZERO_CANVAS)
}

export function headDirectionLabel(headAzimuth) {
  const a = normalizeAngle(headAzimuth)
  if (a >= -22.5 && a < 22.5) return 'Frente'
  if (a >= 22.5 && a < 67.5) return 'Frente-direita'
  if (a >= 67.5 && a < 112.5) return 'Direita'
  if (a >= 112.5 && a < 157.5) return 'Trás-direita'
  if (a >= 157.5 || a < -157.5) return 'Trás'
  if (a >= -157.5 && a < -112.5) return 'Trás-esquerda'
  if (a >= -112.5 && a < -67.5) return 'Esquerda'
  return 'Frente-esquerda'
}

export function formatHeadAzimuth(canvasAngle) {
  const raw = Math.round(canvasToHead(canvasAngle))
  const az = raw === -180 ? 180 : (raw === 0 ? 0 : raw)
  const label = headDirectionLabel(az)
  const sign = az > 0 && az < 180 ? '+' : ''
  return `${label} (${sign}${az}°)`
}

export const bands = [
  {
    name: 'Graves',
    min: 35,
    edge: 250,
    headAzimuth: -145,
    hemisphere: 'back',
    cue: 'Difração omnidirecional / campo envolvente (LFN)'
  },
  {
    name: 'Graves médios',
    min: 250,
    edge: 600,
    headAzimuth: -42,
    hemisphere: 'front',
    cue: '1ª banda frontal de Blauert (300–500 Hz)'
  },
  {
    name: 'Médios',
    min: 600,
    edge: 1600,
    headAzimuth: 145,
    hemisphere: 'back',
    cue: 'Banda traseira de Blauert (~1 kHz)'
  },
  {
    name: 'Médios agudos',
    min: 1600,
    edge: 4800,
    headAzimuth: 0,
    hemisphere: 'front',
    cue: '2ª banda frontal / concha auricular (2–5 kHz)'
  },
  {
    name: 'Agudos',
    min: 4800,
    edge: 12000,
    headAzimuth: 42,
    hemisphere: 'front',
    cue: 'Pistas espectrais da pinna / elevação (~8 kHz)'
  }
]

export function bearing(source, band) {
  const offset = source === 'mic' ? -8 : 8
  return headToCanvas(bands[band].headAzimuth + offset)
}

export function bandEnergy(spectrum, rate) {
  const width = rate / (2 * spectrum.length)
  const powers = bands.map(() => 0)
  let band = 0
  for (let i = Math.max(1, Math.ceil(35 / width)); i < spectrum.length; i++) {
    const hz = i * width
    const db = spectrum[i]
    if (hz >= bands.at(-1).edge) break
    while (hz >= bands[band].edge) band++
    if (db > -110) powers[band] += 10 ** (db / 10)
  }
  return powers
}

export function estimateITDLateral(leftTime, rightTime, sampleRate) {
  const n = Math.min(leftTime?.length || 0, rightTime?.length || 0)
  if (!n || !sampleRate) return { lateral: 0, confidence: 0, delayUs: 0 }
  const maxLag = Math.max(1, Math.round(MAX_ITD_SEC * sampleRate))
  if (n <= maxLag + 2) return { lateral: 0, confidence: 0, delayUs: 0 }

  const corrs = new Float64Array(maxLag * 2 + 1)
  let bestIdx = maxLag
  let bestCorr = -1

  // C(k) = sum(L[n+k] * R[n]) / sqrt(sum(L[n+k]^2) * sum(R[n]^2))
  // Se o som vem da direita (+), R chega antes de L, logo L[n + k] ≈ R[n] para k > 0.
  for (let k = -maxLag; k <= maxLag; k++) {
    const start = Math.max(0, -k)
    const end = Math.min(n, n - k)
    let dot = 0
    let energyL = 0
    let energyR = 0
    for (let i = start; i < end; i++) {
      const l = leftTime[i + k]
      const r = rightTime[i]
      dot += l * r
      energyL += l * l
      energyR += r * r
    }
    const norm = Math.sqrt(energyL * energyR)
    const c = norm > 1e-12 ? dot / norm : 0
    const idx = k + maxLag
    corrs[idx] = c
    if (c > bestCorr) {
      bestCorr = c
      bestIdx = idx
    }
  }

  if (bestCorr < 0.35) return { lateral: 0, confidence: 0, delayUs: 0 }

  let refinedK = bestIdx - maxLag
  if (bestIdx > 0 && bestIdx < corrs.length - 1) {
    const y1 = corrs[bestIdx - 1]
    const y2 = corrs[bestIdx]
    const y3 = corrs[bestIdx + 1]
    const denom = 2 * (y1 - 2 * y2 + y3)
    if (Math.abs(denom) > 1e-12) {
      const delta = Math.max(-0.5, Math.min(0.5, (y1 - y3) / denom))
      refinedK += delta
    }
  }

  const delaySec = refinedK / sampleRate
  const lateral = Math.max(-1, Math.min(1, delaySec / MAX_ITD_SEC))
  return {
    lateral: lateral === 0 ? 0 : lateral,
    confidence: Math.min(1, bestCorr),
    delayUs: delaySec * 1e6
  }
}

export function estimateILDLateral(powerL, powerR) {
  if (!(powerL + powerR > 0)) return 0
  const ildDb = 10 * Math.log10((powerR + 1e-18) / (powerL + 1e-18))
  const lat = Math.tanh(ildDb / 10)
  return lat === 0 ? 0 : lat
}

export function duplexLateral(bandIndex, ildLateral, itdLateral = 0, itdConfidence = 0) {
  const clampLat = v => Math.max(-1, Math.min(1, v))
  if (bandIndex <= 2) {
    if (itdConfidence >= 0.35 && Math.abs(itdLateral) > 0.08) {
      return clampLat(0.65 * itdLateral + 0.35 * ildLateral)
    }
    return clampLat(ildLateral)
  }
  return clampLat(itdConfidence >= 0.35 ? 0.85 * ildLateral + 0.15 * itdLateral : ildLateral)
}

export function stereoBearing(source, bandIndex, lateral) {
  const band = bands[bandIndex]
  if (Math.abs(lateral) < 0.14) {
    return {
      isStereoLateral: false,
      angle: bearing(source, bandIndex),
      headAzimuth: band.headAzimuth,
      sector: band.headAzimuth,
      label: headDirectionLabel(band.headAzimuth)
    }
  }
  const lat = Math.max(-1, Math.min(1, lateral))
  const rawAz = band.hemisphere === 'front'
    ? lat * 90
    : (lat >= 0 ? 1 : -1) * (180 - Math.abs(lat) * 90)
  const sector = normalizeAngle(Math.round(rawAz / 45) * 45)
  const offset = source === 'mic' ? -6 : 6
  const headAzimuth = normalizeAngle(sector + offset)
  return {
    isStereoLateral: true,
    angle: headToCanvas(headAzimuth),
    headAzimuth,
    sector,
    label: headDirectionLabel(sector)
  }
}
